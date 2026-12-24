import { Router } from "express";
import bcrypt from "bcryptjs";
import { User, UserLoginLog } from "../models/index.js";
import { requireRole, requireUserAuth } from "../middleware/auth.js";
import {
  newId,
  signAnonymousToken,
  signLoginToken,
  type TokenInfo,
} from "../lib/tokens.js";
import {
  issueRefreshToken,
  revokeRefreshToken,
  rotateRefreshToken,
} from "../lib/refresh.js";
import { pageMeta, parsePaging } from "../lib/pagination.js";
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
    refresh_token: await issueRefreshToken(info),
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

// POST /auth/signup — administrator-only account creation (business-logic
// revert 2026-12-25). The old endpoint was technically unguarded, but its
// only portal caller was the admin contacts addUser flow and no public
// register route was registered; public self-registration is disabled.
// Unauthenticated = 401, customer/anonymous = 403. Old path, result shape
// (200 true) and record shape are kept for admin callers:
//   Roles ["annonymous", "customer", "appuser"] (spelling as in the data),
//   Active: true immediately with the caller-chosen password bcrypt-hashed
//   (cost 10), RolesAllowedToRead/Update/Write ["admin"], DisplayName
//   defaults to "First Last". No activation step on this admin path
//   (activation belongs to admin createCustomer without a password).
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
//   - Per-IP rate limit retained; honeypot field retained harmlessly.
//   - Phone/NRIC/Address/Nationality/DateOfBirth optional. Provided
//     values are stored under the exact old field names.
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

authRouter.post("/signup", requireUserAuth, requireRole("admin"), signupLimit, async (req, res) => {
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

// Phase 3D: POST /auth/refresh — same path/body as the old backend
// ({ RefreshToken }), but the token ROTATES: the presented token is
// retired and the response carries its replacement next to the new access
// token ({ login_token, refresh_token }; old response had login_token
// only, so old clients keep working, they just cannot refresh twice).
// Presenting an already-rotated token = reuse: the whole session family
// is revoked (lib/refresh.ts) and the answer is the same generic 401 as
// an expired/unknown token — no oracle about which case it was. The
// anonymous website token has no refresh token and its access token is
// not one either, so it still cannot be upgraded into a session.
authRouter.post("/refresh", async (req, res) => {
  const token = req.body?.RefreshToken || req.body?.refresh_token;
  const result = token
    ? await rotateRefreshToken(String(token))
    : { status: "invalid" as const };
  if (result.status !== "ok") {
    return res
      .status(401)
      .json({ message: "Refresh token expired, login again to continue" });
  }
  return res.json({
    login_token: signLoginToken(result.info),
    refresh_token: result.token,
  });
});

// Phase 3D: POST /auth/logout { RefreshToken } — revokes the whole
// session family server-side (old logout was client-only token clear, so
// a copied refresh token kept working). Always answers success: whether
// the token was known is not information a caller needs, and the portal
// clears its local session either way.
authRouter.post("/logout", async (req, res) => {
  const token = req.body?.RefreshToken || req.body?.refresh_token;
  if (token) await revokeRefreshToken(String(token)).catch(() => false);
  return res.json({ IsSuccess: true, Data: { LoggedOut: true } });
});

// Phase 3D: login audit log view + stats, admin only, READ-ONLY over the
// existing `userloginlogs` collection. Real fields only — a row is
// { _id, UserId, DisplayName, LoginTime } (+ root permission fields and
// timestamps); there is no success flag and no IP in the data, and rows
// are written only after a successful password match, so every statistic
// below counts successful sign-ins. Nothing here writes to the collection
// and no password/token data exists in it to expose. The old
// POST /auth/getloginlog returned every row UNGUARDED with date params
// ignored; that path is kept as an alias but is now admin-guarded,
// paginated, searchable and date-filterable like the new GET routes.
const isAdmin = (req: any) => (req.auth?.Roles || []).includes("admin");

function loginLogItem(log: any) {
  return {
    ItemId: log._id,
    _id: log._id,
    UserId: log.UserId ?? null,
    DisplayName: log.DisplayName ?? null,
    LoginTime: log.LoginTime ?? null,
  };
}

async function loginStats() {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayMs = 24 * 60 * 60 * 1000;
  const since = (ms: number) => ({ LoginTime: { $gte: new Date(now.getTime() - ms) } });
  const sixMonthsAgo = new Date(now);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  // Daily buckets for the last 14 local days (today included), zero-filled
  // so the UI can draw an honest timeline. Bucketed in JS from LoginTime
  // values only — the window is small and this avoids depending on the
  // database server timezone matching the portal timezone.
  const dailyStart = new Date(startOfToday.getTime() - 13 * dayMs);
  const [total, today, last24Hours, last7Days, last6Months, uniqueUserIds, recentTimes] =
    await Promise.all([
      UserLoginLog.countDocuments({}),
      UserLoginLog.countDocuments({ LoginTime: { $gte: startOfToday } }),
      UserLoginLog.countDocuments(since(dayMs)),
      UserLoginLog.countDocuments(since(7 * dayMs)),
      UserLoginLog.countDocuments({ LoginTime: { $gte: sixMonthsAgo } }),
      UserLoginLog.distinct("UserId", { UserId: { $nin: [null, ""] } }),
      UserLoginLog.find(
        { LoginTime: { $gte: dailyStart } },
        { LoginTime: 1, _id: 0 },
      ).lean<any[]>(),
    ]);
  const daily: { date: string; count: number }[] = [];
  const byDate = new Map<string, number>();
  const dateKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  for (const row of recentTimes) {
    if (!row.LoginTime) continue;
    const key = dateKey(new Date(row.LoginTime));
    byDate.set(key, (byDate.get(key) || 0) + 1);
  }
  for (let i = 13; i >= 0; i--) {
    const day = new Date(startOfToday.getTime() - i * dayMs);
    const key = dateKey(day);
    daily.push({ date: key, count: byDate.get(key) || 0 });
  }
  return {
    TotalLogins: total,
    TodayLogins: today,
    Last24HoursLogins: last24Hours,
    Last7DaysLogins: last7Days,
    Last6MonthsLogins: last6Months,
    UniqueUsers: uniqueUserIds.length,
    DailyLast14Days: daily,
  };
}

async function listLoginLogs(req: any, res: any) {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  // GET sends paging/search in the query; the old POST alias may carry
  // them in the body. Query wins when both are present.
  const params = { ...(req.body || {}), ...(req.query || {}) };
  const paging = parsePaging(params);
  const query: any = {};
  const keyword = String(params.keyword || "").trim();
  if (keyword) {
    const rx = { $regex: escapeRegex(keyword), $options: "i" };
    query.$or = [{ DisplayName: rx }, { UserId: rx }];
  }
  const range: any = {};
  if (params.from) {
    const from = new Date(String(params.from));
    if (Number.isNaN(from.getTime())) {
      return res.status(400).json({ message: "from is not a valid date" });
    }
    range.$gte = from;
  }
  if (params.to) {
    const raw = String(params.to);
    const to = new Date(raw);
    if (Number.isNaN(to.getTime())) {
      return res.status(400).json({ message: "to is not a valid date" });
    }
    // A bare date means "that whole day", not midnight at its start.
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) to.setDate(to.getDate() + 1);
    range.$lt = to;
  }
  if (Object.keys(range).length) query.LoginTime = range;

  const [logs, total, stats] = await Promise.all([
    UserLoginLog.find(query)
      .sort({ LoginTime: -1, _id: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .lean<any[]>(),
    UserLoginLog.countDocuments(query),
    loginStats(),
  ]);
  return res.json({
    IsSuccess: true,
    Data: logs.map(loginLogItem),
    ...pageMeta(total, paging),
    Stats: stats,
  });
}

authRouter.get(
  "/login-logs",
  requireUserAuth,
  featureMap("auth/loginlogs"),
  listLoginLogs,
);
authRouter.post(
  "/getloginlog",
  requireUserAuth,
  featureMap("auth/loginlogs"),
  listLoginLogs,
);
authRouter.get(
  "/login-stats",
  requireUserAuth,
  featureMap("auth/loginlogs"),
  async (req, res) => {
    if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
    return res.json({ IsSuccess: true, Data: await loginStats() });
  },
);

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
