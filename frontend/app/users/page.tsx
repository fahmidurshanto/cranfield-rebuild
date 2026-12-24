"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import { getUser } from "@/lib/auth";
import {
  apiFetch, ghostBtn, inputClass, labelClass, primaryBtn, type ApiEnvelope, type UserRecord,
} from "@/lib/api";

const emptyForm = {
  FirstName: "", LastName: "", DisplayName: "", Email: "", Phone: "",
  NameOfCompany: "", Password: "", Active: true,
};

export default function UsersPage() {
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const fetchUsers = useCallback(async (kw: string) => {
    const q = new URLSearchParams({ size: "100" });
    if (kw.trim()) q.set("keyword", kw.trim());
    const data = await apiFetch<ApiEnvelope<UserRecord[]>>(`/user/get?${q.toString()}`);
    return { users: data.Data || [], total: data.TotalCount ?? (data.Data || []).length };
  }, []);

  const load = useCallback((kw: string) => {
    setLoading(true);
    setError("");
    return fetchUsers(kw)
      .then(({ users, total }) => { setUsers(users); setTotal(total); })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load users"))
      .finally(() => setLoading(false));
  }, [fetchUsers]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetchUsers("")
      .then(({ users, total }) => {
        if (cancelled) return;
        setUsers(users);
        setTotal(total);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load users");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isAdmin, fetchUsers]);

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = { ...form };
      if (!payload.Password) delete payload.Password;
      if (!payload.DisplayName) delete payload.DisplayName;
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/createCustomer", { method: "POST", body: payload });
      setNotice(`Customer created: ${data.Data.DisplayName} (${data.Data.Email})`);
      setForm(emptyForm);
      setShowCreate(false);
      await load(keyword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <Shell title="Users">
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
          <p className="font-semibold text-slate-900">Admins only</p>
          <p className="mt-2">
            Customer accounts can view their own profile and documents.
          </p>
          <div className="mt-4 flex gap-3">
            {me?.id && (
              <Link href={`/users/${me.id}`} className={primaryBtn}>My profile</Link>
            )}
            <Link href="/documents" className={ghostBtn}>My documents</Link>
          </div>
        </section>
      </Shell>
    );
  }

  return (
    <Shell title="Users">
      <div className="flex flex-wrap items-center gap-3">
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => { e.preventDefault(); void load(keyword); }}
        >
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Search name, email, phone or company…"
            className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <button type="submit" className={ghostBtn}>Search</button>
          {keyword && (
            <button
              type="button"
              className={ghostBtn}
              onClick={() => { setKeyword(""); void load(""); }}
            >
              Clear
            </button>
          )}
        </form>
        <button type="button" className={primaryBtn} onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? "Close" : "New customer"}
        </button>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p>}

      {showCreate && (
        <form onSubmit={createCustomer} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">Create customer</h2>
          <p className="mt-1 text-sm text-slate-500">
            Stored in the existing users collection with the same fields and roles as before.
            Leave password blank to let the customer set it through activation later.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["FirstName", "First name", "text", true],
                ["LastName", "Last name", "text", true],
                ["DisplayName", "Display name (optional)", "text", false],
                ["Email", "Email", "email", true],
                ["Phone", "Phone", "tel", false],
                ["NameOfCompany", "Company", "text", false],
                ["Password", "Initial password (optional, min 8)", "password", false],
              ] as const
            ).map(([key, label, type, required]) => (
              <div key={key}>
                <label className={labelClass} htmlFor={`create-${key}`}>{label}</label>
                <input
                  id={`create-${key}`}
                  type={type}
                  required={required}
                  value={String(form[key])}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className={inputClass}
                />
              </div>
            ))}
            <label className="flex items-center gap-2 pt-7 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.Active}
                onChange={(e) => setForm({ ...form, Active: e.target.checked })}
                className="h-4 w-4"
              />
              Active (can sign in)
            </label>
          </div>
          <button type="submit" disabled={busy} className={`${primaryBtn} mt-5`}>
            {busy ? "Creating…" : "Create customer"}
          </button>
        </form>
      )}

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm text-slate-500">
          {loading ? "Loading customers…" : `${total} customer${total === 1 ? "" : "s"}`}
        </div>
        {!loading && users.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            No customers found{keyword ? ` for “${keyword}”` : ""}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">Phone</th>
                  <th className="px-5 py-3 font-semibold">Company</th>
                  <th className="px-5 py-3 font-semibold">Roles</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.ItemId} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <Link href={`/users/${u.ItemId}`} className="font-semibold text-blue-700 hover:underline">
                        {u.DisplayName || `${u.FirstName || ""} ${u.LastName || ""}`.trim() || "—"}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{u.Email || "—"}</td>
                    <td className="px-5 py-3 text-slate-600">{u.Phone || "—"}</td>
                    <td className="px-5 py-3 text-slate-600">{u.NameOfCompany || "—"}</td>
                    <td className="px-5 py-3 text-slate-600">{(u.Roles || []).join(", ") || "—"}</td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${u.Active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        {u.Active ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Shell>
  );
}
