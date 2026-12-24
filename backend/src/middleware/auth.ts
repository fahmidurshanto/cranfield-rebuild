import type { NextFunction, Request, Response } from "express";
import { ANONYMOUS_ROLE, verifyLoginToken, type TokenInfo } from "../lib/tokens.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: TokenInfo;
    }
  }
}

function readBearer(req: Request): TokenInfo | null {
  const header = req.headers.authorization || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7) : "";
  if (!token) return null;
  try {
    return verifyLoginToken(token);
  } catch {
    return null;
  }
}

// Any valid token, including the Phase 3C anonymous website token
// ({ Roles: ["annonymous"] }, no UserId). Use ONLY on endpoints the
// anonymous token is meant to reach — currently POST /business/sendEmail.
// Everything account-shaped must use requireUserAuth instead.
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const info = readBearer(req);
  if (!info) return res.status(401).json({ message: "Unauthorized" });
  req.auth = info;
  return next();
}

// A real signed-in account. Missing/invalid token = 401 (as before); a
// valid anonymous token = 403, so the website token is explicitly denied
// on users/documents/profile/admin routes rather than falling through to
// handler checks that assume a UserId exists. Note a real customer token
// also contains the "annonymous" role (old signup role set) — what makes
// a token anonymous is the ABSENCE of UserId, not the role list.
export function requireUserAuth(req: Request, res: Response, next: NextFunction) {
  const info = readBearer(req);
  if (!info) return res.status(401).json({ message: "Unauthorized" });
  if (!info.UserId) return res.status(403).json({ message: "Forbidden" });
  req.auth = info;
  return next();
}

export function isAnonymousAuth(req: Request): boolean {
  return !!req.auth && !req.auth.UserId && (req.auth.Roles || []).includes(ANONYMOUS_ROLE);
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const mine = req.auth?.Roles || [];
    if (!roles.some((role) => mine.includes(role))) {
      return res.status(403).json({ message: "Forbidden" });
    }
    return next();
  };
}
