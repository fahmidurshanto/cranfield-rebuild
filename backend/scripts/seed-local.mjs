// LOCAL ONLY seed: creates fake demo users if the local copy has none.
// Never run against production. Passwords below are fake local-only values.
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";
if (!/127\.0\.0\.1|localhost/.test(uri)) {
  console.error("Refusing to seed a non-local database:", uri);
  process.exit(1);
}
await mongoose.connect(uri, { autoIndex: false });
const users = mongoose.connection.db.collection("users");
if ((await users.countDocuments({})) > 0) {
  console.log("users already exist locally, seed skipped");
} else {
  const now = new Date();
  const mk = async (u) => ({
    _id: randomUUID(),
    ...u,
    Password: await bcrypt.hash(u.Password, 10),
    Active: true,
    RolesAllowedToRead: ["admin"],
    RolesAllowedToUpdate: ["admin"],
    RolesAllowedToWrite: ["admin"],
    FinancialSummaryList: [],
    ServiceAnalysisList: [],
    PrimaryEntityList: [],
    ThirdPartyEntityList: [],
    createdAt: now,
    updatedAt: now,
  });
  await users.insertMany([
    await mk({ FirstName: "Local", LastName: "Admin", DisplayName: "Local Admin", Email: "admin@local.test", Password: "Admin@12345", Phone: "", Roles: ["admin", "appuser"] }),
    await mk({ FirstName: "Demo", LastName: "Customer", DisplayName: "Demo Customer", Email: "customer@local.test", Password: "Customer@12345", Phone: "+10000000000", NameOfCompany: "Demo Company Ltd", Roles: ["annonymous", "customer", "appuser"] }),
  ]);
  console.log("local fake demo users seeded");
}
await mongoose.disconnect();
