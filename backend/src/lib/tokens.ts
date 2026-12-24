import { randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

// Token claims mirror the old NestJS backend: a real user token carries
// { UserId, UserName, Roles }; the anonymous site token (Phase 3C) carries
// ONLY { Roles: ["annonymous"] } — the old spelling is kept because it is
// what existing user records and FeatureEndpointMap rows contain. UserId /
// UserName are therefore optional here, and every route that needs a real
// account must sit behind requireUserAuth (middleware/auth.ts), which
// rejects anonymous tokens with 403.
export interface TokenInfo {
  UserId?: string;
  UserName?: string;
  Roles: string[];
}

export const ANONYMOUS_ROLE = "annonymous";

const secret = () => {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error("JWT_SECRET is not set");
  return value;
};

// Same claims as the old NestJS backend: { UserId, UserName, Roles }.
export function signLoginToken(info: TokenInfo): string {
  const expiresIn = (process.env.JWT_EXPIRES || "7d") as jwt.SignOptions["expiresIn"];
  return jwt.sign(info, secret(), { expiresIn });
}

// Phase 3C anonymous website token. Old behaviour (POST /auth/token with
// GrantType "authenticate_site") minted { Roles: ["annonymous"] } plus a
// refresh token stored for 50,000s, but the old JWT strategy then looked
// up a user by the missing UserId, so every guarded endpoint answered 401
// — the token was issued yet unusable, and refreshable like a session.
// This version keeps the payload shape, scopes it to the one endpoint the
// public website needs (business/sendEmail, enforced by requireUserAuth
// everywhere else + the FeatureEndpointMap layer), gives it a short
// lifetime, and issues NO refresh token: when it expires the website
// simply asks for a new one. It can never be exchanged for a user token.
export function anonymousTokenTtlSeconds(): number {
  const raw = Number(process.env.ANONYMOUS_TOKEN_EXPIRES_SECONDS);
  if (!Number.isFinite(raw) || raw <= 0) return 900; // 15 minutes
  return Math.min(3600, Math.max(60, Math.floor(raw)));
}

export function signAnonymousToken(): { token: string; expiresInSeconds: number } {
  const expiresInSeconds = anonymousTokenTtlSeconds();
  const token = jwt.sign({ Roles: [ANONYMOUS_ROLE] }, secret(), {
    expiresIn: expiresInSeconds,
  });
  return { token, expiresInSeconds };
}

export function verifyLoginToken(token: string): TokenInfo {
  return jwt.verify(token, secret()) as TokenInfo;
}

// Old backend stored refresh tokens in Redis for 50,000 seconds.
// Phase 1 local fallback: in-memory only (does not survive restart).
// Only real user logins are stored here — anonymous tokens get no refresh
// token at all, so /auth/refresh can never upgrade one into a session.
const refreshStore = new Map<string, { info: TokenInfo; expiresAt: number }>();
const REFRESH_TTL_MS = 50_000 * 1000;

export function issueRefreshToken(info: TokenInfo): string {
  const token = randomBytes(32).toString("hex");
  refreshStore.set(token, { info, expiresAt: Date.now() + REFRESH_TTL_MS });
  return token;
}

export function readRefreshToken(token: string): TokenInfo | null {
  const row = refreshStore.get(token);
  if (!row || !row.info.UserId) return null;
  if (row.expiresAt < Date.now()) {
    refreshStore.delete(token);
    return null;
  }
  return row.info;
}

export const newId = () => randomUUID();
