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
import { consumeActivationToken } from "../lib/activation.js";
import { rateLimit } from "../lib/rateLimit.js";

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

// Phase 3B: POST /auth/setPassword — old path/body { ActivationId, Password }
// (`token` accepted as an alias for the portal link). Public by design: the
// single-use, expiring, hashed activation token IS the credential. Every
// failure (unknown / expired / already used / account gone / password
// already set) returns the same generic message — no account enumeration.
// Unlike the old flow, success also sets Active=true (old code left the
// account inactive, so the customer still could not log in) and clears the
// legacy ActivationId fields if an old row still carries them.
const setPasswordLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
const ACTIVATION_GENERIC = {
  message:
    "This activation link is invalid or has expired. Ask your administrator to resend the activation email.",
};

authRouter.post("/setPassword", setPasswordLimit, async (req, res) => {
  const body = req.body || {};
  const token = String(body.ActivationId || body.token || body.Token || "");
  const password = typeof body.Password === "string" ? body.Password : "";
  if (!token) return res.status(400).json(ACTIVATION_GENERIC);
  if (password.length < 8) {
    return res
      .status(400)
      .json({ message: "Password must be at least 8 characters" });
  }

  const userId = await consumeActivationToken(token);
  if (!userId) return res.status(400).json(ACTIVATION_GENERIC);

  const user: any = await User.findOne({ _id: userId }).lean();
  if (!user || user.Password) return res.status(400).json(ACTIVATION_GENERIC);

  await User.updateOne(
    { _id: userId },
    {
      $set: { Password: await bcrypt.hash(password, 10), Active: true },
      $unset: { ActivationId: "", ActivationIdExpiry: "" },
    },
  );
  return res.json({
    IsSuccess: true,
    Data: { Message: "Password set. You can now sign in." },
  });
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
