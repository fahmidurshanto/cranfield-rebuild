import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/index.js";
import { requireUserAuth } from "../middleware/auth.js";
import { featureMap } from "../lib/featureMap.js";
import { newId } from "../lib/tokens.js";
import { pageMeta, parsePaging } from "../lib/pagination.js";
import { rateLimit } from "../lib/rateLimit.js";

// Phase 2 + 3A: user/customer management on the EXISTING `users` collection.
// Hard rules: exact field names, no migration/rename/drop, unknown/embedded
// fields preserved (updates are $set of sent allow-listed fields only),
// password hash is never returned and never overwritten by blank/plaintext.

export const userRouter = Router();
// Real accounts only: the anonymous website token is denied here (403).
// Each route then passes the FeatureEndpointMap layer (lib/featureMap.ts)
// before its own admin/ownership guard runs.
userRouter.use(requireUserAuth);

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
  // Admin-assigned User ID (2027-01-01): admin-only, never customer-editable.
  "CustomerUserId",
  "CBC", "Finance", "OrientalTravel", "VivaLeConciergeClub", "Nixdax",
  "CapitalGainTax", "Cessation", "StampFees", "AntiMoneyLaundering",
  "Abritration", "SecurityDeposit", "OffStoreFees", "ReleaseForm",
  "ConveyanceFee", "AuditingReport", "Active", "Roles",
  "FinancialSummaryList", "ServiceAnalysisList",
  "PrimaryEntityList", "ThirdPartyEntityList",
  "MembershipFinanceList", "TrustComplianceList",
] as const;

const EMBEDDED_LISTS = [
  "FinancialSummaryList", "ServiceAnalysisList",
  "PrimaryEntityList", "ThirdPartyEntityList",
] as const;

// Dynamic Membership finance / Trust & compliance fields (2027-01-01):
// per-customer admin-chosen field sets, stored additively. Each list maps
// to the old fixed fields it replaces; a row carrying one of those keys as
// LegacyKey keeps that legacy field in sync, and a legacy key with no row
// left is cleared (the admin removed that field for this customer).
// Finance (the total) is not a row: it stays the fixed Finance field.
const DYNAMIC_FIELD_LISTS = {
  MembershipFinanceList: ["OrientalTravel", "VivaLeConciergeClub", "Nixdax"],
  TrustComplianceList: [
    "StampFees", "CapitalGainTax", "AntiMoneyLaundering", "Abritration",
    "OffStoreFees", "Cessation", "SecurityDeposit", "ReleaseForm",
    "ConveyanceFee", "AuditingReport", "CBC",
  ],
} as const;

type DynamicFieldListName = keyof typeof DYNAMIC_FIELD_LISTS;

// Never accepted from any client body (privilege/legacy internals).
const FORBIDDEN = [
  "_id", "ActivationId", "ActivationIdExpiry", "PasswordChangedAt",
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
    CustomerUserId: user.CustomerUserId ?? null,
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

// Admin-assigned User ID (2027-01-01, Saad vai: needed at user creation
// time). Optional so the existing create flow does not break; when set
// it must be unique across customers, compared case-insensitively after
// trimming. Stored additively as CustomerUserId — the token claim
// UserId stays the record _id, and login stays email + password.
const CUSTOMER_USER_ID_MAX = 64;

function parseCustomerUserId(
  value: unknown,
): { value: string } | { error: string } {
  if (value == null) return { value: "" };
  if (typeof value !== "string") return { error: "User ID must be text" };
  const trimmed = value.trim();
  if (trimmed.length > CUSTOMER_USER_ID_MAX) {
    return { error: `User ID must be at most ${CUSTOMER_USER_ID_MAX} characters` };
  }
  if (/\s/.test(trimmed)) return { error: "User ID cannot contain spaces" };
  return { value: trimmed };
}

async function customerUserIdTaken(value: string, excludeId?: string) {
  if (!value) return false;
  const query: any = {
    CustomerUserId: { $regex: `^${escapeRegex(value)}$`, $options: "i" },
  };
  if (excludeId) query._id = { $ne: excludeId };
  return (await User.countDocuments(query)) > 0;
}

// Phase 3D pagination (lib/pagination.ts): ?page=&limit= (size= still
// accepted), default limit 20, clamped 1..100. The response keeps the old
// { IsSuccess, Data, TotalCount } fields and adds Page/PageSize/TotalPages;
// TotalCount is the exact filtered count, so dashboard totals stay exact
// beyond one page. Sort gets an _id tie-break so pages never overlap or
// skip rows that share a createdAt timestamp.

async function findUser(id: string) {
  return User.findOne({ _id: id }).lean<any>();
}

// GET /user/get — admin only, customers only (old behaviour), searchable.
userRouter.get("/get", featureMap("user/get"), async (req: Request, res: Response) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const paging = parsePaging(req.query as Record<string, unknown>);
  const keyword = String(req.query.keyword || "").trim();
  const query: any = { Roles: "customer" };
  if (keyword) {
    const rx = { $regex: escapeRegex(keyword), $options: "i" };
    query.$or = [
      { FirstName: rx }, { LastName: rx }, { DisplayName: rx },
      { Email: rx }, { Phone: rx }, { NameOfCompany: rx },
      { CustomerUserId: rx },
    ];
  }
  const [users, total, activeCount] = await Promise.all([
    User.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(paging.limit)
      .skip(paging.skip)
      .lean<any[]>(),
    User.countDocuments(query),
    // Exact active count for the dashboard, independent of page size.
    User.countDocuments({ ...query, Active: true }),
  ]);
  return res.json({
    IsSuccess: true,
    Data: users.map(listItem),
    ...pageMeta(total, paging),
    ActiveCount: activeCount,
  });
});

// GET /user/getById/:id — admin any, customer only self (old guard was commented out).
userRouter.get("/getById/:id", featureMap("user/getbyid"), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!isAdmin(req) && req.auth!.UserId !== id) {
    return res.status(403).json({ message: "Forbidden" });
  }
  const user = await findUser(id);
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json({ IsSuccess: true, Data: sanitize(user), TotalCount: 1 });
});

// POST /user/getByEmail — admin only.
userRouter.post("/getByEmail", featureMap("user/getbyemail"), async (req: Request, res: Response) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const email = String(req.body?.Email || "").trim();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ message: "Please enter correct email" });
  const user = await User.findOne({ Email: email }).lean<any>();
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json({ IsSuccess: true, Data: sanitize(user), TotalCount: 1 });
});

// POST /user/createCustomer — admin only. Mirrors the live business
// logic (business-logic revert item 3, 2026-12-26): the administrator
// sets the customer's password directly in the Add User form, exactly as
// on the live portal. There is no activation email / set-password link.
// The password is required (min 8, the existing policy), bcrypt-hashed
// server-side, and the customer can sign in immediately (Active defaults
// to true unless the admin explicitly sends Active: false).
// Roles [appuser, annonymous, customer] as before.
userRouter.post("/createCustomer", featureMap("user/createcustomer"), async (req: Request, res: Response) => {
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
  const parsedUserId = parseCustomerUserId(body.CustomerUserId);
  if ("error" in parsedUserId) {
    return res.status(400).json({ message: parsedUserId.error });
  }
  if (await customerUserIdTaken(parsedUserId.value)) {
    return res.status(409).json({ message: "User ID already exists" });
  }
  const plainPassword = typeof body.Password === "string" ? body.Password : "";
  if (plainPassword.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters" });
  }
  if (plainPassword.length > 200) {
    return res.status(400).json({ message: "Password is too long" });
  }
  const passwordHash = await bcrypt.hash(plainPassword, 10);

  const doc: any = {
    _id: newId(),
    FirstName,
    LastName,
    DisplayName: String(body.DisplayName || "").trim() || `${FirstName} ${LastName}`,
    CustomerUserId: parsedUserId.value,
    Email,
    Password: passwordHash,
    PasswordChangedAt: new Date(),
    Phone: typeof body.Phone === "string" ? body.Phone : "",
    DateOfBirth: body.DateOfBirth ? new Date(body.DateOfBirth) : null,
    NRIC: typeof body.NRIC === "string" ? body.NRIC : "",
    NameOfCompany: typeof body.NameOfCompany === "string" ? body.NameOfCompany : "",
    CBC: typeof body.CBC === "string" ? body.CBC : "",
    Finance: body.Finance == null || body.Finance === "" ? null : Number(body.Finance),
    CapitalGainTax: body.CapitalGainTax ?? null,
    Address: typeof body.Address === "string" ? body.Address : "",
    Nationality: typeof body.Nationality === "string" ? body.Nationality : "",
    Active: typeof body.Active === "boolean" ? body.Active : true,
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
  return res.status(201).json({ IsSuccess: true, Data: sanitize(created.toObject()) });
});

// POST /user/change-password — a customer changes their OWN password
// (2027-01-01, Saad vai's request). The current password is verified
// server-side against the stored bcrypt hash; only the new hash and
// PasswordChangedAt are stored. The plain password is never stored or
// returned, so an admin can see WHEN it changed and can reset it, but
// can never see what it is. Existing access/refresh tokens are not
// revoked by a password change (same behaviour as an admin reset).
const changePasswordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  key: (req) => `change-password:${req.auth?.UserId || req.ip || "unknown"}`,
});

userRouter.post(
  "/change-password",
  featureMap("user/changepassword"),
  changePasswordLimit,
  async (req: Request, res: Response) => {
    if (!(req.auth?.Roles || []).includes("customer")) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const body = req.body || {};
    const current = typeof body.CurrentPassword === "string" ? body.CurrentPassword : "";
    const next = typeof body.NewPassword === "string" ? body.NewPassword : "";
    const confirm = typeof body.ConfirmPassword === "string" ? body.ConfirmPassword : "";
    if (!current) {
      return res.status(400).json({ message: "Current password is required" });
    }
    if (next.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }
    if (next.length > 200) {
      return res.status(400).json({ message: "Password is too long" });
    }
    if (confirm !== next) {
      return res.status(400).json({ message: "New password and confirmation do not match" });
    }
    if (next === current) {
      return res.status(400).json({ message: "New password must be different from the current password" });
    }
    const existing = await findUser(String(req.auth!.UserId));
    if (!existing || !existing.Password) {
      return res.status(404).json({ message: "User not found" });
    }
    const matched = await bcrypt.compare(current, String(existing.Password));
    if (!matched) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }
    const updated: any = await User.findOneAndUpdate(
      { _id: existing._id },
      {
        $set: {
          Password: await bcrypt.hash(next, 10),
          PasswordChangedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    ).lean();
    return res.json({ IsSuccess: true, Data: sanitize(updated) });
  },
);

// Phase 3A: embedded Property lists (FinancialSummaryList, ServiceAnalysisList,
// PrimaryEntityList, ThirdPartyEntityList). Exact old row shape:
// { FieldName: string, FieldAmount: string, IsActive: boolean } plus the
// subdocument _id and any unknown legacy keys, which must survive an edit.
// Finance/service rows use FieldName+FieldAmount, entity rows FieldName+
// IsActive (old Angular contact-form); the other key, when already stored,
// is preserved rather than invented or wiped.
const MAX_EMBEDDED_ROWS = 200;
const NUMERIC_AMOUNT_RE = /^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/;
const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

function validateEmbeddedList(
  field: string,
  value: unknown,
  existingRows: unknown,
): { rows: any[] } | { error: string } {
  if (!Array.isArray(value)) return { error: `${field} must be a list` };
  if (value.length > MAX_EMBEDDED_ROWS) {
    return { error: `${field} can have at most ${MAX_EMBEDDED_ROWS} entries` };
  }
  const existingById = new Map<string, any>();
  if (Array.isArray(existingRows)) {
    for (const row of existingRows) {
      if (row && typeof row === "object" && (row as any)._id != null) {
        existingById.set(String((row as any)._id), row);
      }
    }
  }
  const seenIds = new Set<string>();
  const rows: any[] = [];
  for (let i = 0; i < value.length; i++) {
    const item: any = value[i];
    const label = `${field} entry ${i + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { error: `${label} must be an object` };
    }
    for (const key of Object.keys(item)) {
      if (
        key === "__proto__" || key === "constructor" || key === "prototype" ||
        key.startsWith("$") || key.includes(".")
      ) {
        return { error: `${label} has an invalid field name: ${key}` };
      }
    }
    if ("_id" in item && item._id != null) {
      if (typeof item._id !== "string" || !item._id.trim()) {
        return { error: `${label} _id must be a string` };
      }
      if (seenIds.has(item._id)) return { error: `${field} has a duplicate entry id` };
      seenIds.add(item._id);
    }
    if ("FieldName" in item && item.FieldName != null && typeof item.FieldName !== "string") {
      return { error: `${label} FieldName must be text` };
    }
    if (
      "FieldAmount" in item && item.FieldAmount != null &&
      typeof item.FieldAmount !== "string" && typeof item.FieldAmount !== "number"
    ) {
      return { error: `${label} FieldAmount must be text` };
    }
    if (typeof item.FieldAmount === "number" && !Number.isFinite(item.FieldAmount)) {
      return { error: `${label} FieldAmount must be a number` };
    }
    if ("IsActive" in item && item.IsActive != null && typeof item.IsActive !== "boolean") {
      return { error: `${label} IsActive must be true or false` };
    }
    // Merge over the stored row with the same _id: unknown legacy keys and
    // fields this section does not edit survive even if the client omits
    // them. Rows absent from the sent list are deleted (empty list clears);
    // new rows keep exactly what was sent, nothing is invented for them.
    const stored = item._id != null ? existingById.get(String(item._id)) : undefined;
    const row: any = { ...(stored || {}), ...item };
    // A non-ObjectId legacy _id cannot be cast by Mongoose; drop it so the
    // row is kept (with a fresh subdocument id) instead of failing the save.
    if (row._id != null && !OBJECT_ID_RE.test(String(row._id))) delete row._id;
    if ("FieldName" in item) {
      row.FieldName = item.FieldName == null ? "" : item.FieldName.trim();
      if (row.FieldName.length > 200) return { error: `${label} FieldName is too long` };
    }
    if ("FieldAmount" in item) {
      // Old finance form sent a number; the stored type is String, keep it so.
      row.FieldAmount = item.FieldAmount == null ? "" : String(item.FieldAmount).trim();
      if (row.FieldAmount.length > 500) return { error: `${label} FieldAmount is too long` };
      if (
        field === "FinancialSummaryList" && row.FieldAmount !== "" &&
        !NUMERIC_AMOUNT_RE.test(row.FieldAmount)
      ) {
        return { error: `${label} amount must be a number (USD)` };
      }
    }
    if ("IsActive" in item) row.IsActive = item.IsActive == null ? false : item.IsActive;
    rows.push(row);
  }
  return { rows };
}

// One dynamic field row: { FieldName, FieldValue, LegacyKey? }. The list
// sent by the admin is the customer's complete field set for that section
// (rows absent from it are removed, an empty list removes every field).
// Unknown keys on a stored row survive an edit, like the embedded lists.
const MAX_DYNAMIC_FIELDS = 100;

function validateDynamicFieldList(
  field: DynamicFieldListName,
  value: unknown,
  existingRows: unknown,
): { rows: any[] } | { error: string } {
  if (!Array.isArray(value)) return { error: `${field} must be a list` };
  if (value.length > MAX_DYNAMIC_FIELDS) {
    return { error: `${field} can have at most ${MAX_DYNAMIC_FIELDS} fields` };
  }
  const legacyKeys: readonly string[] = DYNAMIC_FIELD_LISTS[field];
  const existingById = new Map<string, any>();
  if (Array.isArray(existingRows)) {
    for (const row of existingRows) {
      if (row && typeof row === "object" && (row as any)._id != null) {
        existingById.set(String((row as any)._id), row);
      }
    }
  }
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const seenLegacyKeys = new Set<string>();
  const rows: any[] = [];
  for (let i = 0; i < value.length; i++) {
    const item: any = value[i];
    const label = `${field} entry ${i + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { error: `${label} must be an object` };
    }
    for (const key of Object.keys(item)) {
      if (
        key === "__proto__" || key === "constructor" || key === "prototype" ||
        key.startsWith("$") || key.includes(".")
      ) {
        return { error: `${label} has an invalid field name: ${key}` };
      }
    }
    if ("_id" in item && item._id != null) {
      if (typeof item._id !== "string" || !item._id.trim()) {
        return { error: `${label} _id must be a string` };
      }
      if (seenIds.has(item._id)) return { error: `${field} has a duplicate entry id` };
      seenIds.add(item._id);
    }
    if (typeof item.FieldName !== "string" || !item.FieldName.trim()) {
      return { error: `${label} field name is required` };
    }
    const fieldName = item.FieldName.trim();
    if (fieldName.length > 200) return { error: `${label} field name is too long` };
    const nameKey = fieldName.toLowerCase();
    if (seenNames.has(nameKey)) {
      return { error: `${field} has a duplicate field name: ${fieldName}` };
    }
    seenNames.add(nameKey);
    if (
      "FieldValue" in item && item.FieldValue != null &&
      typeof item.FieldValue !== "string" && typeof item.FieldValue !== "number"
    ) {
      return { error: `${label} value must be text` };
    }
    if (typeof item.FieldValue === "number" && !Number.isFinite(item.FieldValue)) {
      return { error: `${label} value must be a number` };
    }
    const fieldValue =
      item.FieldValue == null ? "" : String(item.FieldValue).trim();
    if (fieldValue.length > 500) return { error: `${label} value is too long` };
    let legacyKey = "";
    if ("LegacyKey" in item && item.LegacyKey != null && item.LegacyKey !== "") {
      if (typeof item.LegacyKey !== "string" || !legacyKeys.includes(item.LegacyKey)) {
        return { error: `${label} has an invalid legacy field: ${String(item.LegacyKey)}` };
      }
      legacyKey = item.LegacyKey;
      if (seenLegacyKeys.has(legacyKey)) {
        return { error: `${field} has a duplicate legacy field: ${legacyKey}` };
      }
      seenLegacyKeys.add(legacyKey);
    }
    const stored = item._id != null ? existingById.get(String(item._id)) : undefined;
    const row: any = { ...(stored || {}), ...item };
    if (row._id != null && !OBJECT_ID_RE.test(String(row._id))) delete row._id;
    row.FieldName = fieldName;
    row.FieldValue = fieldValue;
    if (legacyKey) row.LegacyKey = legacyKey;
    else delete row.LegacyKey;
    rows.push(row);
  }
  return { rows };
}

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
    // Embedded trust lists are admin-only too (old customer view was
    // read-only); reject explicitly instead of silently dropping the edit.
    const escalation = [
      "Roles", "Active", "Password", "CustomerUserId", ...EMBEDDED_LISTS,
      ...Object.keys(DYNAMIC_FIELD_LISTS), ...FORBIDDEN,
    ].filter(
      (f) => f in body,
    );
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
    if (field === "CustomerUserId") {
      const parsed = parseCustomerUserId(value);
      if ("error" in parsed) {
        return res.status(400).json({ message: parsed.error });
      }
      if (await customerUserIdTaken(parsed.value, id)) {
        return res.status(409).json({ message: "User ID already exists" });
      }
      value = parsed.value;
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
      const checked = validateEmbeddedList(field, value, existing[field]);
      if ("error" in checked) {
        return res.status(400).json({ message: checked.error });
      }
      value = checked.rows;
    }
    if (field in DYNAMIC_FIELD_LISTS) {
      const checked = validateDynamicFieldList(
        field as DynamicFieldListName,
        value,
        existing[field],
      );
      if ("error" in checked) {
        return res.status(400).json({ message: checked.error });
      }
      value = checked.rows;
    }
    updates[field] = value;
  }

  // A sent dynamic list is the section's complete field set, so it also
  // decides the legacy fixed fields: a row with a LegacyKey writes its
  // value there, a legacy key with no row left is cleared. This wins over
  // any legacy value sent in the same body, keeping both stores in sync.
  if (admin) {
    for (const [field, legacyKeys] of Object.entries(DYNAMIC_FIELD_LISTS)) {
      if (!(field in updates)) continue;
      const rows: any[] = updates[field];
      for (const legacyKey of legacyKeys) {
        const row = rows.find((r) => r.LegacyKey === legacyKey);
        updates[legacyKey] = row ? row.FieldValue : "";
      }
    }
  }

  // Admin password reset only on an explicit non-empty Password field
  // (a customer sending Password here is rejected above; customers use
  // POST /user/change-password, which verifies the current password).
  // Only the bcrypt hash is stored; the plain password is never kept
  // or returned, and PasswordChangedAt records when it was set.
  if (admin && typeof body.Password === "string" && body.Password.length > 0) {
    if (body.Password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }
    if (body.Password.length > 200) {
      return res.status(400).json({ message: "Password is too long" });
    }
    updates.Password = await bcrypt.hash(body.Password, 10);
    updates.PasswordChangedAt = new Date();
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
userRouter.post("/update", featureMap("user/update"), updateUser);
userRouter.put("/update", featureMap("user/update"), updateUser);
userRouter.patch("/update", featureMap("user/update"), updateUser);
userRouter.put("/:id", featureMap("user/update"), updateUser);
userRouter.patch("/:id", featureMap("user/update"), updateUser);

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

userRouter.post("/delete", featureMap("user/delete"), deleteUser);
userRouter.delete("/:id", featureMap("user/delete"), deleteUser);
