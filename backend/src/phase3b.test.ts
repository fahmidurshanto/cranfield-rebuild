import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { createMemoryActivationStore } from "./lib/activation.js";
import { rateLimit } from "./lib/rateLimit.js";

// Phase 3B integration tests: activation/setPassword/email + sendEmail
// against the LOCAL copy only (backend :4100, local Mongo :27018, mail in
// preview mode — nothing is sent). Temp customers/contacts/preview files
// are created, exercised and removed; collection counts must return to
// their starting values.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";
const PREVIEW_DIR =
  process.env.MAIL_PREVIEW_DIR ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".mail-preview");

const stamp = Date.now();
const pendingEmail = `phase3b-pending-${stamp}@local.test`;
const passwordEmail = `phase3b-password-${stamp}@local.test`;
const contactEmail = `phase3b-contact-${stamp}@local.test`;
const chosenPassword = "ChosenPass@12345";

let adminToken = "";
let adminId = "";
let demoCustomerToken = "";
let demoCustomerId = "";
let pendingId = "";
let passwordUserId = "";
let firstToken = "";
let secondToken = "";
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

async function login(Email: string, Password: string) {
  return api("/auth/token", {
    method: "POST",
    body: { Email, Password, GrantType: "password" },
  });
}

async function counts() {
  const out: Record<string, number> = {};
  for (const c of ["users", "fileinfos", "contacts", "userloginlogs", "featureendpointmaps"]) {
    out[c] = await mongoose.connection.collection(c).countDocuments();
  }
  return out;
}

async function previewMails() {
  const files = await readdir(PREVIEW_DIR).catch(() => [] as string[]);
  const mails: any[] = [];
  for (const file of files.filter((f) => f.endsWith(".json"))) {
    try {
      mails.push({ file, ...JSON.parse(await readFile(path.join(PREVIEW_DIR, file), "utf8")) });
    } catch {
      /* ignore partial/foreign files */
    }
  }
  return mails.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}

async function latestActivationToken(email: string, exclude = "") {
  const mails = (await previewMails()).filter(
    (m) => m.to === email && String(m.subject).includes("Set your"),
  );
  assert.ok(mails.length, `activation preview mail for ${email} exists`);
  const mail = mails[mails.length - 1];
  const match = String(mail.text).match(/\/set-password\?token=([A-Za-z0-9_-]+)/);
  assert.ok(match, "preview mail contains a set-password link with token");
  assert.notEqual(match[1], exclude, "resend issued a different token");
  return match[1];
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
  await db.collection("users").deleteMany({ Email: { $in: [pendingEmail, passwordEmail] } } as any);
  await db.collection("contacts").deleteMany({ Email: contactEmail } as any);
  await db.collection("userloginlogs").deleteMany({
    UserId: { $in: [pendingId, passwordUserId, adminId, demoCustomerId].filter(Boolean) },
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

// --- unit: token store + rate limiter (expiry needs clock injection) ---

test("activation store: single-use, resend invalidates, expiry via injected clock", async () => {
  let now = 1_000_000;
  const store = createMemoryActivationStore(() => now);
  const t1 = await store.issue("user-1", 60);
  assert.ok(t1.length >= 40, "token is long/random");
  const t2 = await store.issue("user-1", 60); // resend
  assert.notEqual(t1, t2);
  assert.equal(await store.consume(t1), null, "previous token invalidated by resend");
  assert.equal(await store.consume("bogus-token"), null);
  assert.equal(await store.consume(t2), "user-1");
  assert.equal(await store.consume(t2), null, "token is single-use");

  const t3 = await store.issue("user-2", 60);
  now += 61_000; // past the 60s TTL
  assert.equal(await store.consume(t3), null, "expired token rejected");

  const t4 = await store.issue("user-3", 60);
  await store.invalidateUser("user-3");
  assert.equal(await store.consume(t4), null, "invalidated token rejected");
});

test("rate limiter: allows up to max, then 429 with Retry-After", async () => {
  const mw = rateLimit({ windowMs: 60_000, max: 2 });
  const run = () =>
    new Promise<{ status: number; retryAfter?: string }>((resolve) => {
      const res: any = {
        headers: {} as Record<string, string>,
        setHeader(k: string, v: string) {
          this.headers[k] = v;
        },
        status(code: number) {
          this.code = code;
          return this;
        },
        json() {
          resolve({ status: this.code, retryAfter: this.headers["Retry-After"] });
          return this;
        },
      };
      mw({ ip: "203.0.113.9" } as any, res, () => resolve({ status: 200 }));
    });
  assert.equal((await run()).status, 200);
  assert.equal((await run()).status, 200);
  const blocked = await run();
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.retryAfter) > 0);
});

// --- integration: activation chain ---

test("unauthenticated and non-admin actions are denied", async () => {
  for (const [pathname, body] of [
    ["/user/createCustomer", { FirstName: "X", LastName: "Y", Email: pendingEmail }],
    ["/user/resendActivation", { ItemId: "whatever" }],
    ["/business/sendEmail", { Name: "X", Email: contactEmail, Subject: "S", Message: "M" }],
  ] as const) {
    const r = await api(pathname, { method: "POST", body });
    assert.equal(r.status, 401, `${pathname} unauthenticated`);
  }
  const asCustomer = await api(
    "/user/resendActivation",
    { method: "POST", body: { ItemId: "whatever" } },
    demoCustomerToken,
  );
  assert.equal(asCustomer.status, 403, "customer cannot resend activation");
});

test("admin creates customer without password: pending, cannot login, preview mail has link", async () => {
  const r = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase3B",
        LastName: "Pending",
        Email: pendingEmail,
        Active: true, // must be forced false while pending
      },
    },
    adminToken,
  );
  assert.equal(r.status, 201, JSON.stringify(r.body));
  pendingId = r.body.Data.ItemId;
  assert.equal(r.body.Data.ActivationPending, true);
  assert.equal(r.body.Data.ActivationEmailSent, true, "preview mail written");
  assert.equal(r.body.Data.Active, false);
  assert.ok(!("Password" in r.body.Data), "password never returned");

  const raw: any = await mongoose.connection
    .collection("users")
    .findOne({ _id: pendingId as any });
  assert.equal(raw.Password, null, "old shape: Password null while pending");
  assert.equal(raw.Active, false);
  assert.ok(!("ActivationId" in raw), "no plaintext token stored on the user row");
  assert.ok(!("ActivationPending" in raw), "pending flag is API-only, not a DB field");
  assert.deepEqual(raw.Roles, ["appuser", "annonymous", "customer"]);

  const attempt = await login(pendingEmail, chosenPassword);
  assert.equal(attempt.status, 401, "pending customer cannot login");
  assert.equal(attempt.body.message, "Incorrect email or password", "generic message");

  firstToken = await latestActivationToken(pendingEmail);
});

test("resend invalidates the first link; new link sets password; reuse fails; login works", async () => {
  const resend = await api(
    "/user/resendActivation",
    { method: "POST", body: { ItemId: pendingId } },
    adminToken,
  );
  assert.equal(resend.status, 200, JSON.stringify(resend.body));
  assert.equal(resend.body.Data.ActivationEmailSent, true);
  secondToken = await latestActivationToken(pendingEmail, firstToken);

  const oldLink = await api("/auth/setPassword", {
    method: "POST",
    body: { ActivationId: firstToken, Password: chosenPassword },
  });
  assert.equal(oldLink.status, 400, "old link dead after resend");
  assert.match(oldLink.body.message, /invalid or has expired/);

  const short = await api("/auth/setPassword", {
    method: "POST",
    body: { ActivationId: secondToken, Password: "short" },
  });
  assert.equal(short.status, 400, "short password rejected without burning the token");

  const bogus = await api("/auth/setPassword", {
    method: "POST",
    body: { ActivationId: "not-a-real-token", Password: chosenPassword },
  });
  assert.equal(bogus.status, 400);
  assert.equal(bogus.body.message, oldLink.body.message, "same generic error, no enumeration");

  const ok = await api("/auth/setPassword", {
    method: "POST",
    body: { ActivationId: secondToken, Password: chosenPassword },
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));

  const reuse = await api("/auth/setPassword", {
    method: "POST",
    body: { ActivationId: secondToken, Password: "AnotherPass@123" },
  });
  assert.equal(reuse.status, 400, "token reuse fails");
  assert.equal(reuse.body.message, oldLink.body.message);

  const raw: any = await mongoose.connection
    .collection("users")
    .findOne({ _id: pendingId as any });
  assert.ok(String(raw.Password).startsWith("$2"), "bcrypt hash stored, same format as before");
  assert.equal(raw.Active, true, "setPassword activates the account");

  const session = await login(pendingEmail, chosenPassword);
  assert.equal(session.status, 200, "customer can login after setting password");

  const resendAfter = await api(
    "/user/resendActivation",
    { method: "POST", body: { ItemId: pendingId } },
    adminToken,
  );
  assert.equal(resendAfter.status, 409, "no resend once a password exists");
});

test("create with password is unchanged: active as set, login works, not pending", async () => {
  const r = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase3B",
        LastName: "Password",
        Email: passwordEmail,
        Password: "InitialPass@12345",
        Active: true,
      },
    },
    adminToken,
  );
  assert.equal(r.status, 201, JSON.stringify(r.body));
  passwordUserId = r.body.Data.ItemId;
  assert.equal(r.body.Data.ActivationPending, false);
  assert.equal(r.body.Data.Active, true);
  assert.ok(!("ActivationEmailSent" in r.body.Data), "no activation mail for password create");
  const session = await login(passwordEmail, "InitialPass@12345");
  assert.equal(session.status, 200);
  const mails = (await previewMails()).filter((m) => m.to === passwordEmail);
  assert.equal(mails.length, 0, "no preview mail for password create");
});

// --- integration: sendEmail / Contact ---

test("sendEmail saves Contact with exact old fields and previews to configured recipient", async () => {
  const payload = {
    Name: "Phase3B Sender",
    Email: contactEmail,
    Phone: "+8801000000000",
    Subject: "Phase 3B contact check",
    Message: "Hello <script>alert(1)</script> team",
    CompanyName: "Phase3B Ltd",
  };
  const r = await api("/business/sendEmail", { method: "POST", body: payload }, adminToken);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.Data.EmailDelivered, true);

  const raw: any = await mongoose.connection
    .collection("contacts")
    .findOne({ Email: contactEmail } as any);
  assert.ok(raw, "contact record saved");
  for (const [field, value] of Object.entries(payload)) {
    assert.equal(raw[field], value, `contacts.${field} exact`);
  }
  assert.equal(typeof raw._id, "string");
  assert.deepEqual(raw.RolesAllowedToRead, ["admin"]);
  assert.deepEqual(raw.RolesAllowedToUpdate, ["admin"]);
  assert.deepEqual(raw.RolesAllowedToWrite, ["admin"]);
  assert.ok(raw.createdAt && raw.updatedAt, "timestamps kept");

  const mails = (await previewMails()).filter((m) => m.subject === payload.Subject);
  assert.ok(mails.length, "contact preview mail written");
  const mail = mails[mails.length - 1];
  assert.notEqual(mail.to, contactEmail, "not mailed to the submitter (old open-relay fixed)");
  assert.equal(mail.replyTo, contactEmail, "submitter is Reply-To");
  assert.ok(mail.html.includes("&lt;script&gt;"), "HTML escaped");
  assert.ok(!mail.html.includes("<script>alert"), "no raw HTML injection");
  assert.ok(mail.html.includes("Phone: +8801000000000"), "phone labelled correctly");
});

test("sendEmail validation and honeypot", async () => {
  const missing = await api(
    "/business/sendEmail",
    { method: "POST", body: { Name: "X", Email: contactEmail, Subject: "S" } },
    adminToken,
  );
  assert.equal(missing.status, 400, "Message required");

  const badEmail = await api(
    "/business/sendEmail",
    { method: "POST", body: { Name: "X", Email: "nope", Subject: "S", Message: "M" } },
    adminToken,
  );
  assert.equal(badEmail.status, 400, "email format validated");

  const beforeHoneypot = await mongoose.connection.collection("contacts").countDocuments();
  const honeypot = await api(
    "/business/sendEmail",
    {
      method: "POST",
      body: {
        Name: "Bot",
        Email: contactEmail,
        Subject: "spam",
        Message: "spam",
        Website: "https://spam.example",
      },
    },
    adminToken,
  );
  assert.equal(honeypot.status, 200, "honeypot answers as if it worked");
  const afterHoneypot = await mongoose.connection.collection("contacts").countDocuments();
  assert.equal(afterHoneypot, beforeHoneypot, "honeypot saves nothing");
});
