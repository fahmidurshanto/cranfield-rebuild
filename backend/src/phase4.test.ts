import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Phase 4 integration tests: admin -> customer portal messages
// (2026-12-30 client feature) against an ISOLATED local backend + test
// database seeded with the fake demo accounts — never the real client
// data. Run with TEST_API_URL / MONGODB_URI pointing at that test stack.
// Every message these tests create is removed afterwards and collection
// counts must return to their starting values.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

const stamp = Date.now();
const marker = `phase4-${stamp}`;
const testStart = new Date();
const startCounts: Record<string, number> = {};

let adminToken = "";
let adminId = "";
let customerToken = "";
let customerId = "";
let messageId = "";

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
  for (const c of ["users", "portalmessages", "userloginlogs", "featureendpointmaps"]) {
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
  await db.collection("portalmessages").deleteMany({ Subject: { $regex: `^${marker}` } } as any);
  await db.collection("userloginlogs").deleteMany({
    UserId: { $in: [adminId, customerId].filter(Boolean) },
    LoginTime: { $gte: testStart },
  } as any);
  const end = await counts();
  assert.deepEqual(end, startCounts, `counts restored: ${JSON.stringify(end)}`);
  await mongoose.disconnect();
});

test("admin creates a message; it is stored with audit fields", async () => {
  const res = await api(
    "/portal-message/create",
    {
      method: "POST",
      body: { UserId: customerId, Subject: `${marker} payment`, Message: "Please pay.\nThank you." },
    },
    adminToken,
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.Data.Subject, `${marker} payment`);
  assert.equal(res.body.Data.Status, "awaiting-popup");
  assert.equal(res.body.Data.CreatedBy, adminId);
  assert.ok(res.body.Data.CreatedAt);
  assert.equal(res.body.Data.PopupDismissedAt, null);
  assert.equal(res.body.Data.DeletedAt, null);
  messageId = res.body.Data._id;
  assert.ok(messageId);
});

test("customer sees it in /mine; validation and role guards hold", async () => {
  const mine = await api("/portal-message/mine", {}, customerToken);
  assert.equal(mine.status, 200);
  assert.ok(mine.body.Data.some((m: any) => m._id === messageId), "message in customer list");

  // Customer cannot create, read history, or delete.
  const create = await api(
    "/portal-message/create",
    { method: "POST", body: { UserId: customerId, Subject: "x", Message: "y" } },
    customerToken,
  );
  assert.equal(create.status, 403);
  const history = await api(`/portal-message/by-user/${customerId}`, {}, customerToken);
  assert.equal(history.status, 403);
  const del = await api(`/portal-message/${messageId}`, { method: "DELETE" }, customerToken);
  assert.equal(del.status, 403);

  // Validation: empty subject/message, over-long subject, unknown user,
  // non-customer target.
  for (const body of [
    { UserId: customerId, Subject: " ", Message: "y" },
    { UserId: customerId, Subject: "x", Message: " " },
    { UserId: customerId, Subject: "x".repeat(201), Message: "y" },
    { UserId: customerId, Subject: "x", Message: "y".repeat(5001) },
  ]) {
    const bad = await api("/portal-message/create", { method: "POST", body }, adminToken);
    assert.equal(bad.status, 400, JSON.stringify(body).slice(0, 60));
  }
  const unknown = await api(
    "/portal-message/create",
    { method: "POST", body: { UserId: "no-such-user", Subject: "x", Message: "y" } },
    adminToken,
  );
  assert.equal(unknown.status, 404);
  const toAdmin = await api(
    "/portal-message/create",
    { method: "POST", body: { UserId: adminId, Subject: "x", Message: "y" } },
    adminToken,
  );
  assert.equal(toAdmin.status, 400);
});

test("dismiss records seen but keeps the message highlighted/active", async () => {
  const dismissed = await api(`/portal-message/${messageId}/dismiss`, { method: "POST" }, customerToken);
  assert.equal(dismissed.status, 200);
  assert.ok(dismissed.body.Data.PopupDismissedAt);
  assert.equal(dismissed.body.Data.Status, "seen");

  const mine = await api("/portal-message/mine", {}, customerToken);
  const still = mine.body.Data.find((m: any) => m._id === messageId);
  assert.ok(still, "dismissed message still active for highlight");
  assert.ok(still.PopupDismissedAt);

  // Admin cannot dismiss on the customer's behalf (not the owner).
  const byAdmin = await api(`/portal-message/${messageId}/dismiss`, { method: "POST" }, adminToken);
  assert.equal(byAdmin.status, 404);
  // Unknown id is a plain 404.
  const unknown = await api(`/portal-message/nope/dismiss`, { method: "POST" }, customerToken);
  assert.equal(unknown.status, 404);
});

test("anonymous website token and no token are denied", async () => {
  const anon = await api("/auth/token", {
    method: "POST",
    body: { GrantType: "authenticate_site" },
  });
  assert.equal(anon.status, 200);
  const denied = await api("/portal-message/mine", {}, anon.body.login_token);
  assert.equal(denied.status, 403);
  const noToken = await api("/portal-message/mine");
  assert.equal(noToken.status, 401);
});

test("admin history shows the record; delete soft-deletes and hides from customer", async () => {
  const history = await api(`/portal-message/by-user/${customerId}`, {}, adminToken);
  assert.equal(history.status, 200);
  const row = history.body.Data.find((m: any) => m._id === messageId);
  assert.ok(row, "record visible in admin history");
  assert.equal(row.Status, "seen");
  assert.ok(row.PopupDismissedAt);

  const deleted = await api(`/portal-message/${messageId}`, { method: "DELETE" }, adminToken);
  assert.equal(deleted.status, 200);
  assert.ok(deleted.body.Data.DeletedAt);
  assert.equal(deleted.body.Data.DeletedBy, adminId);
  assert.equal(deleted.body.Data.Status, "deleted");

  const mine = await api("/portal-message/mine", {}, customerToken);
  assert.ok(!mine.body.Data.some((m: any) => m._id === messageId), "gone from customer portal");

  // Record remains in admin history after deletion (audit), and a second
  // delete is a no-op that keeps the original deletion stamp.
  const afterHistory = await api(`/portal-message/by-user/${customerId}`, {}, adminToken);
  const kept = afterHistory.body.Data.find((m: any) => m._id === messageId);
  assert.ok(kept, "deleted record kept in admin history");
  assert.equal(kept.Status, "deleted");
  const again = await api(`/portal-message/${messageId}`, { method: "DELETE" }, adminToken);
  assert.equal(again.status, 200);
  assert.equal(again.body.Data.DeletedAt, deleted.body.Data.DeletedAt);

  // Dismiss after delete: no longer active for the customer.
  const dismissDeleted = await api(
    `/portal-message/${messageId}/dismiss`,
    { method: "POST" },
    customerToken,
  );
  assert.equal(dismissDeleted.status, 404);
});
