"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PropertyItem } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Badge } from "./badge";
import { Button, IconButton } from "./button";
import { Card, CardHeader } from "./card";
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

export interface EmbeddedListEditorProps {
  title: string;
  description?: string;
  kind: EmbeddedListKind;
  items?: PropertyItem[];
  editable: boolean;
  onSave?: (rows: PropertyItem[]) => Promise<void>;
}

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
          active ? "bg-gold-500 hover:bg-gold-400" : "bg-slate-300 hover:bg-slate-400",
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
          active ? "text-gold-700" : "text-slate-500",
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
}: EmbeddedListEditorProps) {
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

  const headerAction = (
    <span className="flex items-center gap-2">
      {editable && dirty && <Badge tone="gold">Unsaved changes</Badge>}
      <Badge tone="slate">
        {rows.length} {rows.length === 1 ? "entry" : "entries"}
      </Badge>
    </span>
  );

  if (!editable) {
    return (
      <Card className="overflow-hidden">
        <CardHeader title={title} description={description} action={headerAction} />
        {!rows.length ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">No entries recorded.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row, i) => (
              <li
                key={String(row._id || i)}
                className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-gold-100/40 sm:px-6"
              >
                <span className="min-w-0 truncate text-sm font-medium text-slate-900">
                  {row.FieldName || "—"}
                </span>
                {kind === "entity" ? (
                  <Badge tone={row.IsActive ? "green" : "slate"} dot>
                    {row.IsActive ? "Active" : "Inactive"}
                  </Badge>
                ) : (
                  <span className="shrink-0 text-sm text-slate-600 tabular-nums">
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
    <Card className="overflow-hidden">
      <CardHeader title={title} description={description} action={headerAction} />

      {error && (
        <div className="px-5 pt-4 sm:px-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {!rows.length ? (
        <div className="mx-5 my-5 rounded-2xl border border-dashed border-gold-300 bg-gold-100/40 px-5 py-8 text-center sm:mx-6">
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
              "hidden gap-2.5 px-5 pt-4 pb-1 text-[11px] font-bold tracking-[0.12em] text-gold-700 uppercase sm:grid sm:px-6",
              rowGrid,
            )}
          >
            <span>Field name</span>
            <span>{kind === "entity" ? "Status" : valueLabel}</span>
            <span className="w-10" />
          </div>
          <div className="space-y-2.5 px-5 py-3 sm:px-6">
            {rows.map((row, i) => (
              <div key={String(row._id || `new-${i}`)} className={cn("grid items-center gap-2.5", rowGrid)}>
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

      <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 bg-navy-50/50 px-5 py-3.5 sm:px-6">
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Add row to ${title}`}
          onClick={addRow}
          disabled={busy}
        >
          <IconPlus className="h-4 w-4 text-gold-600" /> Add row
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
