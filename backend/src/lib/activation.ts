import { createHash, randomBytes } from "node:crypto";

// Phase 3B activation tokens.
//
// Old design (audit 01 §1.22/§5): createCustomer stored a plaintext
// ActivationId on the user row AND in Redis (`ActivationId -> userId`,
// 10-day TTL); POST /auth/setPassword resolved it from Redis. No email was
// ever sent and the account was never activated, so the chain was broken.
//
// New design keeps the same shape (opaque token -> userId, 10-day TTL,
// Redis in production) but fixes the holes:
// - the token is 32 cryptographically random bytes, shown once in the
//   activation email link;
// - only its SHA-256 hash is stored, so a store leak yields no usable links;
// - single-use (consume deletes it), resend invalidates the previous token;
// - NO new Mongo collection and NO new user field: nothing about the token
//   is written to `users` (the legacy ActivationId/ActivationIdExpiry fields
//   are left untouched on old rows and cleared when a password is set).
//   "Pending activation" is simply "user has no Password yet", exactly like
//   the old createCustomer (Password: null).
//
// Store selection (env):
// - default / ACTIVATION_STORE=memory: in-memory dev store. Tokens do not
//   survive a backend restart — resend the activation email after a restart.
// - ACTIVATION_STORE=redis or REDIS_URL set: Redis store (production path).
//   REDIS_URL=redis://[:password@]host:6379[/db]. Keys:
//   `activation:token:<sha256>` -> userId (EX = TTL) and
//   `activation:user:<userId>` -> sha256 (EX = TTL, for resend invalidation).
//   Use a NEW Redis/password for the rebuild; never reuse the credentials
//   that were exposed in the old source ZIP.

export interface ActivationTokenStore {
  /** Issue a fresh token for the user, invalidating any previous one. */
  issue(userId: string, ttlSeconds: number): Promise<string>;
  /** Resolve and consume a token (single-use). Null if invalid/expired. */
  consume(token: string): Promise<string | null>;
  /** Drop any outstanding token for the user (password set / user deleted). */
  invalidateUser(userId: string): Promise<void>;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

export function activationTtlSeconds(): number {
  const seconds = Number(process.env.ACTIVATION_TTL_SECONDS);
  if (Number.isFinite(seconds) && seconds > 0) return Math.floor(seconds);
  const days = Number(process.env.ACTIVATION_TTL_DAYS);
  if (Number.isFinite(days) && days > 0) return Math.floor(days * 24 * 60 * 60);
  return 10 * 24 * 60 * 60; // old invitation expiry: 10 days
}

export function createMemoryActivationStore(
  now: () => number = Date.now,
): ActivationTokenStore {
  const byHash = new Map<string, { userId: string; expiresAt: number }>();
  const hashByUser = new Map<string, string>();

  const dropUser = (userId: string) => {
    const hash = hashByUser.get(userId);
    if (hash) byHash.delete(hash);
    hashByUser.delete(userId);
  };

  return {
    async issue(userId, ttlSeconds) {
      dropUser(userId); // resend invalidates the previous link
      const token = newToken();
      const hash = hashToken(token);
      byHash.set(hash, { userId, expiresAt: now() + ttlSeconds * 1000 });
      hashByUser.set(userId, hash);
      return token;
    },
    async consume(token) {
      if (!token) return null;
      const hash = hashToken(token);
      const row = byHash.get(hash);
      if (!row) return null;
      byHash.delete(hash); // single-use, even when expired
      if (hashByUser.get(row.userId) === hash) hashByUser.delete(row.userId);
      if (row.expiresAt <= now()) return null;
      return row.userId;
    },
    async invalidateUser(userId) {
      dropUser(userId);
    },
  };
}

function createRedisActivationStore(url: string): ActivationTokenStore {
  // Lazy connection so importing this module never opens a socket; the
  // client is created on first use. `redis` is a normal dependency.
  let clientPromise: Promise<any> | null = null;
  const client = () => {
    if (!clientPromise) {
      clientPromise = (async () => {
        const { createClient } = await import("redis");
        const c = createClient({ url });
        c.on("error", (err: Error) => console.error("activation redis error:", err.message));
        await c.connect();
        return c;
      })();
    }
    return clientPromise;
  };
  const tokenKey = (hash: string) => `activation:token:${hash}`;
  const userKey = (userId: string) => `activation:user:${userId}`;

  return {
    async issue(userId, ttlSeconds) {
      const c = await client();
      const previous = await c.get(userKey(userId));
      if (previous) await c.del(tokenKey(previous)); // resend invalidates old
      const token = newToken();
      const hash = hashToken(token);
      await c.set(tokenKey(hash), userId, { EX: ttlSeconds });
      await c.set(userKey(userId), hash, { EX: ttlSeconds });
      return token;
    },
    async consume(token) {
      if (!token) return null;
      const c = await client();
      const hash = hashToken(token);
      // GETDEL = read + delete atomically: single-use, expiry handled by TTL.
      const userId: string | null = await c.getDel(tokenKey(hash));
      if (!userId) return null;
      if ((await c.get(userKey(userId))) === hash) await c.del(userKey(userId));
      return userId;
    },
    async invalidateUser(userId) {
      const c = await client();
      const hash = await c.get(userKey(userId));
      if (hash) await c.del(tokenKey(hash));
      await c.del(userKey(userId));
    },
  };
}

let sharedStore: ActivationTokenStore | null = null;

export function activationStore(): ActivationTokenStore {
  if (sharedStore) return sharedStore;
  const mode = (process.env.ACTIVATION_STORE || "").toLowerCase();
  const redisUrl = process.env.REDIS_URL || "";
  if (mode === "redis" || (mode !== "memory" && redisUrl)) {
    if (!redisUrl) {
      throw new Error("ACTIVATION_STORE=redis requires REDIS_URL to be set");
    }
    sharedStore = createRedisActivationStore(redisUrl);
  } else {
    sharedStore = createMemoryActivationStore();
  }
  return sharedStore;
}

export const issueActivationToken = (userId: string) =>
  activationStore().issue(userId, activationTtlSeconds());

export const consumeActivationToken = (token: string) =>
  activationStore().consume(token);

export const invalidateActivationTokens = (userId: string) =>
  activationStore().invalidateUser(userId);
