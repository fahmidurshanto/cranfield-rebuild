import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Secure password change (2027-01-01) integration tests against the
// LOCAL copy only (backend on :4100, local Mongo copy on :27018), like
// phase5. A temp customer is created, exercised, and deleted again.
// Plain passwords are never stored or returned: only the bcrypt hash
// and PasswordChangedAt exist server-side.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

let adminToken = "";
let adminId = "";
let tempToken = "";
let tempId = "";
let startUsers = 0;
const testStart = new Date();
const tempEmail = `phase6-${Date.now()}@local.test`;
const firstPassword = "TempPass@12345";
const secondPassword = "ChangedPass@6789";
const resetPassword = "AdminReset@2468";

async function api(path: string, opts: any = {}, token = "") {
  const headers: any = { ...(opts.headers || {}) };
  if (token) headers.authorization = `Bearer ${token}`;
  if (opts.body && typeof opts.body === "object") {
    headers["content-type"] = "application/json";
    opts = { ...opts, body: JSON.stringify(opts.body) };
  }
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  const body: any = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function login(Email: string, Password: string) {
  return api("/auth/token", {
    method: "POST",
    body: { Email, Password, GrantType: "password" },
  });
}

before(async () => {
  await mongoose.connect(MONGO, { autoIndex: false });
  startUsers = await mongoose.connection.collection("users").countDocuments();
  const admin = await login("admin@local.test", "Admin@12345");
  assert.equal(admin.status, 200);
  adminToken = admin.body.login_token;
  adminId = admin.body.user.id;

  const created = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase6",
        LastName: "Temp",
        Email: tempEmail,
        Password: firstPassword,
        Active: true,
      },
    },
    adminToken,
  );
  assert.equal(created.status, 201);
  tempId = created.body.Data.ItemId;
  assert.equal(created.body.Data.Password, undefined);
  assert.ok(created.body.Data.PasswordChangedAt, "create records PasswordChangedAt");
  const temp = await login(tempEmail, firstPassword);
  assert.equal(temp.status, 200);
  tempToken = temp.body.login_token;
});

after(async () => {
  if (tempId) {
    await api("/user/delete", { method: "POST", body: { ItemId: tempId } }, adminToken).catch(
      () => undefined,
    );
    await mongoose.connection
      .collection("userloginlogs")
      .deleteMany({ UserId: tempId })
      .catch(() => undefined);
  }
  await mongoose.connection
    .collection("userloginlogs")
    .deleteMany({ UserId: adminId, LoginTime: { $gte: testStart } })
    .catch(() => undefined);
  assert.equal(
    await mongoose.connection.collection("users").countDocuments(),
    startUsers,
    "user count back to start",
  );
  await mongoose.disconnect();
});

test("wrong current password is rejected and nothing changes", async () => {
  const r = await api(
    "/user/change-password",
    {
      method: "POST",
      body: {
        CurrentPassword: "not-the-password",
        NewPassword: secondPassword,
        ConfirmPassword: secondPassword,
      },
    },
    tempToken,
  );
  assert.equal(r.status, 400);
  assert.equal((await login(tempEmail, firstPassword)).status, 200);
});

test("customer cannot set Password through the generic update", async () => {
  const r = await api(
    "/user/update",
    { method: "POST", body: { ItemId: tempId, Password: secondPassword } },
    tempToken,
  );
  assert.equal(r.status, 403);
  assert.equal((await login(tempEmail, firstPassword)).status, 200);
});

test("customer changes own password; old fails, new works, no plain text anywhere", async () => {
  const r = await api(
    "/user/change-password",
    {
      method: "POST",
      body: {
        CurrentPassword: firstPassword,
        NewPassword: secondPassword,
        ConfirmPassword: secondPassword,
      },
    },
    tempToken,
  );
  assert.equal(r.status, 200);
  assert.equal(r.body.Data.Password, undefined);
  assert.ok(r.body.Data.PasswordChangedAt);
  assert.equal((await login(tempEmail, firstPassword)).status, 401);
  const relogin = await login(tempEmail, secondPassword);
  assert.equal(relogin.status, 200);
  tempToken = relogin.body.login_token;

  const stored: any = await mongoose.connection
    .collection("users")
    .findOne({ _id: tempId as any });
  assert.ok(String(stored.Password).startsWith("$2"), "stored value is a bcrypt hash");
  assert.notEqual(stored.Password, secondPassword);
  assert.ok(stored.PasswordChangedAt instanceof Date);
});

test("admin sees when it changed (never the password) and can reset it", async () => {
  const view = await api(`/user/getById/${tempId}`, {}, adminToken);
  assert.equal(view.status, 200);
  assert.equal(view.body.Data.Password, undefined);
  assert.ok(view.body.Data.PasswordChangedAt);

  const reset = await api(
    "/user/update",
    { method: "POST", body: { ItemId: tempId, Password: resetPassword } },
    adminToken,
  );
  assert.equal(reset.status, 200);
  assert.equal(reset.body.Data.Password, undefined);
  assert.ok(reset.body.Data.PasswordChangedAt >= view.body.Data.PasswordChangedAt);
  assert.equal((await login(tempEmail, secondPassword)).status, 401);
  assert.equal((await login(tempEmail, resetPassword)).status, 200);
});

test("admin token cannot use the customer change-password route", async () => {
  const r = await api(
    "/user/change-password",
    {
      method: "POST",
      body: {
        CurrentPassword: resetPassword,
        NewPassword: secondPassword,
        ConfirmPassword: secondPassword,
      },
    },
    adminToken,
  );
  assert.equal(r.status, 403);
});
