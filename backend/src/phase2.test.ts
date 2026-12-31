import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Phase 2 integration tests against the LOCAL copy only (backend on :4100,
// local Mongo copy on :27018). Test records are created and deleted again;
// users/fileinfos counts must return to their starting values.

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";
const MONGO = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

let adminToken = "";
let adminId = "";
let customerToken = "";
let customerId = "";
let tempToken = "";
let tempId = "";
let tempIdForLogs = ""; // tempId is reset after the delete test
let fileId = "";
let startUsers = 0;
let startFiles = 0;
let startLogs = 0;
const testStart = new Date();
const tempEmail = `phase2-${Date.now()}@local.test`;
const tempPassword = "TempPass@12345";

async function api(path: string, opts: any = {}, token = "") {
  const headers: any = { ...(opts.headers || {}) };
  if (token) headers.authorization = `Bearer ${token}`;
  if (opts.body && typeof opts.body === "object" && !(opts.body instanceof FormData)) {
    headers["content-type"] = "application/json";
    opts = { ...opts, body: JSON.stringify(opts.body) };
  }
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  const text = await res.text();
  let body: any = text;
  try { body = JSON.parse(text); } catch { /* download/text */ }
  return { status: res.status, body, text, headers: res.headers };
}

async function login(Email: string, Password: string) {
  const r = await api("/auth/token", { method: "POST", body: { Email, Password, GrantType: "password" } });
  assert.equal(r.status, 200, `login ${Email}`);
  return r.body;
}

before(async () => {
  await mongoose.connect(MONGO, { autoIndex: false });
  startUsers = await mongoose.connection.collection("users").countDocuments();
  startFiles = await mongoose.connection.collection("fileinfos").countDocuments();
  startLogs = await mongoose.connection.collection("userloginlogs").countDocuments();
  const admin = await login("admin@local.test", "Admin@12345");
  adminToken = admin.login_token;
  adminId = admin.user.id;
  const cust = await login("customer@local.test", "Customer@12345");
  customerToken = cust.login_token;
  customerId = cust.user.id;
});

after(async () => {
  // Best-effort cleanup so the local copy returns to its starting counts.
  if (fileId) await api(`/storage/deleteFile/${fileId}`, { method: "DELETE" }, adminToken).catch(() => undefined);
  if (tempId) await api("/user/delete", { method: "POST", body: { ItemId: tempId } }, adminToken).catch(() => undefined);
  // Sign-ins during this file wrote userloginlogs rows; remove exactly
  // those (admin/customer/temp since test start) — Phase 3D QA.
  await mongoose.connection.collection("userloginlogs").deleteMany({
    UserId: { $in: [adminId, customerId, tempIdForLogs].filter(Boolean) },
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

test("unauthenticated users/documents access is 401", async () => {
  for (const [method, path] of [
    ["GET", "/user/get"],
    ["GET", `/user/getById/${customerId}`],
    ["POST", "/user/createCustomer"],
    ["GET", "/storage/getFiles"],
    ["GET", "/storage/getFile/anything"],
    ["DELETE", "/storage/deleteFile/anything"],
  ] as const) {
    const r = await api(path, { method, body: method === "POST" ? {} : undefined });
    assert.equal(r.status, 401, `${method} ${path}`);
  }
});

test("admin creates customer; hash never returned; duplicate email 409", async () => {
  const r = await api("/user/createCustomer", {
    method: "POST",
    body: {
      FirstName: "Phase2", LastName: "Temp", Email: tempEmail,
      Phone: "+10000000001", NameOfCompany: "Temp Co",
      Password: tempPassword, Active: true,
    },
  }, adminToken);
  assert.equal(r.status, 201);
  tempId = r.body.Data.ItemId;
  tempIdForLogs = tempId;
  assert.ok(tempId);
  assert.equal(r.body.Data.Active, true);
  assert.ok(r.body.Data.Roles.includes("customer"));
  assert.ok(!("Password" in r.body.Data));
  assert.ok(!JSON.stringify(r.body).includes("$2"), "no bcrypt hash in response");

  const dup = await api("/user/createCustomer", {
    method: "POST",
    body: { FirstName: "Dup", LastName: "User", Email: tempEmail },
  }, adminToken);
  assert.equal(dup.status, 409);

  const byEmail = await api("/user/getByEmail", { method: "POST", body: { Email: tempEmail } }, adminToken);
  assert.equal(byEmail.status, 200);
  assert.equal(byEmail.body.Data.ItemId, tempId);

  tempToken = (await login(tempEmail, tempPassword)).login_token;
});

test("admin list/search + detail; customer cannot list/create/delete/getByEmail", async () => {
  const list = await api("/user/get?size=50&keyword=phase2", {}, adminToken);
  assert.equal(list.status, 200);
  assert.ok(list.body.Data.some((u: any) => u.ItemId === tempId));
  assert.ok(!JSON.stringify(list.body).includes("$2"));

  for (const [method, path, body] of [
    ["GET", "/user/get", undefined],
    ["POST", "/user/createCustomer", { FirstName: "X", LastName: "Y", Email: "x@local.test" }],
    ["POST", "/user/getByEmail", { Email: tempEmail }],
    ["POST", "/user/delete", { ItemId: tempId }],
  ] as const) {
    const r = await api(path, { method, body }, customerToken);
    assert.equal(r.status, 403, `${method} ${path} as customer`);
  }
});

test("customer reads/updates only self; cross-user and escalation denied", async () => {
  const own = await api(`/user/getById/${customerId}`, {}, customerToken);
  assert.equal(own.status, 200);
  const other = await api(`/user/getById/${tempId}`, {}, customerToken);
  assert.equal(other.status, 403);
  const otherUpdate = await api("/user/update", {
    method: "POST", body: { ItemId: tempId, Phone: "+1999" },
  }, customerToken);
  assert.equal(otherUpdate.status, 403);
  const escalate = await api("/user/update", {
    method: "POST", body: { ItemId: customerId, Roles: ["admin"] },
  }, customerToken);
  assert.equal(escalate.status, 403);
  const escalateActive = await api("/user/update", {
    method: "POST", body: { ItemId: customerId, Active: true },
  }, customerToken);
  assert.equal(escalateActive.status, 403);
});

test("update without/blank password keeps login; unknown + embedded fields survive", async () => {
  // Plant an unknown legacy field + embedded data directly in the local copy.
  await mongoose.connection.collection("users").updateOne(
    { _id: tempId as any },
    {
      $set: {
        LegacyUnknownField: "keep-me",
        FinancialSummaryList: [
          { FieldName: "Deposit", FieldAmount: "1000", IsActive: true, LegacyKey: "keep-too" },
        ],
      },
    },
  );
  const upd = await api("/user/update", {
    method: "POST",
    body: { ItemId: tempId, Phone: "+10000000002", Password: "" },
  }, adminToken);
  assert.equal(upd.status, 200);
  assert.equal(upd.body.Data.Phone, "+10000000002");
  assert.ok(!("Password" in upd.body.Data));

  const raw: any = await mongoose.connection.collection("users").findOne({ _id: tempId as any });
  assert.equal(raw.LegacyUnknownField, "keep-me");
  assert.equal(raw.FinancialSummaryList[0].FieldName, "Deposit");
  assert.equal(raw.FinancialSummaryList[0].LegacyKey, "keep-too");
  assert.ok(String(raw.Password).startsWith("$2"), "stored value is still a bcrypt hash");

  // Login still works with the original password after a password-less update.
  await login(tempEmail, tempPassword);
});

test("upload -> list -> download bytes match -> cross-user denied -> delete", async () => {
  const content = `cranfield phase2 document ${Date.now()}\n`;
  const form = new FormData();
  form.append("customerId", tempId);
  form.append("file", new Blob([content], { type: "text/plain" }), "phase2-note.txt");
  const up = await api("/storage/uploadFile", { method: "POST", body: form }, adminToken);
  assert.equal(up.status, 201);
  fileId = up.body.Data.FileId;
  assert.ok(fileId);
  assert.equal(up.body.Data.FileName, "phase2-note.txt");
  assert.ok(up.body.Data.IdsAllowedToRead.includes(tempId));

  const adminList = await api(`/storage/getFilesByUser/${tempId}`, {}, adminToken);
  assert.equal(adminList.status, 200);
  assert.ok(adminList.body.Data.some((f: any) => f.ItemId === fileId));

  const ownList = await api("/storage/getFiles", {}, tempToken);
  assert.equal(ownList.status, 200);
  assert.ok(ownList.body.Data.some((f: any) => f.ItemId === fileId));

  const otherList = await api(`/storage/getFilesByUser/${tempId}`, {}, customerToken);
  assert.equal(otherList.status, 403);

  const dl = await api(`/storage/getFile/${fileId}`, {}, tempToken);
  assert.equal(dl.status, 200);
  assert.equal(dl.text, content);

  const otherDl = await api(`/storage/getFile/${fileId}`, {}, customerToken);
  assert.equal(otherDl.status, 404);
  const otherDel = await api(`/storage/deleteFile/${fileId}`, { method: "DELETE" }, customerToken);
  assert.equal(otherDel.status, 403, "customer cannot delete another customer's document");

  // Customer uploading for someone else is forbidden.
  const badForm = new FormData();
  badForm.append("customerId", customerId);
  badForm.append("file", new Blob(["x"], { type: "text/plain" }), "bad.txt");
  const badUp = await api("/storage/uploadFile", { method: "POST", body: badForm }, tempToken);
  assert.equal(badUp.status, 403);

  // Disallowed type is rejected.
  const exeForm = new FormData();
  exeForm.append("customerId", tempId);
  exeForm.append("file", new Blob(["MZ"], { type: "application/octet-stream" }), "evil.exe");
  const exeUp = await api("/storage/uploadFile", { method: "POST", body: exeForm }, adminToken);
  assert.equal(exeUp.status, 400);

  // Missing file field is a clean 400, not a crash.
  const emptyForm = new FormData();
  emptyForm.append("customerId", tempId);
  const noFile = await api("/storage/uploadFile", { method: "POST", body: emptyForm }, adminToken);
  assert.equal(noFile.status, 400);

  // A customer uploads their OWN document (restored 2026-12-27), but
  // document delete is admin-only (2026-12-31): even the owner gets
  // 403 and the document stays; only admin can remove it.
  const ownForm = new FormData();
  ownForm.append("file", new Blob(["own doc\n"], { type: "text/plain" }), "own-note.txt");
  const ownUp = await api("/storage/uploadFile", { method: "POST", body: ownForm }, tempToken);
  assert.equal(ownUp.status, 201, "customer uploads own document");
  const ownFileId = ownUp.body.Data.FileId;
  assert.ok(ownUp.body.Data.IdsAllowedToRead.includes(tempId));
  const ownListAfter = await api("/storage/getFiles", {}, tempToken);
  assert.ok(ownListAfter.body.Data.some((f: any) => f.ItemId === ownFileId));
  const ownDl = await api(`/storage/getFile/${ownFileId}`, {}, tempToken);
  assert.equal(ownDl.status, 200);
  assert.equal(ownDl.text, "own doc\n");
  const ownDel = await api(`/storage/deleteFile/${ownFileId}`, { method: "DELETE" }, tempToken);
  assert.equal(ownDel.status, 403, "customer cannot delete even their own document");
  const ownStill = await api(`/storage/getFile/${ownFileId}`, {}, tempToken);
  assert.equal(ownStill.status, 200, "document survives customer delete attempt");
  const adminOwnDel = await api(`/storage/deleteFile/${ownFileId}`, { method: "DELETE" }, adminToken);
  assert.equal(adminOwnDel.status, 200, "admin deletes the document");
  const ownGone = await api(`/storage/getFile/${ownFileId}`, {}, tempToken);
  assert.equal(ownGone.status, 404);

  // Unauthenticated upload/delete stay blocked (old delete guard was
  // commented out; never restore that).
  const anonForm = new FormData();
  anonForm.append("file", new Blob(["x"], { type: "text/plain" }), "anon.txt");
  const anonUp = await api("/storage/uploadFile", { method: "POST", body: anonForm });
  assert.equal(anonUp.status, 401, "unauthenticated upload blocked");
  const anonDel = await api(`/storage/deleteFile/${fileId}`, { method: "DELETE" });
  assert.equal(anonDel.status, 401, "unauthenticated delete blocked");

  const del = await api(`/storage/deleteFile/${fileId}`, { method: "DELETE" }, adminToken);
  assert.equal(del.status, 200);
  assert.equal(del.body.Data.Deleted, true);
  const gone = await api(`/storage/getFile/${fileId}`, {}, adminToken);
  assert.equal(gone.status, 404);
  fileId = "";
});

test("admin deletes temp customer; customer delete already proven forbidden", async () => {
  const del = await api("/user/delete", { method: "POST", body: { ItemId: tempId } }, adminToken);
  assert.equal(del.status, 200);
  const gone = await api(`/user/getById/${tempId}`, {}, adminToken);
  assert.equal(gone.status, 404);
  tempId = "";
});
