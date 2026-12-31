"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import { cn } from "@/lib/cn";
import { getUser } from "@/lib/auth";
import {
  apiFetch,
  downloadFile,
  formatBytes,
  type ApiEnvelope,
  type FileRecord,
} from "@/lib/api";
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  IconDownload,
  IconFile,
  IconFolder,
  IconTrash,
  IconUpload,
  IconX,
  PageHeader,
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

export default function UserDocumentsPage() {
  const params = useParams<{ id: string }>();
  const ownerId = params.id;
  const { toast } = useToast();
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState("");
  const [pendingDelete, setPendingDelete] = useState<FileRecord | null>(null);
  // Document view limit (2026-12-31): admin sets how many times the
  // customer may view/download each document; null = unlimited.
  const [isAdmin] = useState(() => (getUser()?.Roles || []).includes("admin"));
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>({});
  const [savingLimitId, setSavingLimitId] = useState("");
  const [uploadLimit, setUploadLimit] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  // Per-user documents only (old flow): every file for this customer on
  // one page, walking the paginated API so nothing caps at 100.
  const fetchAll = useCallback(async () => {
    const all: FileRecord[] = [];
    let pageNo = 1;
    let pages = 1;
    let count = 0;
    while (pageNo <= pages) {
      const data = await apiFetch<ApiEnvelope<FileRecord[]>>(
        `/storage/getFiles?userId=${encodeURIComponent(ownerId)}&page=${pageNo}&limit=100`,
      );
      all.push(...(data.Data || []));
      count = data.TotalCount ?? all.length;
      pages = data.TotalPages ?? 1;
      pageNo += 1;
    }
    return { rows: all, count };
  }, [ownerId]);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    return fetchAll()
      .then(({ rows, count }) => {
        setFiles(rows);
        setTotal(count);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load documents"),
      )
      .finally(() => setLoading(false));
  }, [fetchAll]);

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then(({ rows, count }) => {
        if (cancelled) return;
        setFiles(rows);
        setTotal(count);
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Failed to load documents");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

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
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("customerId", ownerId);
      form.append("file", selectedFile);
      const data = await apiFetch<ApiEnvelope<FileRecord>>("/storage/uploadFile", {
        method: "POST",
        body: form,
      });
      if (isAdmin && uploadLimit.trim() !== "") {
        const limit = Number(uploadLimit);
        if (Number.isInteger(limit) && limit >= 0) {
          await apiFetch(`/storage/${data.Data.ItemId}/view-limit`, {
            method: "PATCH",
            body: JSON.stringify({ viewLimit: limit }),
          }).catch(() => undefined);
        }
        setUploadLimit("");
      }
      toast("success", `Uploaded ${data.Data.FileName}`);
      pickFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await load();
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
      await load();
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
      // Refresh so the remaining-views count updates immediately.
      load().catch(() => undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadingId("");
    }
  }

  async function saveLimit(file: FileRecord, viewLimit: number | null, resetCount = false) {
    setSavingLimitId(file.ItemId);
    setError("");
    try {
      await apiFetch(`/storage/${file.ItemId}/view-limit`, {
        method: "PATCH",
        body: JSON.stringify({ viewLimit, resetCount }),
      });
      toast(
        "success",
        viewLimit === null
          ? `${file.FileName}: unlimited views`
          : `${file.FileName}: customer can view ${viewLimit} time${viewLimit === 1 ? "" : "s"}`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save view limit");
    } finally {
      setSavingLimitId("");
    }
  }

  const totalSize = files.reduce((sum, f) => sum + (f.FileSize || 0), 0);

  return (
    <AppShell
      compactHero
      hero={
        <PageHeader
          tone="hero"
          eyebrow="Documents"
          title="Documents"
          description="Documents on the existing file records."
          actions={
            <ButtonLink href={`/users/${ownerId}`} variant="secondary">
              Back to customer
            </ButtonLink>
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
            <span aria-hidden="true" className="w-1 shrink-0 rounded-full bg-gradient-to-b from-logo-blue-400 via-logo-blue-600 to-gold-500" />
            <div>
            <h2 className="font-display text-[17px] font-bold tracking-tight text-navy-950">Upload document</h2>
            <p className="mt-0.5 text-[13px] text-slate-500">
              PDF, image, Office, txt or csv, up to 10 MB.

            </p>
            </div>
          </div>
          <form onSubmit={upload} className="space-y-4 px-5 py-5 sm:px-6">
            <div>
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
                      ? "scale-[1.01] border-logo-blue-500 bg-logo-blue-100/70"
                      : "border-logo-blue-300/80 bg-logo-blue-50/60 hover:border-logo-blue-500 hover:bg-logo-blue-50",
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
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-logo-blue-50 text-logo-blue-700 shadow-sm ring-1 ring-logo-blue-100 ring-inset">
                        <IconUpload className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-800">
                          Drop a file here, or <span className="font-semibold text-logo-blue-700 underline underline-offset-2">browse</span>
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
            {isAdmin && (
              <label className="block max-w-xs">
                <span className="mb-1.5 block text-[13px] font-semibold text-navy-900">
                  Customer view limit (optional)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={uploadLimit}
                  onChange={(e) => setUploadLimit(e.target.value)}
                  placeholder="Leave empty for unlimited"
                  className="w-full rounded-xl border border-logo-blue-200 bg-white px-3.5 py-2.5 text-sm text-navy-950 outline-none focus:border-logo-blue-500 focus:ring-2 focus:ring-logo-blue-100"
                />
                <span className="mt-1 block text-xs text-slate-500">
                  How many times the customer may view/download this document.
                </span>
              </label>
            )}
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
            <span aria-hidden="true" className="w-1 shrink-0 self-stretch rounded-full bg-gradient-to-b from-logo-blue-400 via-logo-blue-600 to-gold-500" />
            <div>
              <h2 className="font-display text-[17px] font-bold tracking-tight text-navy-950">
                Documents
              </h2>
              <p className="mt-0.5 text-[13px] text-slate-500" aria-live="polite">
                {loading
                  ? "Loading documents…"
                  : `${total} document${total === 1 ? "" : "s"} · ${formatBytes(totalSize)}`}
              </p>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={4} cols={4} />
          ) : files.length === 0 ? (
            <EmptyState
              icon={<IconFolder className="h-7 w-7" />}
              title="No documents yet"
description="No documents on record. Upload one above."
            />
          ) : (
            <TableWrap tableClassName="min-w-[340px] lg:min-w-[860px]">
              <Thead>
                <Th>File</Th>
                <Th className="hidden sm:table-cell">Size</Th>
                <Th className="hidden lg:table-cell">Uploaded</Th>
                <Th className="hidden md:table-cell">Customer views</Th>
                <Th className="text-right">Actions</Th>
              </Thead>
              <tbody>
                {files.map((f) => (

                    <Tr key={f.ItemId}>
                      <Td>
                        <span className="flex items-center gap-3.5">
                          <FileTypeBadge fileName={f.FileName} />
                          <span className="min-w-0">
                            <span className="block max-w-36 truncate font-semibold text-navy-950 sm:max-w-xs">
                              {f.FileName}
                            </span>
                            <span className="block text-xs text-slate-500 sm:hidden">
                              {formatBytes(f.FileSize)}
                              {f.createdAt
                                ? ` · ${new Date(f.createdAt).toLocaleDateString()}`
                                : ""}
                            </span>
                            <span className="block text-xs text-slate-500 md:hidden">
                              {f.ViewLimit == null
                                ? "Unlimited views"
                                : `${f.ViewsRemaining ?? 0} of ${f.ViewLimit} views left`}
                            </span>
                          </span>
                        </span>
                      </Td>
                      <Td className="hidden text-slate-600 tabular-nums sm:table-cell">
                        {formatBytes(f.FileSize)}
                      </Td>
                      <Td className="hidden text-slate-600 lg:table-cell">
                        {f.createdAt
                          ? new Date(f.createdAt).toLocaleDateString(undefined, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </Td>
                      <Td className="hidden md:table-cell">
                        {isAdmin ? (
                          <span className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              step={1}
                              inputMode="numeric"
                              aria-label={`View limit for ${f.FileName}`}
                              placeholder="Unlimited"
                              value={
                                limitDrafts[f.ItemId] ??
                                (f.ViewLimit == null ? "" : String(f.ViewLimit))
                              }
                              onChange={(e) =>
                                setLimitDrafts((d) => ({ ...d, [f.ItemId]: e.target.value }))
                              }
                              className="w-24 rounded-lg border border-logo-blue-200 bg-white px-2.5 py-1.5 text-sm text-navy-950 outline-none focus:border-logo-blue-500 focus:ring-2 focus:ring-logo-blue-100"
                            />
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={savingLimitId === f.ItemId}
                              onClick={() => {
                                const raw = (limitDrafts[f.ItemId] ?? "").trim();
                                if (raw === "") return saveLimit(f, null);
                                const limit = Number(raw);
                                if (!Number.isInteger(limit) || limit < 0) {
                                  setError("View limit must be a whole number (0 or more), or empty for unlimited");
                                  return;
                                }
                                return saveLimit(f, limit);
                              }}
                            >
                              Set
                            </Button>
                            {(f.ViewCount ?? 0) > 0 && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={savingLimitId === f.ItemId}
                                onClick={() => saveLimit(f, f.ViewLimit ?? null, true)}
                                aria-label={`Reset view count for ${f.FileName}`}
                              >
                                Reset count
                              </Button>
                            )}
                            <span className="w-full text-xs text-slate-500">
                              Viewed {f.ViewCount ?? 0} time{(f.ViewCount ?? 0) === 1 ? "" : "s"}
                              {f.ViewLimit == null
                                ? " · unlimited"
                                : ` · ${f.ViewsRemaining ?? 0} left of ${f.ViewLimit}`}
                            </span>
                          </span>
                        ) : f.ViewLimit == null ? (
                          <span className="inline-flex rounded-full bg-logo-blue-50 px-2.5 py-1 text-xs font-semibold text-logo-blue-700 ring-1 ring-logo-blue-100 ring-inset">
                            Unlimited views
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
                              (f.ViewsRemaining ?? 0) > 0
                                ? "bg-logo-blue-50 text-logo-blue-700 ring-logo-blue-100"
                                : "bg-red-50 text-red-700 ring-red-100",
                            )}
                          >
                            {f.ViewsRemaining ?? 0} of {f.ViewLimit} views left
                          </span>
                        )}
                      </Td>
                      <Td className="text-right">
                        <span className="inline-flex gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={downloadingId === f.ItemId}
                            disabled={!isAdmin && f.ViewLimit != null && (f.ViewsRemaining ?? 0) <= 0}
                            title={
                              !isAdmin && f.ViewLimit != null && (f.ViewsRemaining ?? 0) <= 0
                                ? "View limit reached — contact your Cranfield administrator"
                                : undefined
                            }
                            onClick={() => download(f)}
                            aria-label={`Download ${f.FileName}`}
                          >
                            {downloadingId !== f.ItemId && <IconDownload className="h-4 w-4 text-logo-blue-600" />}
                            <span className="hidden sm:inline">Download</span>
                          </Button>
                          {isAdmin && (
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
                          )}
                        </span>
                      </Td>
                    </Tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </Card>
      </div>

      {isAdmin && (
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete document?"
        message={`Delete ${pendingDelete?.FileName || "this document"}? The file and its record will be removed.`}
        confirmLabel="Delete document"
        busy={busy}
        onConfirm={remove}
        onClose={() => !busy && setPendingDelete(null)}
      />
      )}
    </AppShell>
  );
}

