"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Shell from "@/components/Shell";
import { getUser } from "@/lib/auth";
import {
  apiFetch, downloadFile, formatBytes, ghostBtn, inputClass, labelClass,
  primaryBtn, type ApiEnvelope, type FileRecord, type UserRecord,
} from "@/lib/api";

function DocumentsInner() {
  const params = useSearchParams();
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [filterUser, setFilterUser] = useState(params.get("userId") || "");
  const [uploadUser, setUploadUser] = useState(params.get("userId") || "");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const fetchFiles = useCallback(async (userId: string) => {
    const q = new URLSearchParams({ size: "100" });
    if (isAdmin && userId) q.set("userId", userId);
    const data = await apiFetch<ApiEnvelope<FileRecord[]>>(`/storage/getFiles?${q.toString()}`);
    return data.Data || [];
  }, [isAdmin]);

  const load = useCallback((userId: string) => {
    setLoading(true);
    setError("");
    return fetchFiles(userId)
      .then((rows) => setFiles(rows))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load documents"))
      .finally(() => setLoading(false));
  }, [fetchFiles]);

  useEffect(() => {
    let cancelled = false;
    fetchFiles(filterUser)
      .then((rows) => { if (!cancelled) setFiles(rows); })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load documents");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    if (isAdmin) {
      apiFetch<ApiEnvelope<UserRecord[]>>("/user/get?size=100")
        .then((data) => setUsers(data.Data || []))
        .catch(() => undefined);
    }
    return () => { cancelled = true; };
    // Initial load only; filter changes reload explicitly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) {
      setError("Choose a file first");
      return;
    }
    if (isAdmin && !uploadUser) {
      setError("Select the customer this document belongs to");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("customerId", isAdmin ? uploadUser : (me?.id || ""));
      form.append("file", file);
      const data = await apiFetch<ApiEnvelope<FileRecord>>("/storage/uploadFile", { method: "POST", body: form });
      setNotice(`Uploaded ${data.Data.FileName}`);
      if (fileInput.current) fileInput.current.value = "";
      await load(filterUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(file: FileRecord) {
    if (!window.confirm(`Delete ${file.FileName}? The file and its record will be removed.`)) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/storage/deleteFile/${file.ItemId}`, { method: "DELETE" });
      setNotice(`Deleted ${file.FileName}`);
      await load(filterUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function download(file: FileRecord) {
    setError("");
    try {
      await downloadFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  }

  const ownerLabel = (f: FileRecord) => {
    const owners = (f.Owners || []).filter((o) => o.ItemId !== me?.id || !isAdmin);
    const shown = owners.length ? owners : (f.Owners || []);
    return shown.map((o) => o.DisplayName || o.Email).filter(Boolean).join(", ") || "—";
  };

  return (
    <Shell title="Documents">
      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p>}

      <form onSubmit={upload} className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">Upload document</h2>
        <p className="mt-1 text-sm text-slate-500">
          PDF, image, Office, txt or csv, up to 10 MB.
          {isAdmin ? " The selected customer will see it in their portal." : " It will be stored under your account."}
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {isAdmin && (
            <div>
              <label className={labelClass} htmlFor="upload-user">Customer</label>
              <select
                id="upload-user"
                value={uploadUser}
                onChange={(e) => setUploadUser(e.target.value)}
                className={inputClass}
                required
              >
                <option value="">Select customer…</option>
                {users.map((u) => (
                  <option key={u.ItemId} value={u.ItemId}>
                    {u.DisplayName || u.Email} ({u.Email})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className={labelClass} htmlFor="upload-file">File</label>
            <input
              id="upload-file"
              ref={fileInput}
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt,.csv"
              className={inputClass}
            />
          </div>
        </div>
        <button type="submit" disabled={busy} className={`${primaryBtn} mt-5`}>
          {busy ? "Working…" : "Upload"}
        </button>
      </form>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
          <span className="text-sm text-slate-500">
            {loading ? "Loading documents…" : `${files.length} document${files.length === 1 ? "" : "s"}`}
          </span>
          {isAdmin && (
            <select
              aria-label="Filter by customer"
              value={filterUser}
              onChange={(e) => { setFilterUser(e.target.value); void load(e.target.value); }}
              className="ml-auto rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All customers</option>
              {users.map((u) => (
                <option key={u.ItemId} value={u.ItemId}>
                  {u.DisplayName || u.Email}
                </option>
              ))}
            </select>
          )}
        </div>
        {!loading && files.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            No documents yet. Upload the first one above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">File</th>
                  <th className="px-5 py-3 font-semibold">Size</th>
                  {isAdmin && <th className="px-5 py-3 font-semibold">Customer</th>}
                  <th className="px-5 py-3 font-semibold">Uploaded</th>
                  <th className="px-5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {files.map((f) => (
                  <tr key={f.ItemId} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium">{f.FileName}</td>
                    <td className="px-5 py-3 text-slate-600">{formatBytes(f.FileSize)}</td>
                    {isAdmin && <td className="px-5 py-3 text-slate-600">{ownerLabel(f)}</td>}
                    <td className="px-5 py-3 text-slate-600">
                      {f.createdAt ? new Date(f.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex gap-2">
                        <button type="button" className={ghostBtn} onClick={() => download(f)}>
                          Download
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => remove(f)}
                          className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </div>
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

export default function DocumentsPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-slate-500">Loading…</main>}>
      <DocumentsInner />
    </Suspense>
  );
}
