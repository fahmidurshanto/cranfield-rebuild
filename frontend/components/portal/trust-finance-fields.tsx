"use client";

import type { ReactNode } from "react";
import {
  Button,
  IconCheck,
  IconPlus,
  IconShield,
  IconTrash,
  IconButton,
  Input,
} from "@/components/ui";

// Saad vai portal requirement (2026-12-31): amounts group as Finance total
// + breakdown, status fields group separately as gradient badges. Then
// (2027-01-01) the field sets became per-customer dynamic: an admin can
// add/remove Membership finance breakdown fields and Trust & compliance
// fields because a new customer's membership and trust items can differ
// from the old fixed set. The old fixed fields are the defaults for every
// record without a stored list; a stored list (even empty) is that
// customer's exact set. Rows that came from a fixed field keep its key as
// legacyKey so the backend keeps the legacy value in sync. Finance (the
// total) stays a fixed field. Customer view is read-only cards, never a
// disabled form; admin edits field name + value per row.

export type DynamicFieldRow = {
  key: string;
  label: string;
  value: string;
  legacyKey?: string;
};

type StoredDynamicField = {
  _id?: string;
  FieldName?: string | null;
  FieldValue?: string | number | null;
  LegacyKey?: string | null;
};

export type FinancialSummaryRow = {
  FieldName?: string | null;
  FieldAmount?: string | number | null;
};

type UserLike = Record<string, unknown> & {
  MembershipFinanceList?: StoredDynamicField[];
  TrustComplianceList?: StoredDynamicField[];
  FinancialSummaryList?: FinancialSummaryRow[];
};

export const DEFAULT_MEMBERSHIP_FIELDS = [
  ["OrientalTravel", "Oriental travel"],
  ["VivaLeConciergeClub", "Viva Le Concierge Club"],
  ["Nixdax", "Nixdax"],
] as const;

export const DEFAULT_TRUST_FIELDS = [
  ["StampFees", "Stamp fees"],
  ["CapitalGainTax", "Capital gain tax"],
  ["AntiMoneyLaundering", "Anti money laundering"],
  ["Abritration", "Abritration"],
  ["OffStoreFees", "Off store fees"],
  ["Cessation", "Cessation"],
  ["SecurityDeposit", "Security deposit"],
  ["ReleaseForm", "Release form"],
  ["ConveyanceFee", "Conveyance fee"],
  ["AuditingReport", "Auditing report"],
  ["CBC", "CBC"],
] as const;

function stringValue(value: unknown): string {
  // Finance is stored as a Number in the database, the breakdown amounts
  // as strings — accept both or amounts render as dashes.
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" ? value.trim() : "";
}

// Many records hold the membership amounts only in FinancialSummaryList
// (Oriental / Viva / Nixdorf rows + Accumulated Total) while the trust
// fields are empty — the card then showed dashes. Default rows fall back
// to those amounts so the admin sees (and can edit) what the customer
// sees, and saving keeps the amount instead of dropping it.
function summaryAmount(
  rows: FinancialSummaryRow[] | undefined,
  match: (name: string) => boolean,
): string {
  for (const row of rows ?? []) {
    const name = String(row.FieldName ?? "").toLowerCase();
    if (!match(name)) continue;
    const amount = stringValue(row.FieldAmount);
    if (amount) return amount;
  }
  return "";
}

function summaryFallback(
  legacyKey: string,
  rows: FinancialSummaryRow[] | undefined,
): string {
  if (legacyKey === "OrientalTravel")
    return summaryAmount(rows, (n) => n.includes("oriental"));
  if (legacyKey === "VivaLeConciergeClub")
    return summaryAmount(rows, (n) => n.includes("viva"));
  if (legacyKey === "Nixdax") return summaryAmount(rows, (n) => n.includes("nix"));
  return "";
}

function storedRows(list: StoredDynamicField[]): DynamicFieldRow[] {
  return list.map((row, index) => ({
    key: row._id ? String(row._id) : `stored-${index}`,
    label: stringValue(row.FieldName),
    value: stringValue(row.FieldValue),
    legacyKey: row.LegacyKey ? String(row.LegacyKey) : undefined,
  }));
}

export function membershipFieldsFromUser(user: UserLike): DynamicFieldRow[] {
  if (Array.isArray(user.MembershipFinanceList)) {
    return storedRows(user.MembershipFinanceList);
  }
  return DEFAULT_MEMBERSHIP_FIELDS.map(([legacyKey, label]) => ({
    key: legacyKey,
    label,
    value:
      stringValue(user[legacyKey]) ||
      summaryFallback(legacyKey, user.FinancialSummaryList),
    legacyKey,
  }));
}

export function trustFieldsFromUser(user: UserLike): DynamicFieldRow[] {
  if (Array.isArray(user.TrustComplianceList)) {
    return storedRows(user.TrustComplianceList);
  }
  return DEFAULT_TRUST_FIELDS.map(([legacyKey, label]) => ({
    key: legacyKey,
    label,
    value: stringValue(user[legacyKey]),
    legacyKey,
  }));
}

export function serializeDynamicFields(rows: DynamicFieldRow[]) {
  return rows.map((row) => ({
    FieldName: row.label.trim(),
    FieldValue: row.value.trim(),
    ...(row.legacyKey ? { LegacyKey: row.legacyKey } : {}),
  }));
}

function newFieldRow(): DynamicFieldRow {
  return {
    key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    label: "",
    value: "",
  };
}

/** Comma-format a stored amount for display; never invent a currency. */
function formatAmount(raw: string): string {
  if (!raw) return "—";
  const numeric = Number(raw.replace(/[,\s]/g, ""));
  if (!Number.isFinite(numeric)) return raw;
  return new Intl.NumberFormat("en-GB", {
    maximumFractionDigits: 2,
  }).format(numeric);
}

type StatusTone = "completed" | "partial" | "advised" | "other";

function parseStatus(raw: string): { label: string; tone: StatusTone } | null {
  if (!raw) return null;
  const completed = raw.match(
    /^(PARTIALLY COMPLETED|COMPLETED)\s*(?:\(\s*(?:Year\s*)?([^)]+?)\s*\))?$/i,
  );
  if (completed) {
    const partial = completed[1].toUpperCase().startsWith("PARTIALLY");
    const year = completed[2]?.trim();
    return {
      label: `${partial ? "Partially Completed" : "Completed"}${year ? ` (${year})` : ""}`,
      tone: partial ? "partial" : "completed",
    };
  }
  if (/^TO BE ADVISED$/i.test(raw)) {
    return { label: "To Be Advised", tone: "advised" };
  }
  // Any other stored text is shown exactly as held, just as a badge.
  return { label: raw, tone: "other" };
}

const BADGE_TONES: Record<StatusTone, string> = {
  completed:
    "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-[0_6px_16px_-8px_rgb(16_185_129/0.9)]",
  partial:
    "bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-[0_6px_16px_-8px_rgb(245_158_11/0.9)]",
  advised: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
  other: "bg-navy-50 text-navy-800 ring-1 ring-inset ring-navy-100",
};

function StatusPill({ raw }: { raw: string }) {
  const status = parseStatus(raw);
  if (!status) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold whitespace-nowrap ${BADGE_TONES[status.tone]}`}
    >
      {status.tone === "completed" && <IconCheck className="h-3.5 w-3.5" />}
      {status.label}
    </span>
  );
}

function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="h-8 w-1 shrink-0 rounded-full bg-gradient-to-b from-logo-blue-400 via-logo-blue-600 to-gold-500"
        />
        <div>
          <h3 className="font-display text-[17px] font-bold tracking-tight text-navy-950">
            {title}
          </h3>
          <p className="text-[13px] text-slate-500">{description}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

function AddFieldButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={onClick}>
      <IconPlus className="h-4 w-4 text-logo-blue-600" />
      {label}
    </Button>
  );
}

// Admin row editor shared by both sections: field name + value per row,
// remove per row. Adding/removing only changes local state until the
// profile Save changes button stores the whole set for this customer.
function DynamicFieldEditor({
  rows,
  onChange,
  sectionLabel,
  valueLabel,
  valuePlaceholder,
  emptyText,
  showStatusBadge = false,
}: {
  rows: DynamicFieldRow[];
  onChange: (rows: DynamicFieldRow[]) => void;
  sectionLabel: string;
  valueLabel: string;
  valuePlaceholder: string;
  emptyText: string;
  showStatusBadge?: boolean;
}) {
  function update(key: string, patch: Partial<DynamicFieldRow>) {
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  if (rows.length === 0) {
    return (
      <p className="mt-4 rounded-2xl border border-dashed border-logo-blue-300 bg-logo-blue-50/70 px-5 py-6 text-center text-sm text-slate-500">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      <div
        aria-hidden="true"
        className="hidden gap-3 px-1 text-[11px] font-bold tracking-[0.12em] text-slate-500 uppercase sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem]"
      >
        <span>Field name</span>
        <span>{valueLabel}</span>
        <span />
      </div>
      {rows.map((row) => (
        <div
          key={row.key}
          className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem]"
        >
          <Input
            aria-label={`${sectionLabel} field name`}
            type="text"
            placeholder="Field name"
            autoFocus={row.key.startsWith("new-")}
            value={row.label}
            onChange={(e) => update(row.key, { label: e.target.value })}
          />
          <div>
            <Input
              aria-label={`${row.label.trim() || sectionLabel} ${valueLabel.toLowerCase()}`}
              type="text"
              placeholder={valuePlaceholder}
              value={row.value}
              onChange={(e) => update(row.key, { value: e.target.value })}
            />
            {showStatusBadge && row.value.trim() && (
              <div className="mt-1.5">
                <StatusPill raw={row.value.trim()} />
              </div>
            )}
          </div>
          <IconButton
            label={`Remove ${row.label.trim() || "field"}`}
            tone="danger"
            onClick={() => onChange(rows.filter((r) => r.key !== row.key))}
          >
            <IconTrash className="h-4.5 w-4.5" />
          </IconButton>
        </div>
      ))}
    </div>
  );
}

export default function TrustFinanceFields({
  financeTotal,
  onFinanceTotalChange,
  membershipFields,
  onMembershipFieldsChange,
  trustFields,
  onTrustFieldsChange,
  isAdmin,
  financialSummary,
  hasStoredMembershipFields,
}: {
  financeTotal: string;
  onFinanceTotalChange: (value: string) => void;
  membershipFields: DynamicFieldRow[];
  onMembershipFieldsChange: (rows: DynamicFieldRow[]) => void;
  trustFields: DynamicFieldRow[];
  onTrustFieldsChange: (rows: DynamicFieldRow[]) => void;
  isAdmin: boolean;
  financialSummary?: FinancialSummaryRow[];
  hasStoredMembershipFields: boolean;
}) {
  // Customer total: the stored Finance value, else (only while the old
  // fixed fields are still the defaults) the FinancialSummaryList total
  // row, else the sum of the breakdown rows shown beside it.
  let displayTotal = financeTotal.trim();
  if (!displayTotal && !hasStoredMembershipFields) {
    displayTotal = summaryAmount(
      financialSummary,
      (n) => n.includes("total") || n.includes("disbursement") || n.includes("finance"),
    );
  }
  if (!displayTotal) {
    const parts = membershipFields
      .map((row) => Number(row.value.replace(/[,\s]/g, "")))
      .filter((n) => Number.isFinite(n) && n !== 0);
    if (parts.length) displayTotal = String(parts.reduce((a, b) => a + b, 0));
  }

  const visibleTrustFields = trustFields.filter((row) => row.value.trim());

  if (!isAdmin) {
    // Customer: read-only card presentation (total card, breakdown rows
    // and status list), no disabled inputs, no empty status boxes. Only
    // the fields the admin kept for this customer are shown.
    return (
      <div className="space-y-7 px-5 py-6 sm:px-6">
        <section aria-label="Membership finance">
          <SectionHeading
            title="Membership finance"
            description="Your finance total and how it is made up"
          />
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-logo-blue-700 via-logo-blue-900 to-navy-950 px-6 py-6 shadow-card ring-1 ring-logo-blue-400/50 ring-inset">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-logo-blue-400 via-gold-400 to-logo-blue-400"
              />
              <p className="text-[11px] font-bold tracking-[0.18em] text-gold-300 uppercase">
                Finance total
              </p>
              <p className="mt-3 bg-gradient-to-r from-gold-200 via-gold-300 to-gold-500 bg-clip-text font-display text-5xl font-extrabold tracking-tight text-transparent tabular-nums drop-shadow-[0_2px_18px_rgb(212_175_55/0.35)] sm:text-6xl">
                {formatAmount(displayTotal)}
              </p>
              <p className="mt-2 text-[13px] text-navy-100/80">
                Combined total of the memberships listed beside it.
              </p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
              {membershipFields.length > 0 ? (
                membershipFields.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 transition-colors last:border-0 hover:bg-logo-blue-50/80"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-8 w-1 shrink-0 rounded-full bg-gradient-to-b from-logo-blue-400 via-logo-blue-600 to-gold-500"
                      />
                      <span className="truncate text-sm font-semibold text-navy-950">
                        {row.label}
                      </span>
                    </span>
                    <span className="text-[15px] font-bold text-navy-950 tabular-nums">
                      {formatAmount(row.value.trim())}
                    </span>
                  </div>
                ))
              ) : (
                <p className="px-5 py-6 text-center text-sm text-slate-500">
                  No membership breakdown has been recorded yet.
                </p>
              )}
            </div>
          </div>
        </section>

        <section aria-label="Trust and compliance status">
          <SectionHeading
            title="Trust & compliance status"
            description="Completion status of your trust and compliance items"
            action={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-logo-blue-50 px-3 py-1 text-[12px] font-bold text-logo-blue-700 ring-1 ring-logo-blue-200 ring-inset">
                <IconShield className="h-3.5 w-3.5" />
                {visibleTrustFields.length}{" "}
                {visibleTrustFields.length === 1 ? "item" : "items"}
              </span>
            }
          />
          {visibleTrustFields.length > 0 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
              {visibleTrustFields.map((row) => (
                <div
                  key={row.key}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-100 px-5 py-3.5 transition-colors last:border-0 hover:bg-logo-blue-50/80"
                >
                  <span className="text-sm font-semibold text-navy-950">
                    {row.label}
                  </span>
                  <StatusPill raw={row.value.trim()} />
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-logo-blue-300 bg-logo-blue-50/70 px-5 py-6 text-center text-sm text-slate-500">
              No trust or compliance status has been recorded yet.
            </p>
          )}
        </section>
      </div>
    );
  }

  // Admin: Finance total stays fixed; both field sets below are this
  // customer's own — add a field, remove a field, or rename one, then
  // Save changes stores the set. Status text is stored exactly as typed;
  // the badge under each status previews how the customer sees it.
  return (
    <div className="space-y-7 px-5 py-6 sm:px-6">
      <section aria-label="Membership finance">
        <SectionHeading
          title="Membership finance"
          description="Finance total with this customer's breakdown fields — add or remove fields as needed"
          action={
            <AddFieldButton
              label="Add field"
              onClick={() =>
                onMembershipFieldsChange([...membershipFields, newFieldRow()])
              }
            />
          }
        />
        <div className="mt-4 max-w-sm">
          <label
            htmlFor="f-Finance"
            className="mb-1.5 block text-[13px] font-semibold text-navy-950"
          >
            Finance (total)
          </label>
          <Input
            id="f-Finance"
            type="number"
            value={financeTotal}
            onChange={(e) => onFinanceTotalChange(e.target.value)}
          />
        </div>
        <DynamicFieldEditor
          rows={membershipFields}
          onChange={onMembershipFieldsChange}
          sectionLabel="Membership finance"
          valueLabel="Amount"
          valuePlaceholder="Amount"
          emptyText="No membership finance fields for this customer yet — use Add field to add one."
        />
      </section>

      <section aria-label="Trust and compliance status">
        <SectionHeading
          title="Trust & compliance status"
          description="This customer's trust and compliance fields — add or remove fields as needed; status text is stored exactly as typed"
          action={
            <AddFieldButton
              label="Add field"
              onClick={() => onTrustFieldsChange([...trustFields, newFieldRow()])}
            />
          }
        />
        <DynamicFieldEditor
          rows={trustFields}
          onChange={onTrustFieldsChange}
          sectionLabel="Trust and compliance"
          valueLabel="Status"
          valuePlaceholder="e.g. Completed (2026)"
          emptyText="No trust or compliance fields for this customer yet — use Add field to add one."
          showStatusBadge
        />
      </section>
    </div>
  );
}
