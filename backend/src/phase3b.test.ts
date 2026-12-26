import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { rateLimit } from "./lib/rateLimit.js";

// Phase 3B integration tests, updated for business-logic revert item 3
// (2026-12-26): the administrator sets the customer's password directly
// in Add User, as on the live portal — there is no activation email or
// set-password link. Contact sendEmail tests are unchanged (item 4,
// sendEmail recipient, is still pending client decision).
// LOCAL copy only (backend :4100, local Mongo :27018, mail in preview
// mode — nothing is sent). Temp customers/contacts/preview files are
// created, exercised and removed; collection counts must return to
// their starting values.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";
const PREVIEW_DIR =
  process.env.MAIL_PREVIEW_DIR ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".mail-preview");

const stamp = Date.now();
const passwordEmail = `phase3b-password-${stamp}@local.test`;
const noPasswordEmail = `phase3b-nopassword-${stamp}@local.test`;
const contactEmail = `phase3b-contact-${stamp}@local.test`;
const initialPassword = "InitialPass@12345";
const changedPassword = "ChangedPass@12345";

let adminToken = "";
let adminId = "";
let demoCustomerToken = "";
let demoCustomerId = "";
let passwordUserId = "";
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
  await db.collection("users").deleteMany({ Email: { $in: [passwordEmail, noPasswordEmail] } } as any);
  await db.collection("contacts").deleteMany({ Email: contactEmail } as any);
  await db.collection("userloginlogs").deleteMany({
    UserId: { $in: [passwordUserId, adminId, demoCustomerId].filter(Boolean) },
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

// --- unit: rate limiter ---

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

// --- integration: admin sets the password directly (live logic) ---

test("unauthenticated and non-admin create are denied; activation endpoints are gone", async () => {
  for (const [pathname, body] of [
    ["/user/createCustomer", { FirstName: "X", LastName: "Y", Email: noPasswordEmail, Password: initialPassword }],
    ["/business/sendEmail", { Name: "X", Email: contactEmail, Subject: "S", Message: "M" }],
  ] as const) {
    const r = await api(pathname, { method: "POST", body });
    assert.equal(r.status, 401, `${pathname} unauthenticated`);
  }
  const asCustomer = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: { FirstName: "X", LastName: "Y", Email: noPasswordEmail, Password: initialPassword },
    },
    demoCustomerToken,
  );
  assert.equal(asCustomer.status, 403, "customer cannot create accounts");

  // The activation surface was removed (revert item 3): both endpoints 404.
  const resend = await api(
    "/user/resendActivation",
    { method: "POST", body: { ItemId: "whatever" } },
    adminToken,
  );
  assert.equal(resend.status, 404, "resendActivation removed");
  const setPassword = await api("/auth/setPassword", {
    method: "POST",
    body: { ActivationId: "whatever", Password: initialPassword },
  });
  assert.equal(setPassword.status, 404, "setPassword removed");
});

test("admin create without a password, or with a short one, is rejected and creates nothing", async () => {
  for (const body of [
    { FirstName: "Phase3B", LastName: "NoPassword", Email: noPasswordEmail },
    { FirstName: "Phase3B", LastName: "NoPassword", Email: noPasswordEmail, Password: "" },
    { FirstName: "Phase3B", LastName: "NoPassword", Email: noPasswordEmail, Password: "short" },
  ]) {
    const r = await api("/user/createCustomer", { method: "POST", body }, adminToken);
    assert.equal(r.status, 400, JSON.stringify(r.body));
    assert.match(r.body.message, /at least 8 characters/);
  }
  const lookup = await api(
    "/user/getByEmail",
    { method: "POST", body: { Email: noPasswordEmail } },
    adminToken,
  );
  assert.equal(lookup.status, 404, "no account was created");
  const mails = (await previewMails()).filter((m) => m.to === noPasswordEmail);
  assert.equal(mails.length, 0, "no mail written");
});

test("admin creates customer with password: signs in immediately, no mail, duplicate 409", async () => {
  const r = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase3B",
        LastName: "Password",
        Email: passwordEmail,
        Password: initialPassword,
        // No Active sent: defaults to true so the customer can sign in.
      },
    },
    adminToken,
  );
  assert.equal(r.status, 201, JSON.stringify(r.body));
  passwordUserId = r.body.Data.ItemId;
  assert.ok(passwordUserId);
  assert.equal(r.body.Data.Active, true);
  assert.ok(!("Password" in r.body.Data), "password never returned");
  assert.ok(!("ActivationPending" in r.body.Data), "no activation fields");
  assert.ok(!("ActivationEmailSent" in r.body.Data), "no activation fields");
  assert.ok(!JSON.stringify(r.body).includes("$2"), "no bcrypt hash in response");

  const raw: any = await mongoose.connection
    .collection("users")
    .findOne({ _id: passwordUserId as any });
  assert.ok(String(raw.Password).startsWith("$2"), "bcrypt hash stored, same format as before");
  assert.notEqual(raw.Password, initialPassword, "plaintext is never stored");
  assert.equal(raw.Active, true);
  assert.deepEqual(raw.Roles, ["appuser", "annonymous", "customer"]);

  const session = await login(passwordEmail, initialPassword);
  assert.equal(session.status, 200, "customer signs in immediately with the admin-set password");

  const mails = (await previewMails()).filter((m) => m.to === passwordEmail);
  assert.equal(mails.length, 0, "no mail written on create");

  const dup = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Dup",
        LastName: "User",
        Email: passwordEmail,
        Password: initialPassword,
      },
    },
    adminToken,
  );
  assert.equal(dup.status, 409, "duplicate email still 409");
});

test("personal edit: blank password keeps current, filled password changes it", async () => {
  const blank = await api(
    "/user/update",
    { method: "POST", body: { ItemId: passwordUserId, Phone: "+10000000002", Password: "" } },
    adminToken,
  );
  assert.equal(blank.status, 200, JSON.stringify(blank.body));
  assert.ok(!("Password" in blank.body.Data), "hash never returned on update");
  const stillOld = await login(passwordEmail, initialPassword);
  assert.equal(stillOld.status, 200, "blank password kept the current one");

  const short = await api(
    "/user/update",
    { method: "POST", body: { ItemId: passwordUserId, Password: "short" } },
    adminToken,
  );
  assert.equal(short.status, 400, "short replacement password rejected");

  const changed = await api(
    "/user/update",
    { method: "POST", body: { ItemId: passwordUserId, Password: changedPassword } },
    adminToken,
  );
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.ok(!JSON.stringify(changed.body).includes("$2"), "no bcrypt hash in response");

  const oldFails = await login(passwordEmail, initialPassword);
  assert.equal(oldFails.status, 401, "old password no longer works");
  const newWorks = await login(passwordEmail, changedPassword);
  assert.equal(newWorks.status, 200, "new admin-set password works");
});

// --- integration: sendEmail / Contact (unchanged, item 4 pending) ---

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
