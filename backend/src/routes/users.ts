import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { User } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import { newId } from "../lib/tokens.js";

// Phase 2: user/customer management on the EXISTING `users` collection.
// Hard rules: exact field names, no migration/rename/drop, unknown/embedded
// fields preserved (updates are $set of sent allow-listed fields only),
// password hash is never returned and never overwritten by blank/plaintext.

export const userRouter = Router();
userRouter.use(requireAuth);

const isAdmin = (req: Request) => (req.auth?.Roles || []).includes("admin");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Fields a customer may edit on their own record (core profile only).
const CUSTOMER_EDITABLE = [
  "FirstName", "LastName", "DisplayName", "Email", "Phone",
  "DateOfBirth", "NRIC", "Address", "Nationality", "NameOfCompany",
] as const;

// Additional fields only an admin may set (trust/finance data + account state).
const ADMIN_EDITABLE = [
  ...CUSTOMER_EDITABLE,
  "CBC", "Finance", "OrientalTravel", "VivaLeConciergeClub", "Nixdax",
  "CapitalGainTax", "Cessation", "StampFees", "AntiMoneyLaundering",
  "Abritration", "SecurityDeposit", "OffStoreFees", "ReleaseForm",
  "ConveyanceFee", "AuditingReport", "Active", "Roles",
  "FinancialSummaryList", "ServiceAnalysisList",
  "PrimaryEntityList", "ThirdPartyEntityList",
] as const;

const EMBEDDED_LISTS = [
  "FinancialSummaryList", "ServiceAnalysisList",
  "PrimaryEntityList", "ThirdPartyEntityList",
] as const;

// Never accepted from any client body (privilege/activation internals).
const FORBIDDEN = [
  "_id", "ActivationId", "ActivationIdExpiry",
  "RolesAllowedToRead", "RolesAllowedToWrite",
  "RolesAllowedToUpdate", "RolesAllowedToDelete",
  "IdsAllowedToRead", "IdsAllowedToWrite",
  "IdsAllowedToUpdate", "IdsAllowedToDelete",
  "createdAt", "updatedAt", "__v",
];

function sanitize(user: any) {
  if (!user) return user;
  const { Password, ActivationId, ActivationIdExpiry, ...rest } = user;
  return { ...rest, ItemId: user._id };
}

function listItem(user: any) {
  return {
    ItemId: user._id,
    _id: user._id,
    Email: user.Email ?? null,
    FirstName: user.FirstName ?? null,
    LastName: user.LastName ?? null,
    DisplayName: user.DisplayName ?? null,
    Phone: user.Phone ?? null,
    DateOfBirth: user.DateOfBirth ?? null,
    NRIC: user.NRIC ?? null,
    NameOfCompany: user.NameOfCompany ?? null,
    CBC: user.CBC ?? null,
    Finance: user.Finance ?? null,
    CapitalGainTax: user.CapitalGainTax ?? null,
    Active: user.Active ?? null,
    Roles: user.Roles || [],
  };
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function paging(req: Request) {
  const sizeRaw = Number(req.query.size);
  const size = Number.isFinite(sizeRaw) && sizeRaw > 0 ? Math.min(sizeRaw, 100) : 50;
  const pageRaw = Number(req.query.page);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  return { size, page, skip: size * (page - 1) };
}

async function findUser(id: string) {
  return User.findOne({ _id: id }).lean<any>();
}

// GET /user/get — admin only, customers only (old behaviour), searchable.
userRouter.get("/get", async (req: Request, res: Response) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const { size, skip } = paging(req);
  const keyword = String(req.query.keyword || "").trim();
  const query: any = { Roles: "customer" };
  if (keyword) {
    const rx = { $regex: escapeRegex(keyword), $options: "i" };
    query.$or = [
      { FirstName: rx }, { LastName: rx }, { DisplayName: rx },
      { Email: rx }, { Phone: rx }, { NameOfCompany: rx },
    ];
  }
  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).limit(size).skip(skip).lean<any[]>(),
    User.countDocuments(query),
  ]);
  return res.json({ IsSuccess: true, Data: users.map(listItem), TotalCount: total });
});

// GET /user/getById/:id — admin any, customer only self (old guard was commented out).
userRouter.get("/getById/:id", async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!isAdmin(req) && req.auth!.UserId !== id) {
    return res.status(403).json({ message: "Forbidden" });
  }
  const user = await findUser(id);
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json({ IsSuccess: true, Data: sanitize(user), TotalCount: 1 });
});

// POST /user/getByEmail — admin only.
userRouter.post("/getByEmail", async (req: Request, res: Response) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const email = String(req.body?.Email || "").trim();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ message: "Please enter correct email" });
  const user = await User.findOne({ Email: email }).lean<any>();
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json({ IsSuccess: true, Data: sanitize(user), TotalCount: 1 });
});

// POST /user/createCustomer — admin only. Mirrors old defaults:
// Roles [appuser, annonymous, customer], Active=false unless admin sets it,
// ActivationId + 10-day expiry for the later setPassword flow.
userRouter.post("/createCustomer", async (req: Request, res: Response) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const body = req.body || {};
  const FirstName = String(body.FirstName || "").trim();
  const LastName = String(body.LastName || "").trim();
  const Email = String(body.Email || "").trim();
  if (!FirstName || !LastName) {
    return res.status(400).json({ message: "FirstName and LastName are required" });
  }
  if (!EMAIL_RE.test(Email)) {
    return res.status(400).json({ message: "Please enter correct email" });
  }
  if (await User.countDocuments({ Email })) {
    return res.status(409).json({ message: "Email already exists" });
  }
  const plainPassword = typeof body.Password === "string" ? body.Password : "";
  if (plainPassword && plainPassword.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters" });
  }
  // No password supplied -> hash an unusable random value; the customer sets
  // their real password through the activation flow (later phase), as before.
  const passwordHash = await bcrypt.hash(plainPassword || randomUUID(), 10);

  const doc: any = {
    _id: newId(),
    FirstName,
    LastName,
    DisplayName: String(body.DisplayName || "").trim() || `${FirstName} ${LastName}`,
    Email,
    Password: passwordHash,
    Phone: typeof body.Phone === "string" ? body.Phone : "",
    DateOfBirth: body.DateOfBirth ? new Date(body.DateOfBirth) : null,
    NRIC: typeof body.NRIC === "string" ? body.NRIC : "",
    NameOfCompany: typeof body.NameOfCompany === "string" ? body.NameOfCompany : "",
    CBC: typeof body.CBC === "string" ? body.CBC : "",
    Finance: body.Finance == null || body.Finance === "" ? null : Number(body.Finance),
    CapitalGainTax: body.CapitalGainTax ?? null,
    Address: typeof body.Address === "string" ? body.Address : "",
    Nationality: typeof body.Nationality === "string" ? body.Nationality : "",
    ActivationId: newId(),
    ActivationIdExpiry: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    Active: typeof body.Active === "boolean" ? body.Active : false,
    Roles: ["appuser", "annonymous", "customer"],
    RolesAllowedToRead: ["admin"],
    RolesAllowedToUpdate: ["admin"],
    RolesAllowedToWrite: ["admin"],
    FinancialSummaryList: [],
    ServiceAnalysisList: [],
    PrimaryEntityList: [],
    ThirdPartyEntityList: [],
  };
  if (doc.DateOfBirth && Number.isNaN(doc.DateOfBirth.getTime())) {
    return res.status(400).json({ message: "DateOfBirth is not a valid date" });
  }
  if (doc.Finance != null && Number.isNaN(doc.Finance)) {
    return res.status(400).json({ message: "Finance must be a number" });
  }
  const created: any = await User.create(doc);
  return res.status(201).json({
    IsSuccess: true,
    Data: sanitize(created.toObject()),
  });
});

async function updateUser(req: Request, res: Response) {
  const body = req.body || {};
  const id = String(req.params.id || body.ItemId || body._id || body.id || "");
  if (!id) return res.status(400).json({ message: "ItemId is required" });
  const admin = isAdmin(req);
  if (!admin && req.auth!.UserId !== id) {
    return res.status(403).json({ message: "Forbidden" });
  }
  // Explicit escalation attempt by a non-admin is rejected, not silently kept.
  if (!admin) {
    const escalation = ["Roles", "Active", ...FORBIDDEN].filter((f) => f in body);
    // _id/ItemId identify the record; they are not escalation by themselves.
    const real = escalation.filter((f) => f !== "_id");
    if (real.length) {
      return res.status(403).json({ message: `Forbidden field: ${real[0]}` });
    }
  }
  const existing = await findUser(id);
  if (!existing) return res.status(404).json({ message: "User not found" });

  const allowed: readonly string[] = admin ? ADMIN_EDITABLE : CUSTOMER_EDITABLE;
  const updates: any = {};
  for (const field of allowed) {
    if (!(field in body) || body[field] === undefined) continue;
    let value = body[field];
    if (field === "Email") {
      value = String(value || "").trim();
      if (!EMAIL_RE.test(value)) {
        return res.status(400).json({ message: "Please enter correct email" });
      }
      const clash = await User.countDocuments({ Email: value, _id: { $ne: id } });
      if (clash) return res.status(409).json({ message: "Email already exists" });
    }
    if (field === "DateOfBirth") {
      value = value ? new Date(value) : null;
      if (value && Number.isNaN(value.getTime())) {
        return res.status(400).json({ message: "DateOfBirth is not a valid date" });
      }
    }
    if (field === "Finance") {
      value = value == null || value === "" ? null : Number(value);
      if (value != null && Number.isNaN(value)) {
        return res.status(400).json({ message: "Finance must be a number" });
      }
    }
    if (field === "Active" && typeof value !== "boolean") {
      return res.status(400).json({ message: "Active must be true or false" });
    }
    if (field === "Roles") {
      if (!Array.isArray(value) || value.some((r) => typeof r !== "string")) {
        return res.status(400).json({ message: "Roles must be a list of strings" });
      }
    }
    if ((EMBEDDED_LISTS as readonly string[]).includes(field)) {
      if (!Array.isArray(value)) {
        return res.status(400).json({ message: `${field} must be a list` });
      }
      // Preserve every key inside each subdocument exactly as sent/stored.
      value = value.map((item: any) => ({
        ...(item && typeof item === "object" ? item : {}),
        FieldName: item?.FieldName ?? "",
        FieldAmount: item?.FieldAmount ?? "",
        IsActive: Boolean(item?.IsActive),
      }));
    }
    updates[field] = value;
  }

  // Password changes only on an explicit non-empty Password field.
  if (typeof body.Password === "string" && body.Password.length > 0) {
    if (body.Password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }
    updates.Password = await bcrypt.hash(body.Password, 10);
  }

  if (!Object.keys(updates).length) {
    return res.json({ IsSuccess: true, Data: sanitize(existing) });
  }
  // $set of sent fields only: unknown/embedded data not sent stays untouched.
  const updated: any = await User.findOneAndUpdate(
    { _id: id },
    { $set: updates },
    { returnDocument: "after" },
  ).lean();
  return res.json({ IsSuccess: true, Data: sanitize(updated) });
}

// Old path + REST aliases.
userRouter.post("/update", updateUser);
userRouter.put("/update", updateUser);
userRouter.patch("/update", updateUser);
userRouter.put("/:id", updateUser);
userRouter.patch("/:id", updateUser);

async function deleteUser(req: Request, res: Response) {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const id = String(req.params.id || req.body?.ItemId || req.body?._id || req.body?.id || "");
  if (!id) return res.status(400).json({ message: "ItemId is required" });
  if (id === req.auth!.UserId) {
    return res.status(400).json({ message: "You cannot delete your own account" });
  }
  const existing = await findUser(id);
  if (!existing) return res.status(404).json({ message: "User not found" });
  await User.deleteOne({ _id: id });
  // Documents are not cascade-deleted (old behaviour); admin manages them
  // separately so no file record is silently destroyed with a user.
  return res.json({ IsSuccess: true, Data: { ItemId: id, Deleted: true } });
}

userRouter.post("/delete", deleteUser);
userRouter.delete("/:id", deleteUser);
