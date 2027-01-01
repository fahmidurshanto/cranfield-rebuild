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

// Trust & compliance status fields (dynamic per customer since
// 2027-01-01): an admin can add/remove fields because a new customer's
// trust items can differ from the old fixed set. The old fixed fields are
// the defaults for every record without a stored list; a stored list
// (even empty) is that customer's exact set. Rows that came from a fixed
// field keep its key as legacyKey so the backend keeps the legacy value
// in sync. Customer view is read-only, never a disabled form; admin edits
// field name + status per row.
//
// Finance amounts live ONLY in Financial summary (old-portal style,
// Fahmidur's decision 2027-01-01) — the duplicate Membership finance
// block was removed. Stored legacy membership amounts are not deleted;
// financialSummaryRowsFromUser below surfaces any that Financial summary
// does not already hold, so no amount becomes invisible.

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
  Finance?: string | number | null;
};

const DEFAULT_MEMBERSHIP_FIELDS = [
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

function storedRows(list: StoredDynamicField[]): DynamicFieldRow[] {
  return list.map((row, index) => ({
    key: row._id ? String(row._id) : `stored-${index}`,
    label: stringValue(row.FieldName),
    value: stringValue(row.FieldValue),
    legacyKey: row.LegacyKey ? String(row.LegacyKey) : undefined,
  }));
}

function normalizeName(value: unknown): string {
  return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export type FinancialSummaryDisplayRow = {
  FieldName: string;
  FieldAmount: string;
  [key: string]: unknown;
};

/**
 * Financial summary is the single place finance amounts show (old-portal
 * style). Most records already hold every amount in FinancialSummaryList;
 * a few hold amounts only in the legacy membership fields
 * (Finance / OrientalTravel / VivaLeConciergeClub / Nixdax) or in a
 * stored MembershipFinanceList from the short-lived dynamic-fields step.
 * Those legacy-only amounts are appended here as summary rows so removing
 * the Membership finance block cannot hide money. A legacy amount is
 * skipped when Financial summary already has a corresponding row (same
 * LegacyKey marker, or a matching field name), so nothing shows twice.
 * Read-only: nothing is written until an admin saves the summary list,
 * at which point appended rows persist as ordinary summary rows (their
 * LegacyKey marker travels with the row, so a rename cannot resurrect
 * the legacy amount as a duplicate). Stored legacy fields themselves
 * are never deleted or rewritten by this display merge.
 */
export function financialSummaryRowsFromUser(
  user: UserLike,
): FinancialSummaryDisplayRow[] {
  const summary = (user.FinancialSummaryList ?? []).map((row) => ({
    ...row,
    FieldName: String(row.FieldName ?? ""),
    FieldAmount: stringValue(row.FieldAmount),
  }));
  const summaryNames = summary.map((row) => normalizeName(row.FieldName));
  const summaryLegacyKeys = new Set(
    summary
      .map((row) => String((row as Record<string, unknown>).LegacyKey ?? ""))
      .filter(Boolean),
  );

  type Candidate = {
    label: string;
    amount: string;
    marker: string;
    tokens: string[];
  };
  const breakdown: Candidate[] = [];
  if (Array.isArray(user.MembershipFinanceList)) {
    // Stored set is that customer's exact breakdown (even when empty:
    // fields the admin removed stay removed). Custom rows exist only
    // here, so they must surface in Financial summary.
    for (const row of storedRows(user.MembershipFinanceList)) {
      const amount = row.value.trim();
      if (!amount) continue;
      const legacyLabel = DEFAULT_MEMBERSHIP_FIELDS.find(
        ([key]) => key === row.legacyKey,
      )?.[1];
      const label = row.label.trim() || legacyLabel || "Membership finance";
      breakdown.push({
        label,
        amount,
        marker: row.legacyKey ?? `MembershipFinanceList:${normalizeName(label)}`,
        tokens:
          row.legacyKey === "OrientalTravel"
            ? ["oriental"]
            : row.legacyKey === "VivaLeConciergeClub"
              ? ["viva"]
              : row.legacyKey === "Nixdax"
                ? ["nix"]
                : [normalizeName(label)],
      });
    }
  } else {
    for (const [legacyKey, label] of DEFAULT_MEMBERSHIP_FIELDS) {
      const amount = stringValue(user[legacyKey]);
      if (!amount) continue;
      breakdown.push({
        label,
        amount,
        marker: legacyKey,
        tokens:
          legacyKey === "OrientalTravel"
            ? ["oriental"]
            : legacyKey === "VivaLeConciergeClub"
              ? ["viva"]
              : ["nix"],
      });
    }
  }

  const candidates = [...breakdown];
  const financeTotalAmount = stringValue(user.Finance);
  if (financeTotalAmount) {
    candidates.push({
      label: "Finance (total)",
      amount: financeTotalAmount,
      marker: "Finance",
      tokens: ["total", "disbursement"],
    });
  }

  const appended: FinancialSummaryDisplayRow[] = [];
  for (const candidate of candidates) {
    if (summaryLegacyKeys.has(candidate.marker)) continue;
    const label = normalizeName(candidate.label);
    const alreadyShown = summaryNames.some(
      (name) =>
        name === label ||
        candidate.tokens.some(
          (token) => token.length >= 3 && name.includes(token),
        ),
    );
    if (alreadyShown) continue;
    appended.push({
      FieldName: candidate.label,
      FieldAmount: candidate.amount,
      LegacyKey: candidate.marker,
    });
  }
  return [...summary, ...appended];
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

// Admin row editor: field name + status per row,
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

export default function TrustComplianceFields({
  trustFields,
  onTrustFieldsChange,
  isAdmin,
}: {
  trustFields: DynamicFieldRow[];
  onTrustFieldsChange: (rows: DynamicFieldRow[]) => void;
  isAdmin: boolean;
}) {
  const visibleTrustFields = trustFields.filter((row) => row.value.trim());

  if (!isAdmin) {
    // Customer: read-only status list, no disabled inputs, no empty
    // status boxes. Only the fields the admin kept for this customer
    // are shown. Finance amounts are in Financial summary below.
    return (
      <div className="space-y-7 px-5 py-6 sm:px-6">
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

  // Admin: this customer's own trust field set — add a field, remove a
  // field, or rename one, then Save changes stores the set. Status text
  // is stored exactly as typed; the badge under each status previews how
  // the customer sees it.
  return (
    <div className="space-y-7 px-5 py-6 sm:px-6">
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
