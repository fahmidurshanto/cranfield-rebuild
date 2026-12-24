import type { NextFunction, Request, Response } from "express";
import { verifyLoginToken, type TokenInfo } from "../lib/tokens.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: TokenInfo;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ message: "Unauthorized" });
  try {
    req.auth = verifyLoginToken(token);
    return next();
  } catch {
    return res.status(401).json({ message: "Unauthorized" });
  }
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
