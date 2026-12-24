import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createMemoryRefreshStore } from "./lib/refresh.js";
import { pageMeta, parsePaging } from "./lib/pagination.js";

// Phase 3D integration tests: refresh rotation/reuse/logout, users +
// documents pagination with exact totals beyond 100, and the admin
// login-log view/stats — against the LOCAL copy only (backend :4100,
// local Mongo :27018). Temp users/documents/login-log rows are bulk
// inserted directly (list/stats behaviour only, no disk files) and every
// temp row plus the login-log rows these tests create by signing in are
// removed afterwards; all collection counts must return to their
// starting values.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

const stamp = Date.now();
const marker = `phase3d-${stamp}`;
const loggerName = `Phase3D Logger ${stamp}`;
const testStart = new Date();
const startCounts: Record<string, number> = {};

let adminToken = "";
let adminId = "";
let customerToken = "";
let customerId = "";

async function api(pathname: string, opts: any = {}, token = "") {
  const headers: any = { ...(opts.headers || {}) };
  if (token) headers.authorization = `Bearer ${token}`;
  if (opts.body && typeof opts.body === "object") {
    headers["content-type"] = "application/json";
    opts = { ...opts, body: JSON.stringify(opts.body) };
  }
  const res = await fetch(`${BASE}${pathname}`, { ...opts, headers });
  const body: any = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

const login = (Email: string, Password: string) =>
  api("/auth/token", { method: "POST", body: { Email, Password, GrantType: "password" } });

async function counts() {
  const out: Record<string, number> = {};
  for (const c of ["users", "fileinfos", "contacts", "userloginlogs", "featureendpointmaps"]) {
    out[c] = await mongoose.connection.collection(c).countDocuments();
  }
  return out;
}

before(async () => {
  await mongoose.connect(MONGO, { autoIndex: false });
  Object.assign(startCounts, await counts());
  const admin = await login("admin@local.test", "Admin@12345");
  assert.equal(admin.status, 200, "admin login");
  adminToken = admin.body.login_token;
  adminId = admin.body.user.id;
  const customer = await login("customer@local.test", "Customer@12345");
  assert.equal(customer.status, 200, "customer login");
  customerToken = customer.body.login_token;
  customerId = customer.body.user.id;
});

after(async () => {
  const db = mongoose.connection;
  await db.collection("users").deleteMany({ Email: { $regex: `^${marker}-` } } as any);
  await db.collection("fileinfos").deleteMany({ FileName: { $regex: `^${marker}-` } } as any);
  await db.collection("userloginlogs").deleteMany({ DisplayName: loggerName } as any);
  await db.collection("userloginlogs").deleteMany({
    UserId: { $in: [adminId, customerId].filter(Boolean) },
    LoginTime: { $gte: testStart },
  } as any);
  const end = await counts();
  assert.deepEqual(end, startCounts, `counts restored: ${JSON.stringify(end)}`);
  await mongoose.disconnect();
});

test("pagination parsing: defaults, size alias, clamps (unit)", () => {
  assert.deepEqual(parsePaging({}), { page: 1, limit: 20, skip: 0 });
  assert.deepEqual(parsePaging({ page: "3", limit: "10" }), { page: 3, limit: 10, skip: 20 });
  assert.deepEqual(parsePaging({ size: "5" }), { page: 1, limit: 5, skip: 0 });
  assert.equal(parsePaging({ limit: "500" }).limit, 100, "limit clamped to 100");
  assert.equal(parsePaging({ limit: "0" }).limit, 1, "limit clamped to 1");
  assert.equal(parsePaging({ limit: "-4" }).limit, 1);
  assert.equal(parsePaging({ limit: "junk" }).limit, 20, "junk falls back to default");
  assert.equal(parsePaging({ page: "0" }).page, 1);
  assert.equal(parsePaging({ page: "junk" }).page, 1);
  assert.deepEqual(pageMeta(115, { page: 2, limit: 50, skip: 50 }), {
    TotalCount: 115,
    Page: 2,
    PageSize: 50,
    TotalPages: 3,
  });
  assert.equal(pageMeta(0, { page: 1, limit: 20, skip: 0 }).TotalPages, 0);
});

test("refresh store: rotation, reuse revokes family, logout, expiry (unit)", async () => {
  let now = 1_000_000;
  const store = createMemoryRefreshStore(() => now);
  const info = { UserId: "u1", UserName: "Unit", Roles: ["admin"] };

  const first = await store.issue(info, 60);
  const rotated = await store.rotate(first, 60);
  assert.equal(rotated.status, "ok");
  if (rotated.status !== "ok") return;
  assert.notEqual(rotated.token, first, "rotation returns a new token");
  assert.equal(rotated.info.UserId, "u1");

  // Reuse of the retired token kills the whole family.
  assert.equal((await store.rotate(first, 60)).status, "reuse");
  assert.equal(
    (await store.rotate(rotated.token, 60)).status,
    "invalid",
    "replacement token revoked with the family",
  );

  // Logout revokes; unknown tokens are simply invalid.
  const second = await store.issue(info, 60);
  assert.equal(await store.revoke(second), true);
  assert.equal((await store.rotate(second, 60)).status, "invalid");
  assert.equal(await store.revoke("never-issued"), false);

  // Expiry: past the TTL the token (and family) is gone.
  const third = await store.issue(info, 60);
  now += 61_000;
  assert.equal((await store.rotate(third, 60)).status, "invalid");

  // Anonymous-shaped info can never be issued a refresh token.
  await assert.rejects(() => store.issue({ Roles: ["annonymous"] }, 60));
});

test("expired access token is rejected; refresh mints a working one", async () => {
  // True expiry semantics, in-process with a throwaway secret: a token
  // signed already-expired fails verification as expired.
  const prevSecret = process.env.JWT_SECRET;
  const prevExpires = process.env.JWT_EXPIRES;
  process.env.JWT_SECRET = "phase3d-unit-test-secret";
  process.env.JWT_EXPIRES = "-10s";
  try {
    const { signLoginToken, verifyLoginToken } = await import("./lib/tokens.js");
    const expired = signLoginToken({ UserId: "u1", Roles: ["admin"] });
    assert.throws(() => verifyLoginToken(expired), /expired/i);
  } finally {
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
    if (prevExpires === undefined) delete process.env.JWT_EXPIRES;
    else process.env.JWT_EXPIRES = prevExpires;
  }

  // Live: a bad/expired access token 401s, refresh recovers the session.
  const session = await login("admin@local.test", "Admin@12345");
  assert.equal(session.status, 200);
  const badMe = await api("/auth/me", {}, "expired.invalid.token");
  assert.equal(badMe.status, 401);
  const refreshed = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: session.body.refresh_token },
  });
  assert.equal(refreshed.status, 200);
  assert.ok(refreshed.body.login_token);
  assert.ok(refreshed.body.refresh_token, "rotated refresh token returned");
  assert.notEqual(refreshed.body.refresh_token, session.body.refresh_token);
  const me = await api("/auth/me", {}, refreshed.body.login_token);
  assert.equal(me.status, 200);
  assert.equal(me.body.id, adminId);
});

test("refresh reuse is denied and revokes the session; logout invalidates", async () => {
  const session = await login("admin@local.test", "Admin@12345");
  const original = session.body.refresh_token;
  const rotated = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: original },
  });
  assert.equal(rotated.status, 200);

  const reuse = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: original },
  });
  assert.equal(reuse.status, 401, "rotated token cannot be reused");

  const replacement = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: rotated.body.refresh_token },
  });
  assert.equal(replacement.status, 401, "family revoked after reuse");

  // Fresh session: refresh once, then logout kills the rotated token.
  const second = await login("admin@local.test", "Admin@12345");
  const secondRotated = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: second.body.refresh_token },
  });
  assert.equal(secondRotated.status, 200);
  const logout = await api("/auth/logout", {
    method: "POST",
    body: { RefreshToken: secondRotated.body.refresh_token },
  });
  assert.equal(logout.status, 200);
  const afterLogout = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: secondRotated.body.refresh_token },
  });
  assert.equal(afterLogout.status, 401, "logout invalidates refresh");
  const unknownLogout = await api("/auth/logout", {
    method: "POST",
    body: { RefreshToken: "never-issued" },
  });
  assert.equal(unknownLogout.status, 200, "logout never leaks token validity");
});

test("anonymous token still cannot refresh", async () => {
  const anon = await api("/auth/token", {
    method: "POST",
    body: { GrantType: "authenticate_site" },
  });
  assert.equal(anon.status, 200);
  assert.equal(anon.body.refresh_token, undefined);
  const refresh = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: anon.body.login_token },
  });
  assert.equal(refresh.status, 401);
});

test("users pagination: pages, search, clamps, exact totals beyond 100", async () => {
  const db = mongoose.connection;
  const docs = Array.from({ length: 115 }, (_, i) => ({
    _id: `${marker}-user-${i + 1}`,
    FirstName: "Phase3D",
    LastName: `Page${i + 1}`,
    DisplayName: `Phase3D ${stamp} Page ${String(i + 1).padStart(3, "0")}`,
    Email: `${marker}-${String(i + 1).padStart(3, "0")}@local.test`,
    Password: null,
    Active: i < 40,
    Roles: ["appuser", "annonymous", "customer"],
    RolesAllowedToRead: ["admin"],
    RolesAllowedToUpdate: ["admin"],
    RolesAllowedToWrite: ["admin"],
    createdAt: new Date(testStart.getTime() + i * 1000),
    updatedAt: new Date(testStart.getTime() + i * 1000),
  }));
  await db.collection("users").insertMany(docs as any);
  const kw = encodeURIComponent(marker);

  const page1 = await api(`/user/get?keyword=${kw}&page=1&limit=10`, {}, adminToken);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.Data.length, 10);
  assert.equal(page1.body.TotalCount, 115, "exact total beyond 100");
  assert.equal(page1.body.Page, 1);
  assert.equal(page1.body.PageSize, 10);
  assert.equal(page1.body.TotalPages, 12);
  assert.equal(page1.body.ActiveCount, 40, "exact active count");

  const page2 = await api(`/user/get?keyword=${kw}&page=2&limit=10`, {}, adminToken);
  const ids1 = new Set(page1.body.Data.map((u: any) => u.ItemId));
  assert.ok(page2.body.Data.every((u: any) => !ids1.has(u.ItemId)), "pages do not overlap");

  const last = await api(`/user/get?keyword=${kw}&page=12&limit=10`, {}, adminToken);
  assert.equal(last.body.Data.length, 5, "last page holds the remainder");

  const defaults = await api(`/user/get?keyword=${kw}`, {}, adminToken);
  assert.equal(defaults.body.PageSize, 20, "no params = default limit 20");
  assert.equal(defaults.body.Data.length, 20);
  assert.equal(defaults.body.TotalCount, 115);

  const clamped = await api(`/user/get?keyword=${kw}&limit=500`, {}, adminToken);
  assert.equal(clamped.body.PageSize, 100, "limit clamped to 100");
  assert.equal(clamped.body.Data.length, 100);
  assert.equal(clamped.body.TotalCount, 115, "dashboard total stays exact at the clamp");

  const tiny = await api(`/user/get?keyword=${kw}&limit=0`, {}, adminToken);
  assert.equal(tiny.body.PageSize, 1);
  assert.equal(tiny.body.Data.length, 1);

  const alias = await api(`/user/get?keyword=${kw}&size=5&page=2`, {}, adminToken);
  assert.equal(alias.body.PageSize, 5, "legacy size= still works");
  assert.equal(alias.body.Data.length, 5);

  // Search + pagination together: emails ...-11x match 110..115 only.
  const searched = await api(
    `/user/get?keyword=${encodeURIComponent(`${marker}-11`)}&page=1&limit=4`,
    {},
    adminToken,
  );
  assert.equal(searched.body.TotalCount, 6, "search narrows the exact total");
  assert.equal(searched.body.Data.length, 4);
  assert.equal(searched.body.TotalPages, 2);

  // Dashboard shape: recent page of 5, exact totals alongside.
  const dash = await api(`/user/get?keyword=${kw}&page=1&limit=5`, {}, adminToken);
  assert.equal(dash.body.Data.length, 5);
  assert.equal(dash.body.TotalCount, 115);
  assert.equal(dash.body.ActiveCount, 40);
});

test("documents pagination: pages, exact total/size beyond 100, ownership", async () => {
  const db = mongoose.connection;
  const docs = Array.from({ length: 115 }, (_, i) => ({
    _id: `${marker}-file-${i + 1}`,
    FileName: `${marker}-doc-${String(i + 1).padStart(3, "0")}.txt`,
    FileLocation: `/tmp/${marker}/`,
    FileSize: 100,
    RolesAllowedToRead: ["admin"],
    RolesAllowedToDelete: ["admin"],
    IdsAllowedToRead: [adminId],
    createdAt: new Date(testStart.getTime() + i * 1000),
    updatedAt: new Date(testStart.getTime() + i * 1000),
  }));
  await db.collection("fileinfos").insertMany(docs as any);
  const kw = encodeURIComponent(marker);

  const page1 = await api(`/storage/getFiles?keyword=${kw}&page=1&limit=50`, {}, adminToken);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.Data.length, 50);
  assert.equal(page1.body.TotalCount, 115);
  assert.equal(page1.body.TotalPages, 3);
  assert.equal(page1.body.TotalSize, 11500, "exact storage total beyond one page");

  const page3 = await api(`/storage/getFiles?keyword=${kw}&page=3&limit=50`, {}, adminToken);
  assert.equal(page3.body.Data.length, 15);
  const ids1 = new Set(page1.body.Data.map((f: any) => f.ItemId));
  assert.ok(page3.body.Data.every((f: any) => !ids1.has(f.ItemId)), "pages do not overlap");

  const defaults = await api(`/storage/getFiles?keyword=${kw}`, {}, adminToken);
  assert.equal(defaults.body.PageSize, 20);
  assert.equal(defaults.body.TotalCount, 115);

  const clamped = await api(`/storage/getFiles?keyword=${kw}&limit=999`, {}, adminToken);
  assert.equal(clamped.body.PageSize, 100);
  assert.equal(clamped.body.TotalCount, 115);

  // Ownership still applies under pagination: the demo customer owns none
  // of these, so their filtered total is 0, not 115.
  const customerView = await api(`/storage/getFiles?keyword=${kw}`, {}, customerToken);
  assert.equal(customerView.status, 200);
  assert.equal(customerView.body.TotalCount, 0);
  assert.equal(customerView.body.Data.length, 0);
});

test("login logs: admin list/stats/pagination, customer+anonymous denied", async () => {
  const db = mongoose.connection;
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  await db.collection("userloginlogs").insertMany([
    { _id: `${marker}-log-1`, UserId: `${marker}-user-1`, DisplayName: loggerName, LoginTime: now },
    {
      _id: `${marker}-log-2`,
      UserId: `${marker}-user-1`,
      DisplayName: loggerName,
      LoginTime: new Date(now.getTime() - dayMs),
    },
    {
      _id: `${marker}-log-3`,
      UserId: `${marker}-user-2`,
      DisplayName: loggerName,
      LoginTime: new Date(now.getTime() - 8 * dayMs),
    },
  ] as any);
  const kw = encodeURIComponent(loggerName);

  const page1 = await api(`/auth/login-logs?keyword=${kw}&page=1&limit=2`, {}, adminToken);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.Data.length, 2);
  assert.equal(page1.body.TotalCount, 3);
  assert.equal(page1.body.TotalPages, 2);
  assert.equal(page1.body.PageSize, 2);
  // Only real fields are exposed — no password/token material exists here.
  for (const row of page1.body.Data) {
    assert.deepEqual(
      Object.keys(row).sort(),
      ["DisplayName", "ItemId", "LoginTime", "UserId", "_id"].sort(),
    );
  }
  const page2 = await api(`/auth/login-logs?keyword=${kw}&page=2&limit=2`, {}, adminToken);
  assert.equal(page2.body.Data.length, 1);
  assert.notEqual(page2.body.Data[0].ItemId, page1.body.Data[0].ItemId);

  // Stats are exact against the collection at this moment.
  const stats = page1.body.Stats;
  assert.ok(stats, "stats ride along with the list");
  assert.equal(stats.TotalLogins, await db.collection("userloginlogs").countDocuments());
  const distinct = await db
    .collection("userloginlogs")
    .distinct("UserId", { UserId: { $nin: [null, ""] } } as any);
  assert.equal(stats.UniqueUsers, distinct.length);
  assert.equal(stats.DailyLast14Days.length, 14);
  assert.equal(
    stats.DailyLast14Days[13].count,
    stats.TodayLogins,
    "today's daily bucket equals TodayLogins",
  );
  assert.ok(stats.Last7DaysLogins >= 2, "now + yesterday rows are inside 7 days");
  assert.ok(stats.Last6MonthsLogins >= stats.Last7DaysLogins);

  const statsOnly = await api("/auth/login-stats", {}, adminToken);
  assert.equal(statsOnly.status, 200);
  assert.equal(statsOnly.body.Data.TotalLogins, stats.TotalLogins);

  // Date range filter (old endpoint ignored its date params).
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const ranged = await api(
    `/auth/login-logs?keyword=${kw}&from=${iso(new Date(now.getTime() - dayMs))}&to=${iso(now)}`,
    {},
    adminToken,
  );
  assert.equal(ranged.status, 200);
  assert.equal(ranged.body.TotalCount, 2, "8-days-ago row excluded by range");
  const badRange = await api(`/auth/login-logs?from=not-a-date`, {}, adminToken);
  assert.equal(badRange.status, 400);

  // Old path kept, now guarded + paginated.
  const alias = await api(
    "/auth/getloginlog",
    { method: "POST", body: { keyword: loggerName, page: 1, limit: 2 } },
    adminToken,
  );
  assert.equal(alias.status, 200);
  assert.equal(alias.body.TotalCount, 3);
  assert.equal(alias.body.Data.length, 2);

  // Customer and anonymous are denied everywhere; no token is 401.
  assert.equal((await api("/auth/login-logs", {}, customerToken)).status, 403);
  assert.equal((await api("/auth/login-stats", {}, customerToken)).status, 403);
  assert.equal(
    (await api("/auth/getloginlog", { method: "POST", body: {} }, customerToken)).status,
    403,
  );
  const anon = await api("/auth/token", {
    method: "POST",
    body: { GrantType: "authenticate_site" },
  });
  assert.equal((await api("/auth/login-logs", {}, anon.body.login_token)).status, 403);
  assert.equal((await api("/auth/login-logs")).status, 401);
});
