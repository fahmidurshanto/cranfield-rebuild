import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Admin-assigned User ID (2027-01-01, Saad vai: needed at user creation
// time) integration tests against the LOCAL copy only (backend on
// :4100, local Mongo copy on :27018), like phase5/phase6. Stored
// additively as CustomerUserId; login stays email + password.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

let adminToken = "";
let adminId = "";
let tempToken = "";
let tempId = "";
let secondId = "";
let startUsers = 0;
const testStart = new Date();
const stamp = Date.now();
const tempEmail = `phase7-${stamp}@local.test`;
const secondEmail = `phase7b-${stamp}@local.test`;
const userId = `CCTL-${stamp}`;
const tempPassword = "TempPass@12345";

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
        FirstName: "Phase7",
        LastName: "Temp",
        CustomerUserId: `  ${userId}  `,
        Email: tempEmail,
        Password: tempPassword,
        Active: true,
      },
    },
    adminToken,
  );
  assert.equal(created.status, 201);
  tempId = created.body.Data.ItemId;
  assert.equal(created.body.Data.CustomerUserId, userId, "trimmed and stored");
  const temp = await login(tempEmail, tempPassword);
  assert.equal(temp.status, 200, "login still email + password");
  tempToken = temp.body.login_token;
});

after(async () => {
  for (const id of [tempId, secondId].filter(Boolean)) {
    await api("/user/delete", { method: "POST", body: { ItemId: id } }, adminToken).catch(
      () => undefined,
    );
    await mongoose.connection
      .collection("userloginlogs")
      .deleteMany({ UserId: id })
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

test("duplicate User ID at creation is a 409, case-insensitively", async () => {
  const r = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase7",
        LastName: "Dupe",
        CustomerUserId: userId.toLowerCase(),
        Email: secondEmail,
        Password: tempPassword,
        Active: true,
      },
    },
    adminToken,
  );
  assert.equal(r.status, 409);
  assert.match(r.body.message, /User ID already exists/);
});

test("User ID with spaces or too long is a 400", async () => {
  for (const bad of ["HAS SPACE", "x".repeat(65)]) {
    const r = await api(
      "/user/createCustomer",
      {
        method: "POST",
        body: {
          FirstName: "Phase7",
          LastName: "Bad",
          CustomerUserId: bad,
          Email: secondEmail,
          Password: tempPassword,
          Active: true,
        },
      },
      adminToken,
    );
    assert.equal(r.status, 400);
  }
});

test("User ID is searchable and shown in the customers list", async () => {
  const r = await api(
    `/user/get?keyword=${encodeURIComponent(userId.toLowerCase())}`,
    {},
    adminToken,
  );
  assert.equal(r.status, 200);
  const row = (r.body.Data || []).find((u: any) => u.ItemId === tempId);
  assert.ok(row, "found by User ID search");
  assert.equal(row.CustomerUserId, userId);
});

test("customer sees own User ID but cannot change it", async () => {
  const view = await api(`/user/getById/${tempId}`, {}, tempToken);
  assert.equal(view.status, 200);
  assert.equal(view.body.Data.CustomerUserId, userId);

  const r = await api(
    "/user/update",
    { method: "POST", body: { ItemId: tempId, CustomerUserId: "HACKED-1" } },
    tempToken,
  );
  assert.equal(r.status, 403);
  const after403 = await api(`/user/getById/${tempId}`, {}, adminToken);
  assert.equal(after403.body.Data.CustomerUserId, userId);
});

test("admin can edit the User ID; clash with another customer is a 409", async () => {
  const second = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase7",
        LastName: "Second",
        Email: secondEmail,
        Password: tempPassword,
        Active: true,
      },
    },
    adminToken,
  );
  assert.equal(second.status, 201, "User ID stays optional at creation");
  secondId = second.body.Data.ItemId;
  assert.equal(second.body.Data.CustomerUserId, "");

  const clash = await api(
    "/user/update",
    { method: "POST", body: { ItemId: secondId, CustomerUserId: userId } },
    adminToken,
  );
  assert.equal(clash.status, 409);

  const renamed = `${userId}-R`;
  const ok = await api(
    "/user/update",
    { method: "POST", body: { ItemId: tempId, CustomerUserId: renamed } },
    adminToken,
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.body.Data.CustomerUserId, renamed);

  // Keeping the same value on a later save is not a clash with itself.
  const again = await api(
    "/user/update",
    { method: "POST", body: { ItemId: tempId, CustomerUserId: renamed } },
    adminToken,
  );
  assert.equal(again.status, 200);
});
