"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Shell from "@/components/Shell";
import { getUser } from "@/lib/auth";
import {
  apiFetch, ghostBtn, inputClass, labelClass, primaryBtn,
  type ApiEnvelope, type PropertyItem, type UserRecord,
} from "@/lib/api";

const CORE_FIELDS = [
  ["FirstName", "First name", "text"],
  ["LastName", "Last name", "text"],
  ["DisplayName", "Display name", "text"],
  ["Email", "Email", "email"],
  ["Phone", "Phone", "tel"],
  ["DateOfBirth", "Date of birth", "date"],
  ["NRIC", "NRIC", "text"],
  ["NameOfCompany", "Company", "text"],
  ["Address", "Address", "text"],
  ["Nationality", "Nationality", "text"],
] as const;

const TRUST_FIELDS = [
  ["CBC", "CBC"], ["Finance", "Finance"], ["CapitalGainTax", "Capital gain tax"],
  ["StampFees", "Stamp fees"], ["AntiMoneyLaundering", "Anti money laundering"],
  ["Abritration", "Abritration"], ["SecurityDeposit", "Security deposit"],
  ["OffStoreFees", "Off store fees"], ["ReleaseForm", "Release form"],
  ["ConveyanceFee", "Conveyance fee"], ["AuditingReport", "Auditing report"],
  ["Cessation", "Cessation"], ["OrientalTravel", "Oriental travel"],
  ["VivaLeConciergeClub", "Viva Le Concierge Club"], ["Nixdax", "Nixdax"],
] as const;

const LISTS = [
  ["FinancialSummaryList", "Financial summary"],
  ["ServiceAnalysisList", "Service analysis"],
  ["PrimaryEntityList", "Primary entity"],
  ["ThirdPartyEntityList", "Third party entity"],
] as const;

function EmbeddedList({ title, items }: { title: string; items?: PropertyItem[] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="font-semibold">{title}</h3>
      {!items?.length ? (
        <p className="mt-2 text-sm text-slate-500">No entries.</p>
      ) : (
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="py-1 pr-3 font-semibold">Field</th>
              <th className="py-1 pr-3 font-semibold">Amount</th>
              <th className="py-1 font-semibold">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item, i) => (
              <tr key={String(item._id || i)}>
                <td className="py-2 pr-3">{item.FieldName || "—"}</td>
                <td className="py-2 pr-3 text-slate-600">{item.FieldAmount || "—"}</td>
                <td className="py-2 text-slate-600">{item.IsActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-3 text-xs text-slate-400">
        Existing embedded data is shown read-only in this phase and is preserved untouched on save.
      </p>
    </section>
  );
}

export default function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const isSelf = me?.id === id;
  const [user, setUser] = useState<UserRecord | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    apiFetch<ApiEnvelope<UserRecord>>(`/user/getById/${id}`)
      .then((data) => {
        const u = data.Data as UserRecord;
        setUser(u);
        const next: Record<string, string | boolean> = {};
        for (const [key] of [...CORE_FIELDS, ...TRUST_FIELDS]) {
          let v: string | boolean = (u[key] as string | boolean | null | undefined) ?? "";
          if (key === "DateOfBirth" && v) v = String(v).slice(0, 10);
          next[key] = v;
        }
        next.Active = Boolean(u.Active);
        setForm(next);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load user"))
      .finally(() => setLoading(false));
  }, [id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = { ItemId: id };
      for (const [key] of CORE_FIELDS) payload[key] = form[key] ?? "";
      if (isAdmin) {
        for (const [key] of TRUST_FIELDS) {
          payload[key] = key === "Finance"
            ? (form[key] === "" ? null : Number(form[key]))
            : (form[key] ?? "");
        }
        payload.Active = Boolean(form.Active);
      }
      if (password) payload.Password = password;
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/update", { method: "POST", body: payload });
      setUser(data.Data);
      setPassword("");
      setNotice("Saved. Embedded and unknown existing fields were preserved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete ${user?.DisplayName || user?.Email}? This removes the user record. Documents are not deleted automatically.`)) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch("/user/delete", { method: "POST", body: { ItemId: id } });
      router.replace("/users");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      setBusy(false);
    }
  }

  const title = loading ? "User" : (user?.DisplayName || user?.Email || "User");

  return (
    <Shell title={title}>
      <div className="flex flex-wrap items-center gap-3">
        <Link href={isAdmin ? "/users" : "/documents"} className={ghostBtn}>
          ← {isAdmin ? "Back to users" : "Back to documents"}
        </Link>
        {user && (
          <>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${user.Active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
              {user.Active ? "Active" : "Inactive"}
            </span>
            <span className="text-sm text-slate-500">{(user.Roles || []).join(", ")}</span>
            <Link href={`/documents?userId=${id}`} className={ghostBtn}>Documents</Link>
          </>
        )}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
      {loading && <p className="mt-6 text-sm text-slate-500">Loading…</p>}

      {user && (
        <>
          <form onSubmit={save} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-semibold">{isSelf && !isAdmin ? "My profile" : "Customer details"}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CORE_FIELDS.map(([key, label, type]) => (
                <div key={key}>
                  <label className={labelClass} htmlFor={`f-${key}`}>{label}</label>
                  <input
                    id={`f-${key}`}
                    type={type}
                    value={String(form[key] ?? "")}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className={inputClass}
                  />
                </div>
              ))}
              <div>
                <label className={labelClass} htmlFor="f-password">
                  New password (leave blank to keep current)
                </label>
                <input
                  id="f-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
              {isAdmin && (
                <label className="flex items-center gap-2 pt-7 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(form.Active)}
                    onChange={(e) => setForm({ ...form, Active: e.target.checked })}
                    className="h-4 w-4"
                  />
                  Active (can sign in)
                </label>
              )}
            </div>

            <h3 className="mt-8 font-semibold">Trust &amp; finance fields</h3>
            {!isAdmin && (
              <p className="mt-1 text-sm text-slate-500">Managed by your Cranfield administrator.</p>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TRUST_FIELDS.map(([key, label]) => (
                <div key={key}>
                  <label className={labelClass} htmlFor={`f-${key}`}>{label}</label>
                  <input
                    id={`f-${key}`}
                    type={key === "Finance" ? "number" : "text"}
                    value={String(form[key] ?? "")}
                    disabled={!isAdmin}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button type="submit" disabled={busy} className={primaryBtn}>
                {busy ? "Saving…" : "Save changes"}
              </button>
              {isAdmin && !isSelf && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={remove}
                  className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  Delete user
                </button>
              )}
            </div>
          </form>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {LISTS.map(([key, label]) => (
              <EmbeddedList key={key} title={label} items={user[key] as PropertyItem[] | undefined} />
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}
