import { Router } from "express";
import bcrypt from "bcryptjs";
import { User, UserLoginLog } from "../models/index.js";
import { requireUserAuth } from "../middleware/auth.js";
import {
  issueRefreshToken,
  newId,
  readRefreshToken,
  signAnonymousToken,
  signLoginToken,
  type TokenInfo,
} from "../lib/tokens.js";
import { consumeActivationToken } from "../lib/activation.js";
import { rateLimit } from "../lib/rateLimit.js";
import { featureMap } from "../lib/featureMap.js";

export const authRouter = Router();

const GENERIC = { message: "Incorrect email or password" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function login(req: any, res: any) {
  const { Email, Password, GrantType } = req.body || {};

  // Phase 3C: old anonymous website token. Same path/body as the old
  // backend (POST /auth/token { GrantType: "authenticate_site" }), but
  // scoped: short-lived, Roles ["annonymous"] only, no UserId, and NO
  // refresh token (the old one was refreshable like a session yet every
  // guarded endpoint 401'd on the missing user). It is accepted only on
  // POST /business/sendEmail; requireUserAuth denies it (403) on every
  // account route, and /auth/refresh cannot upgrade it.
  if (GrantType === "authenticate_site") {
    const { token, expiresInSeconds } = signAnonymousToken();
    return res.json({ login_token: token, expires_in: expiresInSeconds });
  }
  if (GrantType && GrantType !== "password") {
    return res.status(400).json({
      message: "GrantType invalid, it can be either 'password' or 'authenticate_site'",
    });
  }

  if (!Email || !Password) return res.status(401).json(GENERIC);

  // Email match is case-insensitive (signup stores lowercase; old login
  // was exact-case, so "User@x.com" could register twice and then fail
  // to sign in with different casing). Anchored + escaped: exact match,
  // no pattern injection.
  const email = String(Email).trim();
  const user: any = await User.findOne({
    Email: { $regex: `^${escapeRegex(email)}$`, $options: "i" },
  }).lean();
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

// Anonymous-token issuance is public by design (the website has no
// account yet), so it is rate-limited per IP; the token itself only
// unlocks the rate-limited, honeypotted contact endpoint.
const anonymousIssueLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 60 });
const anonymousLimit = (req: any, res: any, next: any) =>
  req.body?.GrantType === "authenticate_site"
    ? anonymousIssueLimit(req, res, next)
    : next();

// Old path kept for compatibility; /login is a readable alias.
authRouter.post("/token", anonymousLimit, login);
authRouter.post("/login", login);

// Phase 3C: POST /auth/signup — public self-signup, old path and old
// result shape (200 `true`), old record shape exactly:
//   Roles ["annonymous", "customer", "appuser"] (spelling as in the data),
//   Active: true immediately with the caller-chosen password bcrypt-hashed
//   (cost 10), RolesAllowedToRead/Update/Write ["admin"], DisplayName
//   defaults to "First Last". No activation step: the old signup never
//   had one (activation belongs to admin createCustomer without a
//   password, Phase 3B), so a new customer signs in straight away.
// Hardening over the old endpoint, without changing the stored record:
//   - Roles/Active/permissions/_id/finance fields in the payload are
//     IGNORED (allow-listed profile fields only) — no role escalation
//     even if the caller sends Roles: ["admin"] (the old DTO required a
//     Roles field and then ignored it; here it is simply not read).
//   - Password minimum 8 (old DTO said 6; 3B set-password already uses 8).
//   - Email stored trimmed + lowercase, duplicate check case-insensitive.
//     Duplicate still answers 409 "Email already exists" exactly like the
//     old signup and admin createCustomer — that does reveal that an
//     email is registered; kept for compatibility and documented in the
//     README rather than silently changing the contract.
//   - Per-IP rate limit + honeypot (hidden `Website` field: filled =
//     fake success, nothing created), same pattern as sendEmail.
//   - Phone/NRIC/Address/Nationality/DateOfBirth optional (old DTO
//     required Phone/NRIC strings; a public form should not force an
//     NRIC). Provided values are stored under the exact old field names.
const signupLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });

const SIGNUP_LIMITS: Record<string, number> = {
  FirstName: 100,
  LastName: 100,
  DisplayName: 200,
  Phone: 50,
  NRIC: 50,
  Address: 500,
  Nationality: 100,
};

authRouter.post("/signup", signupLimit, async (req, res) => {
  const body = req.body || {};

  if (String(body.Website || body.website || body.Honeypot || "").trim()) {
    return res.json(true);
  }

  const fields: Record<string, string> = {};
  for (const field of Object.keys(SIGNUP_LIMITS)) {
    const value = body[field];
    if (value != null && typeof value !== "string") {
      return res.status(400).json({ message: `${field} must be text` });
    }
    fields[field] = String(value || "").trim();
    if (fields[field].length > SIGNUP_LIMITS[field]) {
      return res.status(400).json({ message: `${field} is too long` });
    }
  }
  if (!fields.FirstName || !fields.LastName) {
    return res.status(400).json({ message: "FirstName and LastName are required" });
  }

  const email = String(body.Email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return res.status(400).json({ message: "Please enter correct email" });
  }
  const password = typeof body.Password === "string" ? body.Password : "";
  if (password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters" });
  }
  if (password.length > 200) {
    return res.status(400).json({ message: "Password is too long" });
  }

  let dateOfBirth: Date | undefined;
  if (body.DateOfBirth) {
    const parsed = new Date(body.DateOfBirth);
    if (Number.isNaN(parsed.getTime())) {
      return res.status(400).json({ message: "DateOfBirth is not a valid date" });
    }
    dateOfBirth = parsed;
  }

  const existing = await User.countDocuments({
    Email: { $regex: `^${escapeRegex(email)}$`, $options: "i" },
  });
  if (existing > 0) {
    return res.status(409).json({ message: "Email already exists" });
  }

  await User.create({
    _id: newId(),
    FirstName: fields.FirstName,
    LastName: fields.LastName,
    DisplayName: fields.DisplayName || `${fields.FirstName} ${fields.LastName}`,
    Email: email,
    Phone: fields.Phone,
    DateOfBirth: dateOfBirth,
    NRIC: fields.NRIC,
    Address: fields.Address,
    Nationality: fields.Nationality,
    Password: await bcrypt.hash(password, 10),
    Active: true,
    Roles: ["annonymous", "customer", "appuser"],
    RolesAllowedToRead: ["admin"],
    RolesAllowedToUpdate: ["admin"],
    RolesAllowedToWrite: ["admin"],
  });

  return res.json(true);
});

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

// Profile of the signed-in account. Anonymous website token: 403
// (requireUserAuth) — it has no account to describe.
authRouter.get("/me", requireUserAuth, featureMap("auth/me"), async (req, res) => {
  const user: any = await User.findOne({ _id: req.auth!.UserId }).lean();
  if (!user) return res.status(401).json({ message: "Unauthorized" });
  return res.json({
    id: user._id,
    DisplayName: user.DisplayName,
    Email: user.Email,
    Roles: user.Roles || [],
  });
});
