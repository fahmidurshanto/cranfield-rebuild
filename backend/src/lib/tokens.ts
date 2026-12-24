import { randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

export interface TokenInfo {
  UserId: string;
  UserName: string;
  Roles: string[];
}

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

export function verifyLoginToken(token: string): TokenInfo {
  return jwt.verify(token, secret()) as TokenInfo;
}

// Old backend stored refresh tokens in Redis for 50,000 seconds.
// Phase 1 local fallback: in-memory only (does not survive restart).
const refreshStore = new Map<string, { info: TokenInfo; expiresAt: number }>();
const REFRESH_TTL_MS = 50_000 * 1000;

export function issueRefreshToken(info: TokenInfo): string {
  const token = randomBytes(32).toString("hex");
  refreshStore.set(token, { info, expiresAt: Date.now() + REFRESH_TTL_MS });
  return token;
}

export function readRefreshToken(token: string): TokenInfo | null {
  const row = refreshStore.get(token);
  if (!row) return null;
  if (row.expiresAt < Date.now()) {
    refreshStore.delete(token);
    return null;
  }
  return row.info;
}

export const newId = () => randomUUID();
