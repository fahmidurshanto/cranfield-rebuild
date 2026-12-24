import { test } from "node:test";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import { User, FileInfo, Contact, UserLoginLog, FeatureEndpointMap } from "./models/index.js";

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:4100";

test("model collection names match existing database exactly", () => {
  assert.equal(User.collection.name, "users");
  assert.equal(FileInfo.collection.name, "fileinfos");
  assert.equal(Contact.collection.name, "contacts");
  assert.equal(UserLoginLog.collection.name, "userloginlogs");
  assert.equal(FeatureEndpointMap.collection.name, "featureendpointmaps");
});

test("health endpoint", async () => {
  const res = await fetch(`${BASE}/health`);
  assert.equal(res.status, 200);
});

test("login with local fake demo user (existing bcrypt hash)", async () => {
  const testStart = new Date();
  const res = await fetch(`${BASE}/auth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ Email: "admin@local.test", Password: "Admin@12345", GrantType: "password" }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(body.login_token);
  assert.ok(body.refresh_token);
  assert.deepEqual(body.user.Roles, ["admin", "appuser"]);

  const me = await fetch(`${BASE}/auth/me`, {
    headers: { authorization: `Bearer ${body.login_token}` },
  });
  assert.equal(me.status, 200);

  // Login writes a userloginlogs row; remove the one this test created so
  // the local copy returns to its starting counts.
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local",
    { autoIndex: false },
  );
  await mongoose.connection.collection("userloginlogs").deleteMany({
    UserId: body.user.id,
    LoginTime: { $gte: testStart },
  } as any);
  await mongoose.disconnect();
});

test("wrong password and unknown email get the same generic error", async () => {
  for (const Email of ["admin@local.test", "nobody@local.test"]) {
    const res = await fetch(`${BASE}/auth/token`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ Email, Password: "WrongPass123", GrantType: "password" }),
    });
    assert.equal(res.status, 401);
    const body: any = await res.json();
    assert.equal(body.message, "Incorrect email or password");
  }
});

test("protected route rejects missing token", async () => {
  const res = await fetch(`${BASE}/auth/me`);
  assert.equal(res.status, 401);
});
