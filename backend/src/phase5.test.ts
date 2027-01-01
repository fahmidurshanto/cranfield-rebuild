import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Dynamic Membership finance / Trust & compliance fields (2027-01-01)
// integration tests against the LOCAL copy only (backend on :4100, local
// Mongo copy on :27018), like phase3a. A temp customer is created,
// exercised, and deleted again; counts must return to their start values.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

let adminToken = "";
let adminId = "";
let tempToken = "";
let tempId = "";
let startUsers = 0;
let startLogs = 0;
const testStart = new Date();
const tempEmail = `phase5-${Date.now()}@local.test`;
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
  const r = await api("/auth/token", {
    method: "POST",
    body: { Email, Password, GrantType: "password" },
  });
  assert.equal(r.status, 200, `login ${Email}`);
  return r.body;
}

async function update(token: string, body: any) {
  return api("/user/update", { method: "POST", body: { ItemId: tempId, ...body } }, token);
}

before(async () => {
  await mongoose.connect(MONGO, { autoIndex: false });
  startUsers = await mongoose.connection.collection("users").countDocuments();
  startLogs = await mongoose.connection.collection("userloginlogs").countDocuments();
  const admin = await login("admin@local.test", "Admin@12345");
  adminToken = admin.login_token;
  adminId = admin.user.id;

  const created = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase5",
        LastName: "Temp",
        Email: tempEmail,
        Password: tempPassword,
        Active: true,
      },
    },
    adminToken,
  );
  assert.equal(created.status, 201);
  tempId = created.body.Data.ItemId;
  // No stored list yet: the old fixed fields are the defaults.
  assert.equal(created.body.Data.MembershipFinanceList, undefined);
  assert.equal(created.body.Data.TrustComplianceList, undefined);
  tempToken = (await login(tempEmail, tempPassword)).login_token;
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
  await mongoose.connection.collection("userloginlogs").deleteMany({
    UserId: adminId,
    LoginTime: { $gte: testStart },
  } as any);
  const endUsers = await mongoose.connection.collection("users").countDocuments();
  const endLogs = await mongoose.connection.collection("userloginlogs").countDocuments();
  await mongoose.disconnect();
  assert.equal(endUsers, startUsers, "users count restored after cleanup");
  assert.equal(endLogs, startLogs, "userloginlogs count restored after cleanup");
});

test("admin adds custom fields and legacy fields stay in sync", async () => {
  const r = await update(adminToken, {
    MembershipFinanceList: [
      { FieldName: "Oriental travel", FieldValue: "1000", LegacyKey: "OrientalTravel" },
      { FieldName: "Resort club", FieldValue: "2500" },
    ],
    TrustComplianceList: [
      { FieldName: "Stamp fees", FieldValue: "Completed (2026)", LegacyKey: "StampFees" },
      { FieldName: "KYC review", FieldValue: "To Be Advised" },
    ],
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.Data.MembershipFinanceList.length, 2);
  assert.equal(r.body.Data.MembershipFinanceList[1].FieldName, "Resort club");
  assert.equal(r.body.Data.TrustComplianceList.length, 2);
  // Kept legacy fields carry the row value; removed ones are cleared.
  assert.equal(r.body.Data.OrientalTravel, "1000");
  assert.equal(r.body.Data.VivaLeConciergeClub, "");
  assert.equal(r.body.Data.Nixdax, "");
  assert.equal(r.body.Data.StampFees, "Completed (2026)");
  assert.equal(r.body.Data.CBC, "");
});

test("removing a field removes it and clears its legacy value", async () => {
  let r = await update(adminToken, {
    MembershipFinanceList: [{ FieldName: "Resort club", FieldValue: "2500" }],
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.Data.MembershipFinanceList.length, 1);
  assert.equal(r.body.Data.OrientalTravel, "");

  // Empty list is a real stored set: every trust field removed.
  r = await update(adminToken, { TrustComplianceList: [] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.Data.TrustComplianceList, []);
  assert.equal(r.body.Data.StampFees, "");
});

test("customer cannot edit dynamic field lists", async () => {
  const r = await update(tempToken, {
    MembershipFinanceList: [{ FieldName: "Hacked", FieldValue: "1" }],
  });
  assert.equal(r.status, 403);
});

test("backend validates dynamic field rows", async () => {
  const bad: any[] = [
    { MembershipFinanceList: [{ FieldName: "  ", FieldValue: "1" }] },
    {
      MembershipFinanceList: [
        { FieldName: "Club", FieldValue: "1" },
        { FieldName: "club", FieldValue: "2" },
      ],
    },
    {
      MembershipFinanceList: [
        { FieldName: "Club", FieldValue: "1", LegacyKey: "StampFees" },
      ],
    },
    {
      TrustComplianceList: [
        { FieldName: "One", FieldValue: "x", LegacyKey: "CBC" },
        { FieldName: "Two", FieldValue: "y", LegacyKey: "CBC" },
      ],
    },
    { TrustComplianceList: "not-a-list" },
  ];
  for (const body of bad) {
    const r = await update(adminToken, body);
    assert.equal(r.status, 400, `${JSON.stringify(body)} -> ${JSON.stringify(r.body)}`);
  }
  // Failed saves changed nothing.
  const check = await api(`/user/getById/${tempId}`, {}, adminToken);
  assert.equal(check.status, 200);
  assert.equal(check.body.Data.MembershipFinanceList.length, 1);
  assert.equal(check.body.Data.MembershipFinanceList[0].FieldName, "Resort club");
  assert.deepEqual(check.body.Data.TrustComplianceList, []);
});
