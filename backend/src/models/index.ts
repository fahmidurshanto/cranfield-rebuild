import mongoose, { Schema } from "mongoose";

// Existing database structure must not be hampered:
// - exact old collection names
// - exact old field names (including original spellings)
// - strict:false so existing/unknown fields survive a save
// - autoIndex:false so this app never creates or changes indexes
mongoose.set("autoIndex", false);

const rootFields = {
  _id: { type: String },
  RolesAllowedToRead: { type: [String] },
  RolesAllowedToWrite: { type: [String] },
  RolesAllowedToUpdate: { type: [String] },
  RolesAllowedToDelete: { type: [String] },
  IdsAllowedToRead: { type: [String] },
  IdsAllowedToWrite: { type: [String] },
  IdsAllowedToUpdate: { type: [String] },
  IdsAllowedToDelete: { type: [String] },
};

const propertySchema = new Schema(
  {
    FieldName: { type: String },
    FieldAmount: { type: String },
    IsActive: { type: Boolean },
  },
  { strict: false, autoIndex: false },
);

// Dynamic Membership finance / Trust & compliance fields (2027-01-01):
// additive per-customer lists so an admin can add/remove fields when a
// customer's membership or trust items differ from the old fixed set.
// Absent list = old fixed fields are the defaults (every existing record);
// a stored list (even empty) is that customer's exact field set. LegacyKey
// links a row back to its old fixed field so the legacy value stays in
// sync; custom rows have no LegacyKey. No default: [] here would hide the
// old defaults for newly created customers.
const dynamicFieldSchema = new Schema(
  {
    FieldName: { type: String },
    FieldValue: { type: String },
    LegacyKey: { type: String },
  },
  { strict: false, autoIndex: false },
);

const userSchema = new Schema(
  {
    ...rootFields,
    FirstName: String,
    LastName: String,
    DisplayName: String,
    // Additive (2027-01-01, Saad vai): admin-assigned User ID set at
    // customer creation. Named CustomerUserId so it never clashes with
    // the token claim UserId (the record _id). Absent on existing
    // records; login stays email + password.
    CustomerUserId: String,
    Email: String,
    Phone: String,
    Password: String,
    // Additive (2027-01-01): when the password was last set/changed.
    // Absent on existing records = not recorded; never backfilled.
    // The password itself is only ever a bcrypt hash, never shown.
    PasswordChangedAt: Date,
    ActivationId: String,
    ActivationIdExpiry: Date,
    Active: Boolean,
    Roles: { type: [String] },
    DateOfBirth: Date,
    NRIC: String,
    NameOfCompany: String,
    CBC: String,
    Finance: Number,
    OrientalTravel: String,
    VivaLeConciergeClub: String,
    Nixdax: String,
    CapitalGainTax: String,
    Cessation: String,
    StampFees: String,
    AntiMoneyLaundering: String,
    Abritration: String,
    SecurityDeposit: String,
    OffStoreFees: String,
    ReleaseForm: String,
    Address: String,
    Nationality: String,
    ConveyanceFee: String,
    AuditingReport: String,
    MembershipFinanceList: { type: [dynamicFieldSchema] },
    TrustComplianceList: { type: [dynamicFieldSchema] },
    FinancialSummaryList: { type: [propertySchema], default: [] },
    ServiceAnalysisList: { type: [propertySchema], default: [] },
    PrimaryEntityList: { type: [propertySchema], default: [] },
    ThirdPartyEntityList: { type: [propertySchema], default: [] },
  },
  { strict: false, autoIndex: false, timestamps: true, collection: "users" },
);

const fileInfoSchema = new Schema(
  {
    ...rootFields,
    FileName: String,
    FileLocation: String,
    FileSize: Number,
    // Document view limit (2026-12-31, Hutchinson-style admin control):
    // additive only — absent/null ViewLimit = unlimited (every existing
    // record), ViewCount counts customer downloads/views only.
    ViewLimit: Number,
    ViewCount: Number,
    LastViewedAt: Date,
  },
  { strict: false, autoIndex: false, timestamps: true, collection: "fileinfos" },
);

const contactSchema = new Schema(
  {
    ...rootFields,
    Name: String,
    Email: String,
    Phone: String,
    Subject: String,
    Message: String,
    CompanyName: String,
  },
  { strict: false, autoIndex: false, timestamps: true, collection: "contacts" },
);

const userLoginLogSchema = new Schema(
  {
    ...rootFields,
    UserId: String,
    DisplayName: String,
    LoginTime: Date,
  },
  { strict: false, autoIndex: false, timestamps: true, collection: "userloginlogs" },
);

const featureEndpointMapSchema = new Schema(
  {
    _id: { type: String },
    FeatureId: String,
    FeatureName: String,
    APIToAccess: String,
    RoleName: String,
  },
  { strict: false, autoIndex: false, timestamps: true, collection: "featureendpointmaps" },
);

// Client-requested portal messages (2026-12-30). NEW additive collection:
// existing collections/fields are untouched. One document per admin ->
// customer message; soft-deleted rows stay as the admin audit record.
const portalMessageSchema = new Schema(
  {
    _id: { type: String },
    UserId: String,
    Subject: String,
    Message: String,
    CreatedBy: String,
    CreatedByName: String,
    CreatedAt: Date,
    UpdatedAt: Date,
    PopupDismissedAt: Date,
    DeletedAt: Date,
    DeletedBy: String,
    DeletedByName: String,
    // Customer replies (2026-12-31), embedded thread on the message:
    // [{ _id, Message, CreatedBy, CreatedByName, CreatedAt }].
    Replies: { type: Array, default: [] },
    LastReplyAt: Date,
    // Admin notification read-state (2026-12-31): replies beyond this
    // count are unread for administrators (bell badge in the top bar).
    AdminSeenReplyCount: { type: Number, default: 0 },
    AdminRepliesSeenAt: Date,
  },
  { strict: false, autoIndex: false, collection: "portalmessages" },
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
export const FileInfo = mongoose.models.FileInfo || mongoose.model("FileInfo", fileInfoSchema);
export const Contact = mongoose.models.Contact || mongoose.model("Contact", contactSchema);
export const UserLoginLog =
  mongoose.models.UserLoginLog || mongoose.model("UserLoginLog", userLoginLogSchema);
export const FeatureEndpointMap =
  mongoose.models.FeatureEndpointMap ||
  mongoose.model("FeatureEndpointMap", featureEndpointMapSchema);
export const PortalMessage =
  mongoose.models.PortalMessage || mongoose.model("PortalMessage", portalMessageSchema);
