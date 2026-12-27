"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import { cn } from "@/lib/cn";
import { getUser } from "@/lib/auth";
import {
  apiFetch,
  downloadFile,
  formatBytes,
  type ApiEnvelope,
  type FileRecord,
  type UserRecord,
} from "@/lib/api";
import {
  Alert,
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  IconDownload,
  IconFile,
  IconFolder,
  IconTrash,
  IconUpload,
  IconX,
  PageHeader,
  PageSkeleton,
  Pager,
  Select,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
  Thead,
  Tr,
  useToast,
} from "@/components/ui";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt,.csv";

function fileTone(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if (ext === "pdf") return "bg-gold-100 text-gold-700";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "bg-navy-100 text-navy-700";
  if (["xls", "xlsx", "csv"].includes(ext)) return "bg-navy-50 text-navy-600";
  if (["doc", "docx"].includes(ext)) return "bg-gold-200/70 text-gold-700";
  return "bg-slate-100 text-slate-600";
}

function FileTypeBadge({ fileName }: { fileName: string }) {
  const ext = (fileName.split(".").pop() || "file").slice(0, 4).toUpperCase();
  return (
    <span
      className={cn(
        "relative flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl",
        fileTone(fileName),
      )}
      aria-hidden="true"
    >
      <IconFile className="h-5 w-5" />
      <span className="mt-0.5 text-[8px] leading-none font-black tracking-wider">{ext}</span>
    </span>
  );
}

function DocumentsInner() {
  const params = useSearchParams();
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const { toast } = useToast();
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [filterUser, setFilterUser] = useState(params.get("userId") || "");
  const [uploadUser, setUploadUser] = useState(params.get("userId") || "");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState("");
  const [pendingDelete, setPendingDelete] = useState<FileRecord | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  // Phase 3D server pagination: page/limit to the API, customer filter
  // stays server-side, TotalCount/TotalPages exact.
  const fetchFiles = useCallback(
    async (userId: string, pageNo: number, limit: number) => {
      const q = new URLSearchParams({ page: String(pageNo), limit: String(limit) });
      if (isAdmin && userId) q.set("userId", userId);
      const data = await apiFetch<ApiEnvelope<FileRecord[]>>(`/storage/getFiles?${q.toString()}`);
      return {
        rows: data.Data || [],
        total: data.TotalCount ?? (data.Data || []).length,
        page: data.Page ?? pageNo,
        totalPages: data.TotalPages ?? 0,
      };
    },
    [isAdmin],
  );

  const applyFiles = useCallback(
    (result: { rows: FileRecord[]; total: number; page: number; totalPages: number }) => {
      setFiles(result.rows);
      setTotal(result.total);
      setPage(result.page);
      setTotalPages(result.totalPages);
    },
    [],
  );

  const load = useCallback(
    (userId: string, pageNo = 1, limit = pageSize) => {
      setLoading(true);
      setError("");
      return fetchFiles(userId, pageNo, limit)
        .then(applyFiles)
        .catch((err) => setError(err instanceof Error ? err.message : "Failed to load documents"))
        .finally(() => setLoading(false));
    },
    [fetchFiles, applyFiles, pageSize],
  );

  useEffect(() => {
    let cancelled = false;
    fetchFiles(filterUser, 1, 20)
      .then((result) => {
        if (!cancelled) applyFiles(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load documents");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    if (isAdmin) {
      // Upload/filter dropdown needs every customer: walk the paginated
      // API (100 per request) instead of silently capping at 100.
      (async () => {
        const all: UserRecord[] = [];
        let pageNo = 1;
        let pages = 1;
        while (pageNo <= pages) {
          const data = await apiFetch<ApiEnvelope<UserRecord[]>>(
            `/user/get?page=${pageNo}&limit=100`,
          );
          all.push(...(data.Data || []));
          pages = data.TotalPages ?? 1;
          pageNo += 1;
        }
        if (!cancelled) setUsers(all);
      })().catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
    // Initial load only; filter changes reload explicitly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickFile(file: File | null) {
    setSelectedFile(file);
    if (file) setError("");
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError("Choose a file first");
      return;
    }
    if (isAdmin && !uploadUser) {
      setError("Select the customer this document belongs to");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("customerId", isAdmin ? uploadUser : me?.id || "");
      form.append("file", selectedFile);
      const data = await apiFetch<ApiEnvelope<FileRecord>>("/storage/uploadFile", {
        method: "POST",
        body: form,
      });
      toast("success", `Uploaded ${data.Data.FileName}`);
      pickFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await load(filterUser, 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!pendingDelete) return;
    const file = pendingDelete;
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/storage/deleteFile/${file.ItemId}`, { method: "DELETE" });
      setPendingDelete(null);
      toast("success", `Deleted ${file.FileName}`);
      await load(filterUser, files.length === 1 && page > 1 ? page - 1 : page);
    } catch (err) {
      setPendingDelete(null);
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function download(file: FileRecord) {
    setError("");
    setDownloadingId(file.ItemId);
    try {
      await downloadFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadingId("");
    }
  }

  const ownerOf = (f: FileRecord) => {
    const owners = (f.Owners || []).filter((o) => o.ItemId !== me?.id || !isAdmin);
    const shown = owners.length ? owners : f.Owners || [];
    return shown[0] || null;
  };

  const totalSize = files.reduce((sum, f) => sum + (f.FileSize || 0), 0);

  return (
    <AppShell
      compactHero
      hero={
        <PageHeader
          tone="hero"
          eyebrow="Documents"
          title={isAdmin ? "Documents" : "My documents"}
          description={
            isAdmin
              ? "Customer documents on the existing file records."
              : "Your documents. You can upload, view, download and delete your own documents here."
          }
        />
      }
    >
      <div className="stagger space-y-6">

        {error && <Alert>{error}</Alert>}

        {/* Old Angular behaviour restored 2026-12-27: customers upload
            their own documents; admins pick the customer. */}
        <Card className="overflow-hidden">
          <div className="flex items-stretch gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <span aria-hidden="true" className="w-1 shrink-0 rounded-full bg-gradient-to-b from-gold-300 to-gold-500" />
            <div>
            <h2 className="font-display text-[17px] font-bold tracking-tight text-navy-950">Upload document</h2>
            <p className="mt-0.5 text-[13px] text-slate-500">
              PDF, image, Office, txt or csv, up to 10 MB.
              {isAdmin
                ? " The selected customer will see it in their portal."
                : " It will be added to your documents."}
            </p>
            </div>
          </div>
          <form onSubmit={upload} className="space-y-4 px-5 py-5 sm:px-6">
            <div className={cn("grid gap-4", isAdmin && "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
              {isAdmin && (
                <Field label="Customer" htmlFor="upload-user">
                  <Select
                    id="upload-user"
                    value={uploadUser}
                    onChange={(e) => setUploadUser(e.target.value)}
                    required
                  >
                    <option value="">Select customer…</option>
                    {users.map((u) => (
                      <option key={u.ItemId} value={u.ItemId}>
                        {u.DisplayName || u.Email} ({u.Email})
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <div>
                <span className="mb-1.5 block text-[13px] font-semibold text-navy-900">File</span>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Choose a file or drop it here"
                  onClick={() => fileInput.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInput.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    pickFile(e.dataTransfer.files?.[0] || null);
                  }}
                  className={cn(
                    "flex min-h-[74px] cursor-pointer items-center gap-3.5 rounded-2xl border-2 border-dashed px-4 py-3 transition-all duration-200",
                    dragging
                      ? "scale-[1.01] border-gold-500 bg-gold-100/70"
                      : "border-gold-300/80 bg-gold-100/30 hover:border-gold-500 hover:bg-gold-100/50",
                  )}
                >
                  {selectedFile ? (
                    <>
                      <FileTypeBadge fileName={selectedFile.name} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">
                          {selectedFile.name}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {formatBytes(selectedFile.size)} · ready to upload
                        </span>
                      </span>
                      <button
                        type="button"
                        aria-label="Remove selected file"
                        onClick={(e) => {
                          e.stopPropagation();
                          pickFile(null);
                          if (fileInput.current) fileInput.current.value = "";
                        }}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white hover:text-red-600"
                      >
                        <IconX className="h-4.5 w-4.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-700 shadow-sm">
                        <IconUpload className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-800">
                          Drop a file here, or <span className="font-semibold text-gold-700 underline underline-offset-2">browse</span>
                        </span>
                        <span className="block text-xs text-slate-500">
                          Maximum 10 MB per document
                        </span>
                      </span>
                    </>
                  )}
                </div>
                <input
                  id="upload-file"
                  ref={fileInput}
                  type="file"
                  accept={ACCEPT}
                  className="sr-only"
                  aria-label="Choose file"
                  onChange={(e) => pickFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="gold" loading={busy} disabled={!selectedFile} size="lg">
                {!busy && <IconUpload className="h-4.5 w-4.5" />}
                {busy ? "Uploading…" : "Upload document"}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <span aria-hidden="true" className="w-1 shrink-0 self-stretch rounded-full bg-gradient-to-b from-gold-300 to-gold-500" />
            <div>
              <h2 className="font-display text-[17px] font-bold tracking-tight text-navy-950">
                {isAdmin ? "All documents" : "Your documents"}
              </h2>
              <p className="mt-0.5 text-[13px] text-slate-500" aria-live="polite">
                {loading
                  ? "Loading documents…"
                  : `${total} document${total === 1 ? "" : "s"} · ${formatBytes(totalSize)} on this page`}
              </p>
            </div>
            {isAdmin && (
              <div className="ml-auto w-full sm:w-64">
                <Select
                  aria-label="Filter by customer"
                  value={filterUser}
                  onChange={(e) => {
                    setFilterUser(e.target.value);
                    void load(e.target.value);
                  }}
                >
                  <option value="">All customers</option>
                  {users.map((u) => (
                    <option key={u.ItemId} value={u.ItemId}>
                      {u.DisplayName || u.Email}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          {loading ? (
            <TableSkeleton rows={4} cols={4} />
          ) : files.length === 0 ? (
            <EmptyState
              icon={<IconFolder className="h-7 w-7" />}
              title="No documents yet"
              description={
                isAdmin
                  ? filterUser
                    ? "This customer has no documents on record. Upload one above."
                    : "Upload the first document above and it will appear here."
                  : "Upload your first document above and it will appear here."
              }
            />
          ) : (
            <TableWrap tableClassName="min-w-[400px] lg:min-w-[640px]">
              <Thead>
                <Th>File</Th>
                <Th className="hidden sm:table-cell">Size</Th>
                {isAdmin && <Th className="hidden md:table-cell">Customer</Th>}
                <Th className="hidden lg:table-cell">Uploaded</Th>
                <Th className="text-right">Actions</Th>
              </Thead>
              <tbody>
                {files.map((f) => {
                  const owner = ownerOf(f);
                  return (
                    <Tr key={f.ItemId}>
                      <Td>
                        <span className="flex items-center gap-3.5">
                          <FileTypeBadge fileName={f.FileName} />
                          <span className="min-w-0">
                            <span className="block max-w-56 truncate font-semibold text-navy-950 sm:max-w-xs">
                              {f.FileName}
                            </span>
                            <span className="block text-xs text-slate-500 sm:hidden">
                              {formatBytes(f.FileSize)}
                              {f.createdAt
                                ? ` · ${new Date(f.createdAt).toLocaleDateString()}`
                                : ""}
                            </span>
                          </span>
                        </span>
                      </Td>
                      <Td className="hidden text-slate-600 tabular-nums sm:table-cell">
                        {formatBytes(f.FileSize)}
                      </Td>
                      {isAdmin && (
                        <Td className="hidden md:table-cell">
                          {owner ? (
                            <span className="flex items-center gap-2.5">
                              <Avatar name={owner.DisplayName} email={owner.Email} size="sm" />
                              <span className="max-w-40 truncate font-medium text-navy-900">
                                {owner.DisplayName || owner.Email}
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </Td>
                      )}
                      <Td className="hidden text-slate-600 lg:table-cell">
                        {f.createdAt
                          ? new Date(f.createdAt).toLocaleDateString(undefined, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </Td>
                      <Td className="text-right">
                        <span className="inline-flex gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={downloadingId === f.ItemId}
                            onClick={() => download(f)}
                            aria-label={`Download ${f.FileName}`}
                          >
                            {downloadingId !== f.ItemId && <IconDownload className="h-4 w-4 text-gold-600" />}
                            <span className="hidden sm:inline">Download</span>
                          </Button>
                          <Button
                            variant="dangerGhost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setPendingDelete(f)}
                            aria-label={`Delete ${f.FileName}`}
                          >
                            <IconTrash className="h-4 w-4" />
                            <span className="hidden sm:inline">Delete</span>
                          </Button>
                        </span>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
          {!loading && files.length > 0 && (
            <Pager
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={pageSize}
              itemCount={files.length}
              loading={loading}
              onPageChange={(next) => void load(filterUser, next)}
              onPageSizeChange={(size) => {
                setPageSize(size);
                void load(filterUser, 1, size);
              }}
            />
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete document?"
        message={`Delete ${pendingDelete?.FileName || "this document"}? The file and its record will be removed.`}
        confirmLabel="Delete document"
        busy={busy}
        onConfirm={remove}
        onClose={() => !busy && setPendingDelete(null)}
      />
    </AppShell>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
          <PageSkeleton />
        </main>
      }
    >
      <DocumentsInner />
    </Suspense>
  );
}
