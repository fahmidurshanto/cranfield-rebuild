"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PropertyItem } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Badge } from "./badge";
import { Button, IconButton } from "./button";
import { Card } from "./card";
import { Alert } from "./feedback";
import { Input } from "./field";
import { IconCheck, IconPlus, IconTrash } from "./icons";

/**
 * Editor for one embedded Property list on a user record
 * (FinancialSummaryList / ServiceAnalysisList / PrimaryEntityList /
 * ThirdPartyEntityList). Row shape is the exact old one:
 * { FieldName, FieldAmount, IsActive } + subdocument _id.
 *
 * - kind "amount": FieldName + FieldAmount as a USD amount (old finance dialog)
 * - kind "value":  FieldName + FieldAmount as free text (old service dialog)
 * - kind "entity": FieldName + IsActive toggle (old entities dialog)
 *
 * Whole rows are carried through untouched apart from the edited field, so
 * unknown legacy keys inside a row survive a save. Changes are local until
 * "Save list" — deleting a row can be undone with Discard before saving.
 * Read-only mode (customer viewing their own record) renders plain rows.
 */
export type EmbeddedListKind = "amount" | "value" | "entity";

export type EmbeddedListAccent = "gold" | "teal" | "emerald" | "violet";

export interface EmbeddedListEditorProps {
  title: string;
  description?: string;
  kind: EmbeddedListKind;
  items?: PropertyItem[];
  editable: boolean;
  onSave?: (rows: PropertyItem[]) => Promise<void>;
  /** Vibrant section accent (presentation only, 2026-12-31). */
  accent?: EmbeddedListAccent;
  icon?: React.ReactNode;
}

const ACCENTS: Record<
  EmbeddedListAccent,
  { bar: string; chip: string; rowBar: string; pill: string; tile: string; avatar: string; progress: string }
> = {
  gold: {
    bar: "from-logo-blue-700 via-logo-blue-400 to-gold-400",
    chip: "from-logo-blue-500 to-logo-blue-800 text-gold-300 shadow-[0_8px_20px_-8px_rgb(13_79_156/0.9)]",
    rowBar: "from-logo-blue-400 to-gold-500",
    pill: "bg-logo-blue-50 text-logo-blue-700 ring-logo-blue-200",
    tile: "hover:border-logo-blue-300 hover:bg-logo-blue-50/70",
    avatar: "from-logo-blue-600 to-logo-blue-900 text-gold-300",
    progress: "from-logo-blue-500 to-gold-400",
  },
  teal: {
    bar: "from-teal-300 via-teal-500 to-cyan-400",
    chip: "from-teal-400 to-cyan-600 text-white shadow-[0_8px_20px_-8px_rgb(20_184_166)]",
    rowBar: "from-teal-300 to-cyan-500",
    pill: "bg-teal-50 text-teal-700 ring-teal-200",
    tile: "hover:border-teal-300 hover:bg-teal-50/60",
    avatar: "from-teal-500 to-cyan-700 text-white",
    progress: "from-teal-400 to-cyan-500",
  },
  emerald: {
    bar: "from-emerald-300 via-emerald-500 to-teal-400",
    chip: "from-emerald-400 to-teal-600 text-white shadow-[0_8px_20px_-8px_rgb(16_185_129)]",
    rowBar: "from-emerald-300 to-teal-500",
    pill: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    tile: "hover:border-emerald-300 hover:bg-emerald-50/60",
    avatar: "from-emerald-500 to-teal-700 text-white",
    progress: "from-emerald-400 to-teal-500",
  },
  violet: {
    bar: "from-violet-300 via-violet-500 to-fuchsia-400",
    chip: "from-violet-400 to-fuchsia-600 text-white shadow-[0_8px_20px_-8px_rgb(139_92_246)]",
    rowBar: "from-violet-300 to-fuchsia-500",
    pill: "bg-violet-50 text-violet-700 ring-violet-200",
    tile: "hover:border-violet-300 hover:bg-violet-50/60",
    avatar: "from-violet-500 to-fuchsia-700 text-white",
    progress: "from-violet-400 to-fuchsia-500",
  },
};

const serialize = (rows?: PropertyItem[]) => JSON.stringify(rows ?? []);
const cloneRows = (rows?: PropertyItem[]): PropertyItem[] =>
  (rows ?? []).map((row) => ({ ...row }));

function blankRow(kind: EmbeddedListKind): PropertyItem {
  return kind === "entity"
    ? { FieldName: "", IsActive: false }
    : { FieldName: "", FieldAmount: "" };
}

function ActiveToggle({
  active,
  label,
  onChange,
}: {
  active: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <span className="flex min-h-11 items-center gap-2.5">
      <button
        type="button"
        role="switch"
        aria-checked={active}
        aria-label={label}
        onClick={() => onChange(!active)}
        className={cn(
          "relative h-6.5 w-11.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200",
          active
            ? "bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_6px_16px_-6px_rgb(16_185_129)]"
            : "bg-slate-300 hover:bg-slate-400",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-0.5 left-0.5 h-5.5 w-5.5 rounded-full bg-white shadow transition-transform duration-200",
            active && "translate-x-5",
          )}
        />
      </button>
      <span
        className={cn(
          "w-14 text-[13px] font-semibold",
          active ? "text-emerald-700" : "text-slate-500",
        )}
      >
        {active ? "Active" : "Inactive"}
      </span>
    </span>
  );
}

export function EmbeddedListEditor({
  title,
  description,
  kind,
  items,
  editable,
  onSave,
  accent = "gold",
  icon,
}: EmbeddedListEditorProps) {
  const a = ACCENTS[accent];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [rows, setRows] = useState<PropertyItem[]>(() => cloneRows(items));
  const [savedKey, setSavedKey] = useState(() => serialize(items));
  const savedKeyRef = useRef(savedKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<{ index: number; field: string } | null>(null);

  // Sync when the parent hands us a new saved version (after this list saves,
  // or a different customer loads). Unsaved edits in this list are kept when
  // the saved version has not actually changed (e.g. profile save elsewhere).
  useEffect(() => {
    const key = serialize(items);
    if (key !== savedKeyRef.current) {
      savedKeyRef.current = key;
      setSavedKey(key);
      setRows(cloneRows(items));
      setError("");
      setInvalid(null);
    }
  }, [items]);

  const dirty = serialize(rows) !== savedKey;
  const valueLabel = kind === "amount" ? "Amount (USD)" : "Field value";
  const rowGrid =
    kind === "entity"
      ? "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_auto]"
      : "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]";

  function updateRow(index: number, patch: Partial<PropertyItem>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    if (invalid?.index === index) setInvalid(null);
    setError("");
  }

  function addRow() {
    const nextIndex = rows.length;
    setRows((prev) => [...prev, blankRow(kind)]);
    setError("");
    window.setTimeout(() => {
      document.getElementById(`${uid}-name-${nextIndex}`)?.focus();
    }, 50);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
    setInvalid(null);
    setError("");
  }

  function discard() {
    setRows(cloneRows(items));
    setInvalid(null);
    setError("");
  }

  function fail(index: number, field: string, message: string) {
    setInvalid({ index, field });
    setError(message);
    window.setTimeout(() => {
      document.getElementById(`${uid}-${field}-${index}`)?.focus();
    }, 50);
  }

  async function save() {
    for (let i = 0; i < rows.length; i++) {
      const name = String(rows[i].FieldName ?? "").trim();
      if (!name) {
        fail(i, "name", `Row ${i + 1} needs a field name — fill it in or remove the row.`);
        return;
      }
      if (kind === "amount") {
        const amount = String(rows[i].FieldAmount ?? "").trim();
        if (amount && !/^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/.test(amount)) {
          fail(i, "amount", `Row ${i + 1} amount must be a number (USD), for example 1250 or 1,250.50.`);
          return;
        }
      }
    }
    const payload = rows.map((row) => ({
      ...row,
      FieldName: String(row.FieldName ?? "").trim(),
      ...(kind === "entity"
        ? { IsActive: Boolean(row.IsActive) }
        : { FieldAmount: String(row.FieldAmount ?? "").trim() }),
    }));
    setBusy(true);
    setError("");
    try {
      await onSave?.(payload);
      setRows(cloneRows(payload));
      const key = serialize(payload);
      savedKeyRef.current = key;
      setSavedKey(key);
      setInvalid(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not save ${title.toLowerCase()}`);
    } finally {
      setBusy(false);
    }
  }

  const activeCount = kind === "entity" ? rows.filter((row) => row.IsActive).length : 0;
  const headerAction = (
    <span className="flex items-center gap-2">
      {editable && dirty && <Badge tone="gold">Unsaved changes</Badge>}
      {kind === "entity" && rows.length > 0 && (
        <Badge tone="green" dot>
          {activeCount} active
        </Badge>
      )}
      <Badge tone="slate" className={a.pill}>
        {rows.length} {rows.length === 1 ? "entry" : "entries"}
      </Badge>
    </span>
  );

  const listHeader = (
    <>
      <span
        aria-hidden="true"
        className={cn("absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r", a.bar)}
      />
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-navy-50/70 via-white to-white px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {icon && (
            <span
              aria-hidden="true"
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br transition-transform duration-300 group-hover/card:scale-105",
                a.chip,
              )}
            >
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-[17px] font-bold tracking-tight text-navy-950">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
          </div>
        </div>
        {headerAction}
      </div>
      {kind === "entity" && rows.length > 0 && (
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-2.5 sm:px-6">
          <span className="text-[11px] font-bold tracking-[0.12em] text-slate-500 uppercase">
            {activeCount} of {rows.length} active
          </span>
          <span
            aria-hidden="true"
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"
          >
            <span
              className={cn(
                "block h-full rounded-full bg-gradient-to-r transition-all duration-500",
                a.progress,
              )}
              style={{ width: `${Math.round((activeCount / rows.length) * 100)}%` }}
            />
          </span>
        </div>
      )}
    </>
  );

  if (!editable) {
    return (
      <Card className="group/card relative overflow-hidden transition-shadow duration-300 hover:shadow-lift">
        {listHeader}
        {!rows.length ? (
          <p className="bg-gradient-to-br from-navy-50/60 to-white px-6 py-8 text-center text-sm text-slate-500">
            No entries recorded.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row, i) => (
              <li
                key={String(row._id || i)}
                className={cn(
                  "group/row flex items-center gap-3 px-5 py-3 transition-all duration-200 sm:px-6",
                  a.tile,
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-9 w-1 shrink-0 rounded-full bg-gradient-to-b opacity-70 transition-opacity group-hover/row:opacity-100",
                    a.rowBar,
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[13px] font-bold",
                    a.avatar,
                  )}
                >
                  {String(row.FieldName || "?").trim().charAt(0).toUpperCase() || "?"}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy-950">
                  {row.FieldName || "—"}
                </span>
                {kind === "entity" ? (
                  row.IsActive ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white shadow-[0_6px_16px_-6px_rgb(16_185_129)] ring-1 ring-emerald-600/20 ring-inset">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse"
                      />
                      Active
                    </span>
                  ) : (
                    <Badge tone="slate" dot>
                      Inactive
                    </Badge>
                  )
                ) : (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap ring-1 ring-inset tabular-nums",
                      a.pill,
                    )}
                  >
                    {row.FieldAmount
                      ? kind === "amount"
                        ? `USD ${row.FieldAmount}`
                        : row.FieldAmount
                      : "—"}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  return (
    <Card className="group/card relative overflow-hidden transition-shadow duration-300 hover:shadow-lift">
      {listHeader}

      {error && (
        <div className="px-5 pt-4 sm:px-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {!rows.length ? (
        <div className="mx-5 my-5 rounded-2xl border border-dashed border-logo-blue-300 bg-logo-blue-50/70 px-5 py-8 text-center sm:mx-6">
          <p className="text-sm font-semibold text-navy-950">No entries yet</p>
          <p className="mx-auto mt-1 max-w-xs text-[13px] text-slate-500">
            Add the first entry below, then save this list.
          </p>
        </div>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={cn(
              "hidden gap-2.5 px-5 pt-4 pb-1 text-[11px] font-bold tracking-[0.12em] text-logo-blue-700 uppercase sm:grid sm:px-6",
              rowGrid,
            )}
          >
            <span>Field name</span>
            <span>{kind === "entity" ? "Status" : valueLabel}</span>
            <span className="w-10" />
          </div>
          <div className="space-y-2.5 px-5 py-3 sm:px-6">
            {rows.map((row, i) => (
              <div
                key={String(row._id || `new-${i}`)}
                className={cn(
                  "grid items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-navy-50/60 p-2.5 shadow-sm transition-all duration-200",
                  a.tile,
                  rowGrid,
                )}
              >
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <Input
                    id={`${uid}-name-${i}`}
                    aria-label={`${title} row ${i + 1} field name`}
                    aria-invalid={invalid?.index === i && invalid.field === "name" || undefined}
                    placeholder="Field name"
                    value={String(row.FieldName ?? "")}
                    onChange={(e) => updateRow(i, { FieldName: e.target.value })}
                    className={cn(
                      invalid?.index === i &&
                        invalid.field === "name" &&
                        "border-red-400 focus:border-red-500 focus:ring-red-100",
                    )}
                  />
                </div>
                {kind === "entity" ? (
                  <ActiveToggle
                    active={Boolean(row.IsActive)}
                    label={`${title} row ${i + 1} active`}
                    onChange={(next) => updateRow(i, { IsActive: next })}
                  />
                ) : kind === "amount" ? (
                  <div className="relative min-w-0">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[11px] font-bold tracking-wide text-gold-600"
                    >
                      USD
                    </span>
                    <Input
                      id={`${uid}-amount-${i}`}
                      aria-label={`${title} row ${i + 1} amount in USD`}
                      aria-invalid={invalid?.index === i && invalid.field === "amount" || undefined}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={String(row.FieldAmount ?? "")}
                      onChange={(e) => updateRow(i, { FieldAmount: e.target.value })}
                      className={cn(
                        "pl-12 tabular-nums",
                        invalid?.index === i &&
                          invalid.field === "amount" &&
                          "border-red-400 focus:border-red-500 focus:ring-red-100",
                      )}
                    />
                  </div>
                ) : (
                  <Input
                    id={`${uid}-amount-${i}`}
                    aria-label={`${title} row ${i + 1} field value`}
                    placeholder="Field value"
                    value={String(row.FieldAmount ?? "")}
                    onChange={(e) => updateRow(i, { FieldAmount: e.target.value })}
                    className="min-w-0"
                  />
                )}
                <IconButton
                  label={`Remove ${title} row ${i + 1}`}
                  tone="danger"
                  onClick={() => removeRow(i)}
                >
                  <IconTrash className="h-4.5 w-4.5" />
                </IconButton>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 bg-gradient-to-r from-navy-50/80 via-white to-logo-blue-50 px-5 py-3.5 sm:px-6">
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Add row to ${title}`}
          onClick={addRow}
          disabled={busy}
        >
          <IconPlus className="h-4 w-4 text-logo-blue-600" /> Add row
        </Button>
        <span className="hidden text-xs text-slate-400 md:inline">
          This list saves separately.
        </span>
        <span className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Discard ${title} changes`}
            onClick={discard}
            disabled={!dirty || busy}
          >
            Discard
          </Button>
          <Button
            variant="gold"
            size="sm"
            aria-label={`Save ${title}`}
            onClick={save}
            loading={busy}
            disabled={!dirty}
          >
            {!busy && <IconCheck className="h-4 w-4" />}
            {busy ? "Saving…" : "Save list"}
          </Button>
        </span>
      </div>
    </Card>
  );
}
