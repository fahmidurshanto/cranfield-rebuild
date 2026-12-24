import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Phase 3A integration tests: embedded Property list editing against the
// LOCAL copy only (backend on :4100, local Mongo copy on :27018). A temp
// customer is created, exercised, and deleted again; users/fileinfos counts
// must return to their starting values. Temp login-log rows are removed too.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

const LISTS = [
  "FinancialSummaryList",
  "ServiceAnalysisList",
  "PrimaryEntityList",
  "ThirdPartyEntityList",
] as const;

// One representative final row per list, in the exact old row shape:
// finance/service use FieldName+FieldAmount, entities FieldName+IsActive.
const FINAL_ROW: Record<string, any> = {
  FinancialSummaryList: { FieldName: "Deposit", FieldAmount: "1,250.50" },
  ServiceAnalysisList: { FieldName: "Annual review", FieldAmount: "Completed" },
  PrimaryEntityList: { FieldName: "Cranfield Trust Co", IsActive: true },
  ThirdPartyEntityList: { FieldName: "Marketing Agent Ltd", IsActive: false },
};
const SECOND_ROW: Record<string, any> = {
  FinancialSummaryList: { FieldName: "Fees", FieldAmount: "200" },
  ServiceAnalysisList: { FieldName: "Audit", FieldAmount: "Pending" },
  PrimaryEntityList: { FieldName: "Second Entity", IsActive: false },
  ThirdPartyEntityList: { FieldName: "Second Agent", IsActive: true },
};

let adminToken = "";
let adminId = "";
let demoCustomerToken = "";
let demoCustomerId = "";
let tempToken = "";
let tempId = "";
let startUsers = 0;
let startFiles = 0;
let startLogs = 0;
const testStart = new Date();
const tempEmail = `phase3a-${Date.now()}@local.test`;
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

async function setList(token: string, userId: string, field: string, rows: any) {
  return api("/user/update", { method: "POST", body: { ItemId: userId, [field]: rows } }, token);
}

async function rawUser() {
  return mongoose.connection
    .collection("users")
    .findOne({ _id: tempId as any }) as Promise<any>;
}

before(async () => {
  await mongoose.connect(MONGO, { autoIndex: false });
  startUsers = await mongoose.connection.collection("users").countDocuments();
  startFiles = await mongoose.connection.collection("fileinfos").countDocuments();
  startLogs = await mongoose.connection.collection("userloginlogs").countDocuments();
  const admin = await login("admin@local.test", "Admin@12345");
  adminToken = admin.login_token;
  adminId = admin.user.id;
  const demo = await login("customer@local.test", "Customer@12345");
  demoCustomerToken = demo.login_token;
  demoCustomerId = demo.user.id;

  const created = await api(
    "/user/createCustomer",
    {
      method: "POST",
      body: {
        FirstName: "Phase3A",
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
  for (const field of LISTS) assert.deepEqual(created.body.Data[field], [], `${field} starts empty`);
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
  // Admin/demo sign-ins in before() also wrote login-log rows; remove
  // exactly those since test start (Phase 3D QA: full-suite counts).
  await mongoose.connection.collection("userloginlogs").deleteMany({
    UserId: { $in: [adminId, demoCustomerId].filter(Boolean) },
    LoginTime: { $gte: testStart },
  } as any);
  const endUsers = await mongoose.connection.collection("users").countDocuments();
  const endFiles = await mongoose.connection.collection("fileinfos").countDocuments();
  const endLogs = await mongoose.connection.collection("userloginlogs").countDocuments();
  await mongoose.disconnect();
  assert.equal(endUsers, startUsers, "users count restored after cleanup");
  assert.equal(endFiles, startFiles, "fileinfos count restored after cleanup");
  assert.equal(endLogs, startLogs, "userloginlogs count restored after cleanup");
});

test("admin add/edit/delete/empty works for every embedded list", async () => {
  for (const field of LISTS) {
    // Add two rows.
    let r = await setList(adminToken, tempId, field, [FINAL_ROW[field], SECOND_ROW[field]]);
    assert.equal(r.status, 200, `${field} add: ${JSON.stringify(r.body)}`);
    assert.equal(r.body.Data[field].length, 2, `${field} has 2 rows after add`);
    const [first, second] = r.body.Data[field];
    assert.ok(first._id, `${field} row keeps a subdocument _id`);
    assert.equal(first.FieldName, FINAL_ROW[field].FieldName);

    // Edit the first row in place (same _id), delete the second by omission.
    const edited = { ...first, FieldName: `${first.FieldName} (edited)` };
    if ("FieldAmount" in FINAL_ROW[field]) edited.FieldAmount = FINAL_ROW[field].FieldAmount;
    if ("IsActive" in FINAL_ROW[field]) edited.IsActive = FINAL_ROW[field].IsActive;
    r = await setList(adminToken, tempId, field, [edited]);
    assert.equal(r.status, 200, `${field} edit+delete`);
    assert.equal(r.body.Data[field].length, 1, `${field} second row deleted`);
    assert.equal(String(r.body.Data[field][0]._id), String(first._id), `${field} _id stable on edit`);
    assert.equal(r.body.Data[field][0].FieldName, edited.FieldName);
    assert.notEqual(second.FieldName, r.body.Data[field][0].FieldName);

    // Empty list is stored as a real empty array, not an error or a blank row.
    r = await setList(adminToken, tempId, field, []);
    assert.equal(r.status, 200, `${field} empty`);
    assert.deepEqual(r.body.Data[field], [], `${field} empty array stored`);
    const raw = await rawUser();
    assert.deepEqual(raw[field], [], `${field} empty in raw document`);

    // Leave one final row per list for the preservation tests below.
    r = await setList(adminToken, tempId, field, [FINAL_ROW[field]]);
    assert.equal(r.status, 200, `${field} final row`);
    assert.equal(r.body.Data[field].length, 1);
    if ("FieldAmount" in FINAL_ROW[field]) {
      assert.equal(typeof r.body.Data[field][0].FieldAmount, "string", `${field} amount stored as string`);
      assert.equal(r.body.Data[field][0].FieldAmount, FINAL_ROW[field].FieldAmount);
    }
    if ("IsActive" in FINAL_ROW[field]) {
      assert.equal(r.body.Data[field][0].IsActive, FINAL_ROW[field].IsActive);
    }
  }
});

test("unknown fields inside a row survive an edit that omits them", async () => {
  // Plant legacy unknown keys + the non-edited known key on the finance row.
  const before = await rawUser();
  const rowId = before.FinancialSummaryList[0]._id;
  await mongoose.connection.collection("users").updateOne(
    { _id: tempId as any },
    {
      $set: {
        "FinancialSummaryList.0.LegacyKey": "keep-me",
        "FinancialSummaryList.0.LegacyNested": { note: "keep-too" },
        "FinancialSummaryList.0.IsActive": true,
        LegacyTopLevel: "keep-top",
      },
    },
  );
  // Admin edits name/amount sending only _id + edited fields (no legacy keys).
  const r = await setList(adminToken, tempId, "FinancialSummaryList", [
    { _id: String(rowId), FieldName: "Deposit", FieldAmount: "2000" },
  ]);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const row = r.body.Data.FinancialSummaryList[0];
  assert.equal(row.FieldAmount, "2000");
  assert.equal(row.LegacyKey, "keep-me", "unknown row key preserved");
  assert.deepEqual(row.LegacyNested, { note: "keep-too" }, "unknown nested key preserved");
  assert.equal(row.IsActive, true, "non-edited known key preserved, not reset");
  assert.equal(r.body.Data.LegacyTopLevel, "keep-top", "unknown top-level field preserved");

  const raw = await rawUser();
  assert.equal(raw.FinancialSummaryList[0].LegacyKey, "keep-me");
});

test("numeric finance amount is accepted and stored as a string", async () => {
  const raw = await rawUser();
  const rowId = String(raw.FinancialSummaryList[0]._id);
  const r = await setList(adminToken, tempId, "FinancialSummaryList", [
    { _id: rowId, FieldName: "Deposit", FieldAmount: 2500 },
  ]);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.Data.FinancialSummaryList[0].FieldAmount, "2500");
  assert.equal(r.body.Data.FinancialSummaryList[0].LegacyKey, "keep-me");
});

test("customer cannot edit own or others' embedded lists", async () => {
  for (const field of LISTS) {
    const own = await setList(tempToken, tempId, field, [{ FieldName: "Hacked", FieldAmount: "1", IsActive: true }]);
    assert.equal(own.status, 403, `customer editing own ${field} denied`);
    const other = await setList(demoCustomerToken, tempId, field, []);
    assert.equal(other.status, 403, `customer editing another user's ${field} denied`);
    const demoOwn = await setList(demoCustomerToken, demoCustomerId, field, []);
    assert.equal(demoOwn.status, 403, `demo customer editing own ${field} denied`);
  }
  const unauth = await setList("", tempId, "FinancialSummaryList", []);
  assert.equal(unauth.status, 401, "unauthenticated list edit denied");

  // Nothing changed.
  const raw = await rawUser();
  assert.equal(raw.FinancialSummaryList[0].FieldName, "Deposit");
  assert.equal(raw.PrimaryEntityList[0].FieldName, FINAL_ROW.PrimaryEntityList.FieldName);
});

test("core-profile update does not wipe embedded lists", async () => {
  const snapshot = (u: any) =>
    Object.fromEntries(
      LISTS.map((f) => [
        f,
        (u[f] || []).map((row: any) => ({
          FieldName: row.FieldName,
          FieldAmount: row.FieldAmount,
          IsActive: row.IsActive,
          LegacyKey: row.LegacyKey,
        })),
      ]),
    );
  const beforeLists = snapshot(await rawUser());

  // Admin core-only update (what the profile form sends).
  let r = await api(
    "/user/update",
    { method: "POST", body: { ItemId: tempId, Phone: "+10000000003", CBC: "CBC-1" } },
    adminToken,
  );
  assert.equal(r.status, 200);
  assert.deepEqual(snapshot(r.body.Data), beforeLists, "lists intact after admin core update");

  // Customer core-only update on their own record.
  r = await api(
    "/user/update",
    { method: "POST", body: { ItemId: tempId, Phone: "+10000000004" } },
    tempToken,
  );
  assert.equal(r.status, 200);
  assert.deepEqual(snapshot(await rawUser()), beforeLists, "lists intact after customer core update");
});

test("backend validates embedded list types and rejects bad rows", async () => {
  const bad: Array<[string, any, string]> = [
    ["FinancialSummaryList", { FieldName: "x" }, "list must be an array"],
    ["FinancialSummaryList", ["not-an-object"], "row must be an object"],
    ["FinancialSummaryList", [null], "null row rejected"],
    ["FinancialSummaryList", [{ FieldName: 123, FieldAmount: "1" }], "FieldName must be text"],
    ["FinancialSummaryList", [{ FieldName: "x", FieldAmount: { v: 1 } }], "FieldAmount must be text"],
    ["FinancialSummaryList", [{ FieldName: "x", FieldAmount: "abc" }], "finance amount must be numeric"],
    ["PrimaryEntityList", [{ FieldName: "x", IsActive: "yes" }], "IsActive must be boolean"],
    ["ServiceAnalysisList", [{ FieldName: "x", $where: "1" }], "operator key rejected"],
    [
      "PrimaryEntityList",
      [
        { _id: "507f1f77bcf86cd799439011", FieldName: "a", IsActive: true },
        { _id: "507f1f77bcf86cd799439011", FieldName: "b", IsActive: false },
      ],
      "duplicate row id rejected",
    ],
  ];
  for (const [field, rows, why] of bad) {
    const r = await setList(adminToken, tempId, field, rows);
    assert.equal(r.status, 400, `${why}: got ${r.status} ${JSON.stringify(r.body)}`);
    assert.ok(r.body.message, `${why}: error message present`);
  }
  // Rejected writes changed nothing.
  const raw = await rawUser();
  assert.equal(raw.FinancialSummaryList.length, 1);
  assert.equal(raw.FinancialSummaryList[0].FieldName, "Deposit");
  assert.equal(raw.PrimaryEntityList.length, 1);
  assert.equal(raw.ServiceAnalysisList.length, 1);
});
