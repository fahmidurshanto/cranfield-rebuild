import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { TokenInfo } from "./tokens.js";

// Phase 3D refresh-token store with rotation + reuse detection.
//
// Old design (auth.service.ts): refresh token = random hex stored in Redis
// for 50,000s; POST /auth/refresh only READ it — the same token could be
// reused forever until expiry, logout revoked nothing, and the anonymous
// website token got a refresh token too. Phase 1 kept that shape in memory.
//
// New design, same lifetime and same response fields, fixed holes:
// - every refresh ROTATES: the presented token is retired and a new
//   refresh token is returned alongside the new access token;
// - presenting an already-rotated token is treated as theft (reuse): the
//   whole token family (that login session) is revoked, so both the
//   attacker's copy and the victim's current token stop working and the
//   user must sign in again;
// - POST /auth/logout revokes the family server-side;
// - only SHA-256 hashes are stored, so a store leak yields no usable
//   tokens (same pattern as the Phase 3B activation store);
// - anonymous tokens still get NO refresh token (Phase 3C), so refresh can
//   never upgrade one into a session. A token whose info has no UserId is
//   refused here too, defence in depth;
// - NO Mongo change: refresh state lives only in this store, exactly like
//   the old Redis keys. Nothing is written to any collection.
//
// Store selection (env), mirroring lib/activation.ts:
// - default / REFRESH_STORE=memory: in-memory dev store. Sessions do not
//   survive a backend restart (users sign in again) — fine locally.
// - REFRESH_STORE=redis or REDIS_URL set: Redis store (production path).
//   Keys: `refresh:token:<sha256>` -> JSON {familyId, info, state} with
//   EX = TTL, `refresh:family:<familyId>` -> set of token hashes with the
//   same TTL, so reuse/logout can revoke the whole family. Rotation runs
//   as one Lua script so two concurrent refreshes of the same token cannot
//   both succeed. Use a NEW Redis/password; never the exposed old ones.

export type RotateResult =
  | { status: "ok"; info: TokenInfo; token: string }
  | { status: "invalid" }
  | { status: "reuse" };

export interface RefreshTokenStore {
  /** Start a new session family for a real user login. */
  issue(info: TokenInfo, ttlSeconds: number): Promise<string>;
  /** Retire `token`, return its replacement. Reuse revokes the family. */
  rotate(token: string, ttlSeconds: number): Promise<RotateResult>;
  /** Revoke the whole family `token` belongs to (logout). */
  revoke(token: string): Promise<boolean>;
}

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("hex");

// Old Redis TTL: 50,000 seconds (~13.9h). Each rotation starts a fresh
// window for the replacement token (sliding session while active).
export function refreshTtlSeconds(): number {
  const raw = Number(process.env.REFRESH_TTL_SECONDS);
  if (Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  return 50_000;
}

interface MemoryRow {
  familyId: string;
  info: TokenInfo;
  state: "active" | "rotated";
  expiresAt: number;
}

export function createMemoryRefreshStore(
  now: () => number = Date.now,
): RefreshTokenStore {
  const byHash = new Map<string, MemoryRow>();
  const hashesByFamily = new Map<string, Set<string>>();

  const dropFamily = (familyId: string) => {
    for (const hash of hashesByFamily.get(familyId) || []) byHash.delete(hash);
    hashesByFamily.delete(familyId);
  };

  const addToken = (familyId: string, info: TokenInfo, ttlSeconds: number) => {
    const token = newToken();
    const hash = hashToken(token);
    byHash.set(hash, {
      familyId,
      info,
      state: "active",
      expiresAt: now() + ttlSeconds * 1000,
    });
    if (!hashesByFamily.has(familyId)) hashesByFamily.set(familyId, new Set());
    hashesByFamily.get(familyId)!.add(hash);
    return token;
  };

  // Expired rows are pruned lazily on access; a family whose active token
  // expired is gone entirely (its rotated tombstones prove nothing once
  // the session itself has timed out).
  const liveRow = (hash: string): MemoryRow | null => {
    const row = byHash.get(hash);
    if (!row) return null;
    if (row.expiresAt <= now()) {
      dropFamily(row.familyId);
      return null;
    }
    return row;
  };

  return {
    async issue(info, ttlSeconds) {
      if (!info.UserId) throw new Error("refresh tokens are for real users only");
      return addToken(randomUUID(), info, ttlSeconds);
    },
    async rotate(token, ttlSeconds) {
      if (!token) return { status: "invalid" };
      const row = liveRow(hashToken(token));
      if (!row || !row.info.UserId) return { status: "invalid" };
      if (row.state === "rotated") {
        // Reuse of a retired token: assume theft, kill the session.
        dropFamily(row.familyId);
        return { status: "reuse" };
      }
      row.state = "rotated";
      // Keep the tombstone for the replacement's whole lifetime so reuse
      // is detectable until the session itself expires.
      row.expiresAt = now() + ttlSeconds * 1000;
      const replacement = addToken(row.familyId, row.info, ttlSeconds);
      return { status: "ok", info: row.info, token: replacement };
    },
    async revoke(token) {
      if (!token) return false;
      const row = liveRow(hashToken(token));
      if (!row) return false;
      dropFamily(row.familyId);
      return true;
    },
  };
}

function createRedisRefreshStore(url: string): RefreshTokenStore {
  // Lazy connection, same pattern as the activation store: importing this
  // module never opens a socket.
  let clientPromise: Promise<any> | null = null;
  const client = () => {
    if (!clientPromise) {
      clientPromise = (async () => {
        const { createClient } = await import("redis");
        const c = createClient({ url });
        c.on("error", (err: Error) =>
          console.error("refresh redis error:", err.message),
        );
        await c.connect();
        return c;
      })();
    }
    return clientPromise;
  };
  const tokenKey = (hash: string) => `refresh:token:${hash}`;
  const familyKey = (familyId: string) => `refresh:family:${familyId}`;

  // Atomic rotate: check state, retire the old token (tombstone kept for
  // reuse detection), store the replacement, extend the family set.
  // Returns {status} or {status:"ok", info} as JSON. KEYS[1]=old token key,
  // ARGV: newHash, ttlSeconds. The family key is derived from the stored
  // row inside the script, so only the old token key is passed as KEYS.
  const ROTATE_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return '{"status":"invalid"}' end
local row = cjson.decode(raw)
if not row.info or not row.info.UserId then return '{"status":"invalid"}' end
local family = 'refresh:family:' .. row.familyId
if row.state == 'rotated' then
  local hashes = redis.call('SMEMBERS', family)
  for _, h in ipairs(hashes) do redis.call('DEL', 'refresh:token:' .. h) end
  redis.call('DEL', family)
  return '{"status":"reuse"}'
end
row.state = 'rotated'
redis.call('SET', KEYS[1], cjson.encode(row), 'EX', tonumber(ARGV[2]))
local fresh = { familyId = row.familyId, info = row.info, state = 'active' }
redis.call('SET', 'refresh:token:' .. ARGV[1], cjson.encode(fresh), 'EX', tonumber(ARGV[2]))
redis.call('SADD', family, ARGV[1])
redis.call('EXPIRE', family, tonumber(ARGV[2]))
return cjson.encode({ status = 'ok', info = row.info })
`;

  const REVOKE_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local row = cjson.decode(raw)
local family = 'refresh:family:' .. row.familyId
local hashes = redis.call('SMEMBERS', family)
for _, h in ipairs(hashes) do redis.call('DEL', 'refresh:token:' .. h) end
redis.call('DEL', family)
redis.call('DEL', KEYS[1])
return 1
`;

  return {
    async issue(info, ttlSeconds) {
      if (!info.UserId) throw new Error("refresh tokens are for real users only");
      const c = await client();
      const familyId = randomUUID();
      const token = newToken();
      const hash = hashToken(token);
      await c.set(
        tokenKey(hash),
        JSON.stringify({ familyId, info, state: "active" }),
        { EX: ttlSeconds },
      );
      await c.sAdd(familyKey(familyId), hash);
      await c.expire(familyKey(familyId), ttlSeconds);
      return token;
    },
    async rotate(token, ttlSeconds) {
      if (!token) return { status: "invalid" };
      const c = await client();
      const replacement = newToken();
      const raw: string = await c.eval(ROTATE_LUA, {
        keys: [tokenKey(hashToken(token))],
        arguments: [hashToken(replacement), String(ttlSeconds)],
      });
      const parsed = JSON.parse(raw);
      if (parsed.status !== "ok") return { status: parsed.status };
      return { status: "ok", info: parsed.info as TokenInfo, token: replacement };
    },
    async revoke(token) {
      if (!token) return false;
      const c = await client();
      const removed: number = await c.eval(REVOKE_LUA, {
        keys: [tokenKey(hashToken(token))],
        arguments: [],
      });
      return removed === 1;
    },
  };
}

let sharedStore: RefreshTokenStore | null = null;

export function refreshStore(): RefreshTokenStore {
  if (sharedStore) return sharedStore;
  const mode = (process.env.REFRESH_STORE || "").toLowerCase();
  const redisUrl = process.env.REDIS_URL || "";
  if (mode === "redis" || (mode !== "memory" && redisUrl)) {
    if (!redisUrl) {
      throw new Error("REFRESH_STORE=redis requires REDIS_URL to be set");
    }
    sharedStore = createRedisRefreshStore(redisUrl);
  } else {
    sharedStore = createMemoryRefreshStore();
  }
  return sharedStore;
}

export const issueRefreshToken = (info: TokenInfo) =>
  refreshStore().issue(info, refreshTtlSeconds());

export const rotateRefreshToken = (token: string) =>
  refreshStore().rotate(token, refreshTtlSeconds());

export const revokeRefreshToken = (token: string) =>
  refreshStore().revoke(token);
