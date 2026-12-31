"use client";

import { IconCheck, IconShield, Input } from "@/components/ui";

// Saad vai portal requirement (2026-12-31): the Trust & finance fields were
// scattered — amounts, completion statuses and pending statuses mixed in one
// input grid. Presentation only: existing field names, stored values and the
// save flow are unchanged. Amounts group as Finance total + its breakdown
// (Oriental travel / Viva Le Concierge Club / Nixdax); status fields group
// separately and show as gradient badges beside the label instead of status
// text inside a box. Admin keeps editable inputs (grouped the same way);
// the customer sees a read-only card presentation, never a disabled form.
// Layout hints adapted from Hutchinson (grand-total card, breakdown rows,
// status pill on the right) in Cranfield navy / ivory / champagne-gold.

const BREAKDOWN_FIELDS = [
  ["OrientalTravel", "Oriental travel"],
  ["VivaLeConciergeClub", "Viva Le Concierge Club"],
  ["Nixdax", "Nixdax"],
] as const;

const STATUS_FIELDS = [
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

type Values = Record<string, string | number | boolean>;

export type FinancialSummaryRow = {
  FieldName?: string | null;
  FieldAmount?: string | number | null;
};

function rawValue(values: Values, key: string): string {
  const v = values[key];
  // Finance is stored as a Number in the database, the breakdown amounts
  // as strings — accept both or the total renders as a dash.
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return typeof v === "string" ? v.trim() : "";
}

// Many records hold the membership amounts only in FinancialSummaryList
// (Oriental / Viva / Nixdorf rows + Accumulated Total) while the trust
// fields are empty — the card then showed dashes. Customer display falls
// back to those rows; stored data and the admin edit inputs are unchanged.
function summaryAmount(
  rows: FinancialSummaryRow[] | undefined,
  match: (name: string) => boolean,
): string {
  for (const row of rows ?? []) {
    const name = String(row.FieldName ?? "").toLowerCase();
    if (!match(name)) continue;
    const amount = row.FieldAmount;
    if (typeof amount === "number" && Number.isFinite(amount)) return String(amount);
    if (typeof amount === "string" && amount.trim()) return amount.trim();
  }
  return "";
}

function membershipAmounts(
  values: Values,
  rows: FinancialSummaryRow[] | undefined,
): Record<string, string> {
  const breakdown: Record<string, string> = {
    OrientalTravel:
      rawValue(values, "OrientalTravel") ||
      summaryAmount(rows, (n) => n.includes("oriental")),
    VivaLeConciergeClub:
      rawValue(values, "VivaLeConciergeClub") ||
      summaryAmount(rows, (n) => n.includes("viva")),
    Nixdax:
      rawValue(values, "Nixdax") ||
      summaryAmount(rows, (n) => n.includes("nix")),
  };
  let total =
    rawValue(values, "Finance") ||
    summaryAmount(
      rows,
      (n) => n.includes("total") || n.includes("disbursement") || n.includes("finance"),
    );
  if (!total) {
    const parts = Object.values(breakdown)
      .map((v) => Number(v.replace(/[,\s]/g, "")))
      .filter((n) => Number.isFinite(n) && n !== 0);
    if (parts.length) total = String(parts.reduce((a, b) => a + b, 0));
  }
  return { Finance: total, ...breakdown };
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
}: {
  title: string;
  description: string;
}) {
  return (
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
  );
}

export default function TrustFinanceFields({
  values,
  isAdmin,
  onChange,
  financialSummary,
}: {
  values: Values;
  isAdmin: boolean;
  onChange: (key: string, value: string) => void;
  financialSummary?: FinancialSummaryRow[];
}) {
  const amounts = membershipAmounts(values, financialSummary);
  const visibleStatusFields = STATUS_FIELDS.filter(
    ([key]) => isAdmin || rawValue(values, key),
  );

  if (!isAdmin) {
    // Customer: read-only card presentation (Hutchinson-style total card,
    // breakdown rows and status list), no disabled inputs, no empty boxes.
    return (
      <div className="space-y-7 px-5 py-6 sm:px-6">
        <section aria-label="Membership finance">
          <SectionHeading
            title="Membership finance"
            description="Your finance total and how it is made up"
          />
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-logo-blue-700 via-logo-blue-900 to-navy-950 ring-1 ring-logo-blue-400/50 ring-inset px-6 py-6 shadow-card">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-logo-blue-400 via-gold-400 to-logo-blue-400"
              />
              <p className="text-[11px] font-bold tracking-[0.18em] text-gold-300 uppercase">
                Finance total
              </p>
              <p className="mt-3 bg-gradient-to-r from-gold-200 via-gold-300 to-gold-500 bg-clip-text font-display text-5xl font-extrabold tracking-tight text-transparent tabular-nums drop-shadow-[0_2px_18px_rgb(212_175_55/0.35)] sm:text-6xl">
                {formatAmount(amounts.Finance)}
              </p>
              <p className="mt-2 text-[13px] text-navy-100/80">
                Combined total of the memberships listed beside it.
              </p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
              {BREAKDOWN_FIELDS.map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 transition-colors last:border-0 hover:bg-logo-blue-50/80"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-8 w-1 shrink-0 rounded-full bg-gradient-to-b from-logo-blue-400 via-logo-blue-600 to-gold-500"
                    />
                    <span className="truncate text-sm font-semibold text-navy-950">
                      {label}
                    </span>
                  </span>
                  <span className="text-[15px] font-bold text-navy-950 tabular-nums">
                    {formatAmount(amounts[key] ?? "")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="Trust and compliance status">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeading
              title="Trust & compliance status"
              description="Completion status of your trust and compliance items"
            />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-logo-blue-50 px-3 py-1 text-[12px] font-bold text-logo-blue-700 ring-1 ring-logo-blue-200 ring-inset">
              <IconShield className="h-3.5 w-3.5" />
              {visibleStatusFields.length}{" "}
              {visibleStatusFields.length === 1 ? "item" : "items"}
            </span>
          </div>
          {visibleStatusFields.length > 0 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
              {visibleStatusFields.map(([key, label]) => (
                <div
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-100 px-5 py-3.5 transition-colors last:border-0 hover:bg-logo-blue-50/80"
                >
                  <span className="text-sm font-semibold text-navy-950">
                    {label}
                  </span>
                  <StatusPill raw={rawValue(values, key)} />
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

  // Admin: same grouping, but every field stays an editable input and the
  // stored text is edited exactly as held (badges are a live preview only).
  return (
    <div className="space-y-7 px-5 py-6 sm:px-6">
      <section aria-label="Membership finance">
        <SectionHeading
          title="Membership finance"
          description="Finance total with its Oriental travel, Viva Le Concierge Club and Nixdax breakdown"
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="f-Finance"
              className="mb-1.5 block text-[13px] font-semibold text-navy-950"
            >
              Finance (total)
            </label>
            <Input
              id="f-Finance"
              type="number"
              value={String(values.Finance ?? "")}
              onChange={(e) => onChange("Finance", e.target.value)}
            />
          </div>
          {BREAKDOWN_FIELDS.map(([key, label]) => (
            <div key={key}>
              <label
                htmlFor={`f-${key}`}
                className="mb-1.5 block text-[13px] font-semibold text-navy-950"
              >
                {label}
              </label>
              <Input
                id={`f-${key}`}
                type="text"
                value={String(values[key] ?? "")}
                onChange={(e) => onChange(key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Trust and compliance status">
        <SectionHeading
          title="Trust & compliance status"
          description="Status text is stored exactly as typed; the badge beside each label previews how the customer sees it"
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STATUS_FIELDS.map(([key, label]) => (
            <div key={key}>
              <div className="mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <label
                  htmlFor={`f-${key}`}
                  className="text-[13px] font-semibold text-navy-950"
                >
                  {label}
                </label>
                <StatusPill raw={rawValue(values, key)} />
              </div>
              <Input
                id={`f-${key}`}
                type="text"
                value={String(values[key] ?? "")}
                onChange={(e) => onChange(key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
