import { Router } from "express";
import bcrypt from "bcryptjs";
import { User, UserLoginLog } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import {
  issueRefreshToken,
  newId,
  readRefreshToken,
  signLoginToken,
  type TokenInfo,
} from "../lib/tokens.js";

export const authRouter = Router();

const GENERIC = { message: "Incorrect email or password" };

async function login(req: any, res: any) {
  const { Email, Password } = req.body || {};
  if (!Email || !Password) return res.status(401).json(GENERIC);

  const user: any = await User.findOne({ Email }).lean();
  if (!user || !user.Password) return res.status(401).json(GENERIC);

  const roles: string[] = user.Roles || [];
  if (roles.includes("customer") && !user.Active) return res.status(401).json(GENERIC);

  // Existing hashes are bcrypt (bcryptjs, cost 10) — compare keeps them valid.
  const matched = await bcrypt.compare(String(Password), String(user.Password));
  if (!matched) return res.status(401).json(GENERIC);

  const info: TokenInfo = { UserId: user._id, UserName: user.DisplayName, Roles: roles };
  await UserLoginLog.create({
    _id: newId(),
    UserId: user._id,
    DisplayName: user.DisplayName,
    LoginTime: new Date(),
  });

  return res.json({
    login_token: signLoginToken(info),
    refresh_token: issueRefreshToken(info),
    user: { id: user._id, DisplayName: user.DisplayName, Email: user.Email, Roles: roles },
  });
}

// Old path kept for compatibility; /login is a readable alias.
authRouter.post("/token", login);
authRouter.post("/login", login);

authRouter.post("/refresh", (req, res) => {
  const token = req.body?.RefreshToken || req.body?.refresh_token;
  const info = token ? readRefreshToken(String(token)) : null;
  if (!info) return res.status(401).json({ message: "Refresh token expired, login again to continue" });
  return res.json({ login_token: signLoginToken(info) });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user: any = await User.findOne({ _id: req.auth!.UserId }).lean();
  if (!user) return res.status(401).json({ message: "Unauthorized" });
  return res.json({
    id: user._id,
    DisplayName: user.DisplayName,
    Email: user.Email,
    Roles: user.Roles || [],
  });
});
