import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import {
  createFeatureMapMiddleware,
  decideFeatureAccess,
  featureMapEnforced,
  rowMatchesRoute,
} from "./lib/featureMap.js";

// Phase 3C integration tests: admin-only signup (business-logic revert:
// public self-signup disabled) + anonymous website token +
// FeatureEndpointMap enforcement, against the LOCAL copy only (backend
// :4100, local Mongo :27018, mail preview mode — nothing is sent). Temp
// users/contacts/preview files and ONE temporary featureendpointmaps row
// (auth/me -> customer, inserted then deleted to prove an explicit map
// row can deny a role the guard would allow) are removed afterwards;
// seeded map rows are never mutated and all counts must return to their
// starting values.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";
const PREVIEW_DIR =
  process.env.MAIL_PREVIEW_DIR ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".mail-preview");

const stamp = Date.now();
const signupEmail = `phase3c-signup-${stamp}@local.test`;
const escalationEmail = `phase3c-escalation-${stamp}@local.test`;
const honeypotEmail = `phase3c-honeypot-${stamp}@local.test`;
const contactEmail = `phase3c-contact-${stamp}@local.test`;
const tempMapRowId = `phase3c-temp-map-${stamp}`;
const chosenPassword = "SignupPass@12345";

let adminToken = "";
let adminId = "";
let demoCustomerToken = "";
let demoCustomerId = "";
let signupUserId = "";
const testStart = new Date();
const startCounts: Record<string, number> = {};
let previewBefore = new Set<string>();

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

const decodePayload = (token: string) =>
  JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));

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
  previewBefore = new Set(await readdir(PREVIEW_DIR).catch(() => [] as string[]));
  const admin = await login("admin@local.test", "Admin@12345");
  assert.equal(admin.status, 200, "admin login");
  adminToken = admin.body.login_token;
  adminId = admin.body.user.id;
  const demo = await login("customer@local.test", "Customer@12345");
  assert.equal(demo.status, 200, "demo customer login");
  demoCustomerToken = demo.body.login_token;
  demoCustomerId = demo.body.user.id;
});

after(async () => {
  const db = mongoose.connection;
  const tempUsers = await db
    .collection("users")
    .find({ Email: { $in: [signupEmail, escalationEmail, honeypotEmail] } } as any)
    .project({ _id: 1 })
    .toArray();
  const tempIds = tempUsers.map((u: any) => u._id);
  await db.collection("featureendpointmaps").deleteMany({ _id: tempMapRowId } as any);
  await db
    .collection("users")
    .deleteMany({ Email: { $in: [signupEmail, escalationEmail, honeypotEmail] } } as any);
  await db.collection("contacts").deleteMany({ Email: contactEmail } as any);
  await db.collection("userloginlogs").deleteMany({
    UserId: { $in: [adminId, demoCustomerId, ...tempIds].filter(Boolean) },
    LoginTime: { $gte: testStart },
  } as any);
  const files = await readdir(PREVIEW_DIR).catch(() => [] as string[]);
  for (const file of files) {
    if (!previewBefore.has(file)) await rm(path.join(PREVIEW_DIR, file), { force: true });
  }
  const end = await counts();
  assert.deepEqual(end, startCounts, `counts restored: ${JSON.stringify(end)}`);
  await mongoose.disconnect();
});

test("public signup denied; admin signup creates an Active customer with the exact old role set, then login works", async () => {
  const publicAttempt = await api("/auth/signup", {
    method: "POST",
    body: {
      FirstName: "Public",
      LastName: "Attempt",
      Email: `phase3c-public-${stamp}@local.test`,
      Password: chosenPassword,
    },
  });
  assert.equal(publicAttempt.status, 401, "unauthenticated signup denied");
  const customerAttempt = await api(
    "/auth/signup",
    {
      method: "POST",
      body: {
        FirstName: "Customer",
        LastName: "Attempt",
        Email: `phase3c-customer-signup-${stamp}@local.test`,
        Password: chosenPassword,
      },
    },
    demoCustomerToken,
  );
  assert.equal(customerAttempt.status, 403, "customer signup denied (admin-only)");
  const res = await api("/auth/signup", {
    method: "POST",
    body: {
      FirstName: "Phase3C",
      LastName: "Signup",
      Email: signupEmail.toUpperCase(), // stored lowercase
      Phone: "0123456789",
      Password: chosenPassword,
    },
  }, adminToken);
  assert.equal(res.status, 200);
  assert.equal(res.body, true, "old response shape: true");

  const user: any = await mongoose.connection
    .collection("users")
    .findOne({ Email: signupEmail } as any);
  assert.ok(user, "user row created");
  signupUserId = user._id;
  assert.deepEqual(user.Roles, ["annonymous", "customer", "appuser"]);
  assert.equal(user.Active, true);
  assert.equal(user.DisplayName, "Phase3C Signup");
  assert.deepEqual(user.RolesAllowedToRead, ["admin"]);
  assert.deepEqual(user.RolesAllowedToUpdate, ["admin"]);
  assert.deepEqual(user.RolesAllowedToWrite, ["admin"]);
  assert.ok(String(user.Password).startsWith("$2"), "password is bcrypt-hashed");
  assert.notEqual(user.Password, chosenPassword);

  // No activation step on the admin signup path: sign in immediately,
  // even with different email casing.
  const session = await login(signupEmail.toUpperCase(), chosenPassword);
  assert.equal(session.status, 200, "signup -> login chain");
  assert.deepEqual(session.body.user.Roles, ["annonymous", "customer", "appuser"]);
  const me = await api("/auth/me", {}, session.body.login_token);
  assert.equal(me.status, 200);
  assert.equal(me.body.Email, signupEmail);
});

test("signup ignores role/permission escalation fields in the payload", async () => {
  const res = await api("/auth/signup", {
    method: "POST",
    body: {
      FirstName: "Phase3C",
      LastName: "Escalation",
      Email: escalationEmail,
      Password: chosenPassword,
      Roles: ["admin"],
      Active: false,
      _id: "phase3c-fixed-id",
      RolesAllowedToRead: ["customer"],
      RolesAllowedToWrite: ["customer"],
      Finance: 999999,
      NameOfCompany: "Should Not Store",
    },
  }, adminToken);
  assert.equal(res.status, 200);

  const user: any = await mongoose.connection
    .collection("users")
    .findOne({ Email: escalationEmail } as any);
  assert.ok(user);
  assert.deepEqual(user.Roles, ["annonymous", "customer", "appuser"], "roles forced");
  assert.equal(user.Active, true, "Active forced true");
  assert.notEqual(user._id, "phase3c-fixed-id");
  assert.deepEqual(user.RolesAllowedToRead, ["admin"]);
  assert.equal(user.Finance, undefined, "finance field not stored");
  assert.equal(user.NameOfCompany, undefined, "non-allowlisted field not stored");

  const session = await login(escalationEmail, chosenPassword);
  assert.equal(session.status, 200);
  assert.ok(!decodePayload(session.body.login_token).Roles.includes("admin"));
  const adminOnly = await api("/user/get", {}, session.body.login_token);
  assert.equal(adminOnly.status, 403, "escalated signup cannot list users");
});

test("signup validation, duplicate email and honeypot", async () => {
  const duplicate = await api("/auth/signup", {
    method: "POST",
    body: {
      FirstName: "Dupe",
      LastName: "User",
      Email: signupEmail,
      Password: chosenPassword,
    },
  }, adminToken);
  assert.equal(duplicate.status, 409, "duplicate email (old behaviour)");
  assert.equal(duplicate.body.message, "Email already exists");

  const short = await api("/auth/signup", {
    method: "POST",
    body: { FirstName: "A", LastName: "B", Email: `phase3c-short-${stamp}@local.test`, Password: "short" },
  }, adminToken);
  assert.equal(short.status, 400, "password minimum 8");

  const badEmail = await api("/auth/signup", {
    method: "POST",
    body: { FirstName: "A", LastName: "B", Email: "not-an-email", Password: chosenPassword },
  }, adminToken);
  assert.equal(badEmail.status, 400);

  const noName = await api("/auth/signup", {
    method: "POST",
    body: { Email: `phase3c-noname-${stamp}@local.test`, Password: chosenPassword },
  }, adminToken);
  assert.equal(noName.status, 400);

  const honeypot = await api("/auth/signup", {
    method: "POST",
    body: {
      FirstName: "Bot",
      LastName: "Filled",
      Email: honeypotEmail,
      Password: chosenPassword,
      Website: "https://spam.example",
    },
  }, adminToken);
  assert.equal(honeypot.status, 200, "honeypot gets fake success");
  const created = await mongoose.connection
    .collection("users")
    .countDocuments({ Email: honeypotEmail } as any);
  assert.equal(created, 0, "honeypot created nothing");
});

test("anonymous token: short-lived, annonymous-only, sendEmail allowed, account routes denied", async () => {
  const issued = await api("/auth/token", {
    method: "POST",
    body: { GrantType: "authenticate_site" },
  });
  assert.equal(issued.status, 200);
  assert.ok(issued.body.login_token, "login_token issued (old shape)");
  assert.equal(issued.body.refresh_token, undefined, "no refresh token for anonymous");
  assert.ok(issued.body.expires_in <= 900, "short expiry");
  const payload = decodePayload(issued.body.login_token);
  assert.deepEqual(payload.Roles, ["annonymous"]);
  assert.equal(payload.UserId, undefined, "no UserId claim");
  assert.ok(payload.exp - payload.iat <= 900, "JWT lifetime <= 15 minutes");
  const anon = issued.body.login_token;

  const badGrant = await api("/auth/token", { method: "POST", body: { GrantType: "nope" } });
  assert.equal(badGrant.status, 400, "unknown GrantType rejected like the old backend");

  // The one allowed endpoint: contact sendEmail (preview mail locally).
  const sent = await api(
    "/business/sendEmail",
    {
      method: "POST",
      body: {
        Name: "Phase3C Visitor",
        Email: contactEmail,
        Subject: "Anonymous contact test",
        Message: "Sent with the anonymous website token.",
      },
    },
    anon,
  );
  assert.equal(sent.status, 201, "anonymous sendEmail allowed");
  const contact = await mongoose.connection
    .collection("contacts")
    .countDocuments({ Email: contactEmail } as any);
  assert.equal(contact, 1, "contact record saved");

  // Explicitly denied everywhere account-shaped.
  for (const [method, pathname, body] of [
    ["GET", "/auth/me", undefined],
    ["GET", "/user/get", undefined],
    ["GET", `/user/getById/${demoCustomerId}`, undefined],
    ["POST", "/user/createCustomer", { FirstName: "X", LastName: "Y", Email: "x@local.test" }],
    ["POST", "/user/update", { ItemId: demoCustomerId, FirstName: "X" }],
    ["GET", "/storage/getFiles", undefined],
    ["GET", `/storage/getFilesByUser/${demoCustomerId}`, undefined],
    ["POST", "/storage/uploadFile", {}],
  ] as const) {
    const res = await api(pathname, { method, body }, anon);
    assert.equal(res.status, 403, `anonymous denied: ${method} ${pathname}`);
  }

  // Cannot be refreshed/upgraded into a user session.
  const refresh = await api("/auth/refresh", {
    method: "POST",
    body: { RefreshToken: anon },
  });
  assert.equal(refresh.status, 401, "anonymous token is not a refresh token");

  // And no token at all is still 401 on sendEmail.
  const unauthenticated = await api("/business/sendEmail", {
    method: "POST",
    body: { Name: "No", Email: contactEmail, Subject: "No", Message: "No token." },
  });
  assert.equal(unauthenticated.status, 401);
});

test("feature map: seeded rows allow normal admin/customer flows, supplements cover approved deviations", async () => {
  const adminList = await api("/user/get", {}, adminToken);
  assert.equal(adminList.status, 200, "map row user/get->admin allows admin");

  const customerList = await api("/user/get", {}, demoCustomerToken);
  assert.equal(customerList.status, 403, "map row user/get->admin denies customer");

  const customerFiles = await api("/storage/getFiles", {}, demoCustomerToken);
  assert.equal(customerFiles.status, 200, "map row storage/getFiles->appuser allows customer");

  const adminFiles = await api("/storage/getFiles", {}, adminToken);
  assert.equal(adminFiles.status, 200, "admin carries appuser, storage allowed");

  // Seeded row is admin-only; Phase 2 self-access supplement allows own record.
  const ownRecord = await api(`/user/getById/${demoCustomerId}`, {}, demoCustomerToken);
  assert.equal(ownRecord.status, 200, "customer reads own record (supplement)");

  const otherRecord = await api(`/user/getById/${signupUserId}`, {}, demoCustomerToken);
  assert.equal(otherRecord.status, 403, "ownership guard still denies other records");

  // Fallback: auth/me has no seeded map row, code table mirrors the guard.
  const me = await api("/auth/me", {}, adminToken);
  assert.equal(me.status, 200, "fallback allows admin on auth/me");
});

test("feature map: explicit map row denies a role the guard would allow (temp row, removed)", async () => {
  const db = mongoose.connection;
  assert.equal(
    await db.collection("featureendpointmaps").countDocuments({ APIToAccess: "auth/me" } as any),
    0,
    "no seeded auth/me row (fallback currently applies)",
  );
  try {
    await db.collection("featureendpointmaps").insertOne({
      _id: tempMapRowId,
      FeatureId: "Auth",
      FeatureName: "AUTH",
      APIToAccess: "auth/me",
      RoleName: "customer",
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    const adminMe = await api("/auth/me", {}, adminToken);
    assert.equal(adminMe.status, 403, "map row auth/me->customer denies admin despite guard");

    const customerMe = await api("/auth/me", {}, demoCustomerToken);
    assert.equal(customerMe.status, 200, "map row allows the listed role");
  } finally {
    await db.collection("featureendpointmaps").deleteMany({ _id: tempMapRowId } as any);
  }
  const adminMeAgain = await api("/auth/me", {}, adminToken);
  assert.equal(adminMeAgain.status, 200, "fallback applies again after temp row removal");
});

test("feature map decision rules and toggle (unit, in-memory override)", async () => {
  // Map authoritative: override rows replace the seeded map, empty
  // fallback/supplements — a role with no row is denied.
  const deny = decideFeatureAccess(
    "storage/getfiles",
    ["customer", "appuser"],
    [{ APIToAccess: "storage/getFiles", RoleName: "admin" }],
    { fallback: {}, supplements: {} },
  );
  assert.equal(deny.allowed, false);
  assert.equal(deny.source, "map");

  const fallback = decideFeatureAccess("auth/me", ["admin"], []);
  assert.equal(fallback.allowed, true);
  assert.equal(fallback.source, "fallback");

  const supplement = decideFeatureAccess("business/sendemail", ["annonymous"], [
    { APIToAccess: "business/sendEmail", RoleName: "admin" },
  ]);
  assert.equal(supplement.allowed, true);
  assert.equal(supplement.source, "map+supplement");

  // Restored customer own-document upload (2026-12-27): supplement
  // allows customer even against an admin-only map row; ownership
  // itself is enforced in the storage handler. Delete is admin-only
  // (2026-12-31): no supplement, fallback denies customer.
  const ownUpload = decideFeatureAccess("storage/uploadfile", ["customer", "appuser"], [
    { APIToAccess: "storage/uploadFile", RoleName: "admin" },
  ]);
  assert.equal(ownUpload.allowed, true, "customer upload supplement");
  const ownDelete = decideFeatureAccess("storage/deletefile", ["customer", "appuser"], [
    { APIToAccess: "storage/deleteFile", RoleName: "admin" },
  ]);
  assert.equal(ownDelete.allowed, false, "customer delete denied, no supplement");
  const deleteFallback = decideFeatureAccess("storage/deletefile", ["customer"], []);
  assert.equal(deleteFallback.allowed, false, "no deleteFile row: fallback denies customer");
  assert.equal(deleteFallback.source, "fallback");
  const adminDelete = decideFeatureAccess("storage/deletefile", ["admin"], []);
  assert.equal(adminDelete.allowed, true, "fallback allows admin delete");

  const unknown = decideFeatureAccess("no/such-route", ["admin"], []);
  assert.equal(unknown.allowed, false, "unknown route fails closed");
  assert.equal(unknown.source, "none");

  assert.equal(rowMatchesRoute("storage/getFile/:fileId", "storage/getfile"), true);
  assert.equal(rowMatchesRoute("/user/get", "user/get"), true);
  assert.equal(rowMatchesRoute("user/getById", "user/get"), false, "no prefix matching");
  assert.equal(rowMatchesRoute("user/get", "user/getbyemail"), false);

  assert.equal(featureMapEnforced({} as NodeJS.ProcessEnv), true, "default ON");
  assert.equal(
    featureMapEnforced({ FEATURE_MAP_ENFORCE: "false" } as NodeJS.ProcessEnv),
    false,
  );
  assert.equal(featureMapEnforced({ FEATURE_MAP_ENFORCE: "0" } as NodeJS.ProcessEnv), false);

  // Toggle off: middleware passes even where the map would deny.
  const runMiddleware = (enforce: boolean) =>
    new Promise<{ nextCalled: boolean; status: number }>((resolve) => {
      const middleware = createFeatureMapMiddleware("user/get", {
        enforce,
        loadRows: async () => [{ APIToAccess: "user/get", RoleName: "customer" }],
        fallback: {},
        supplements: {},
      });
      const req: any = { auth: { UserId: "u1", Roles: ["admin"] } };
      const res: any = {
        statusCode: 200,
        status(code: number) {
          this.statusCode = code;
          return this;
        },
        json() {
          resolve({ nextCalled: false, status: this.statusCode });
          return this;
        },
      };
      void middleware(req, res, () => resolve({ nextCalled: true, status: 200 }));
    });

  assert.deepEqual(await runMiddleware(false), { nextCalled: true, status: 200 });
  assert.deepEqual(await runMiddleware(true), { nextCalled: false, status: 403 });
});
