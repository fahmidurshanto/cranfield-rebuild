import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rename, rmdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FileInfo, User } from "../models/index.js";
import { requireUserAuth } from "../middleware/auth.js";
import { featureMap } from "../lib/featureMap.js";
import { pageMeta, parsePaging } from "../lib/pagination.js";

// Phase 2: documents on the EXISTING `fileinfos` collection.
// Old layout preserved: <storage root>/<guid>/<original filename>, metadata
// FileName/FileLocation/FileSize + IdsAllowedToRead ownership. Every route is
// guarded (old download/delete/by-user guards were commented out).

export const storageRouter = Router();
// Real accounts only: the anonymous website token is denied here (403).
// Each route then passes the FeatureEndpointMap layer (lib/featureMap.ts)
// before its own ownership guard runs.
storageRouter.use(requireUserAuth);

const isAdmin = (req: Request) => (req.auth?.Roles || []).includes("admin");

// Business logic: customers upload their OWN documents (restored
// 2026-12-27 from the old Angular portal) with guards the old system
// lacked: auth required (router-level requireUserAuth) and a customer
// may only upload for themselves (403 otherwise, temp file cleaned
// up). Document DELETE is admin-only (2026-12-31): a customer must
// never delete a document, not even their own — the handler returns
// 403 for any non-admin before touching the record or the file.

// Upload root: SRORAGE_LOCATION (old spelling) or UPLOAD_DIR, else
// backend/uploads (git-ignored). Local dev therefore never writes elsewhere.
export function uploadRoot(): string {
  const configured = process.env.SRORAGE_LOCATION || process.env.UPLOAD_DIR;
  if (configured) return path.resolve(configured);
  return fileURLToPath(new URL("../../uploads", import.meta.url));
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = new Set([
  ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif",
  ".doc", ".docx", ".xls", ".xlsx", ".txt", ".csv",
]);
const ALLOWED_MIME_PREFIXES = ["image/", "text/"];
const ALLOWED_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream", // some browsers send this for office files
]);

function safeOriginalName(name: string): string {
  // Keep the original filename, strip any path the client tried to smuggle.
  const base = path.basename(String(name || "").replace(/\\/g, "/")).trim();
  return base && base !== "." && base !== ".." ? base : "";
}

const upload = multer({
  storage: multer.diskStorage({
    destination: async (_req, _file, cb) => {
      try {
        const tmp = path.join(uploadRoot(), ".tmp");
        await mkdir(tmp, { recursive: true });
        cb(null, tmp);
      } catch (err) {
        cb(err as Error, "");
      }
    },
    filename: (_req, _file, cb) => cb(null, randomUUID()),
  }),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const name = safeOriginalName(file.originalname);
    const ext = path.extname(name).toLowerCase();
    const mimeOk =
      ALLOWED_MIMES.has(file.mimetype) ||
      ALLOWED_MIME_PREFIXES.some((p) => file.mimetype.startsWith(p));
    if (!name || !ALLOWED_EXTENSIONS.has(ext) || !mimeOk) {
      cb(new Error("File type not allowed. Upload PDF, image, Office, txt or csv files up to 10 MB."));
      return;
    }
    cb(null, true);
  },
});

function uploadMiddleware(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (err: any) => {
    if (err) {
      const status = err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({ message: err.message || "Upload failed" });
    }
    return next();
  });
}

function canAccess(req: Request, file: any): boolean {
  if (isAdmin(req)) return true;
  const ids: string[] = Array.isArray(file?.IdsAllowedToRead) ? file.IdsAllowedToRead : [];
  const userId = req.auth?.UserId;
  return !!userId && ids.includes(userId);
}

// Document view limit (2026-12-31): admin controls how many times the
// customer may view/download each document. ViewLimit absent/null =
// unlimited, so every existing record keeps working exactly as before;
// ViewCount only ever counts customer (non-admin) downloads.
function viewLimitOf(file: any): number | null {
  const v = file?.ViewLimit;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
}
function viewCountOf(file: any): number {
  const v = file?.ViewCount;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function fileItem(file: any) {
  const viewLimit = viewLimitOf(file);
  const viewCount = viewCountOf(file);
  return {
    ItemId: file._id,
    _id: file._id,
    FileName: file.FileName,
    FileSize: file.FileSize,
    IdsAllowedToRead: file.IdsAllowedToRead || [],
    ViewLimit: viewLimit,
    ViewCount: viewCount,
    ViewsRemaining: viewLimit === null ? null : Math.max(0, viewLimit - viewCount),
    LastViewedAt: file.LastViewedAt ?? null,
    createdAt: file.createdAt ?? null,
    updatedAt: file.updatedAt ?? null,
  };
}

async function withOwnerNames(files: any[]) {
  const ids = [...new Set(files.flatMap((f) => f.IdsAllowedToRead || []))];
  const users = ids.length
    ? await User.find({ _id: { $in: ids } }, { DisplayName: 1, Email: 1 }).lean<any[]>()
    : [];
  const byId = new Map(users.map((u) => [u._id, u]));
  return files.map((f) => ({
    ...fileItem(f),
    Owners: (f.IdsAllowedToRead || [])
      .map((id: string) => byId.get(id))
      .filter(Boolean)
      .map((u: any) => ({ ItemId: u._id, DisplayName: u.DisplayName, Email: u.Email })),
  }));
}

// Phase 3D pagination (lib/pagination.ts): ?page=&limit= (size= still
// accepted), default limit 20, clamped 1..100; old envelope fields kept,
// Page/PageSize/TotalPages added, TotalCount exact.

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function listFiles(req: Request, res: Response, forcedUserId?: string) {
  const paging = parsePaging(req.query as Record<string, unknown>);
  const query: any = {};
  if (forcedUserId) {
    if (!isAdmin(req) && req.auth!.UserId !== forcedUserId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    query.IdsAllowedToRead = forcedUserId;
  } else if (!isAdmin(req)) {
    query.IdsAllowedToRead = req.auth!.UserId;
  } else if (req.query.userId) {
    query.IdsAllowedToRead = String(req.query.userId);
  }
  const keyword = String(req.query.keyword || "").trim();
  if (keyword) query.FileName = { $regex: escapeRegex(keyword), $options: "i" };

  const [files, total, sizeAgg] = await Promise.all([
    FileInfo.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(paging.limit)
      .skip(paging.skip)
      .lean<any[]>(),
    FileInfo.countDocuments(query),
    // Exact storage total for the dashboard, independent of page size.
    FileInfo.aggregate([
      { $match: query },
      { $group: { _id: null, totalSize: { $sum: "$FileSize" } } },
    ]),
  ]);
  return res.json({
    IsSuccess: true,
    Data: await withOwnerNames(files),
    ...pageMeta(total, paging),
    TotalSize: sizeAgg[0]?.totalSize ?? 0,
  });
}

// POST /storage/uploadFile (multipart: file + customerId)
// Admin uploads for a customer; a customer uploads only for themselves
// (old Angular behaviour, restored 2026-12-27 with ownership guard).
storageRouter.post("/uploadFile", featureMap("storage/uploadfile"), uploadMiddleware, async (req: Request, res: Response) => {
  const tmpPath = (req as any).file?.path as string | undefined;
  const cleanupTmp = async () => {
    if (tmpPath) await unlink(tmpPath).catch(() => undefined);
  };
  try {
    const file = (req as any).file;
    if (!file) return res.status(400).json({ message: "File is required" });
    const originalName = safeOriginalName(file.originalname);
    if (!originalName) {
      await cleanupTmp();
      return res.status(400).json({ message: "Invalid file name" });
    }
    const requestedCustomer = String(req.body?.customerId || "").trim();
    if (!isAdmin(req) && requestedCustomer && requestedCustomer !== req.auth!.UserId) {
      await cleanupTmp();
      return res.status(403).json({ message: "Forbidden: customers can only upload their own documents" });
    }
    const customerId = requestedCustomer || req.auth!.UserId;
    const target = await User.findOne({ _id: customerId }, { _id: 1 }).lean<any>();
    if (!target) {
      await cleanupTmp();
      return res.status(404).json({ message: "Customer not found" });
    }

    const guid = randomUUID();
    const folder = path.join(uploadRoot(), guid);
    await mkdir(folder, { recursive: true });
    const finalPath = path.join(folder, originalName);
    await rename(tmpPath!, finalPath);

    const idsAllowed = [...new Set([req.auth!.UserId, customerId])];
    const created: any = await FileInfo.create({
      _id: guid,
      FileName: originalName,
      // Old stored the folder path; keep that shape (with trailing separator).
      FileLocation: folder + path.sep,
      FileSize: file.size,
      RolesAllowedToRead: ["admin"],
      RolesAllowedToDelete: ["admin", "customer"], // ownership still via IdsAllowedToRead
      IdsAllowedToRead: idsAllowed,
    });
    return res.status(201).json({
      IsSuccess: true,
      Data: { FileId: guid, ...(await withOwnerNames([created.toObject()]))[0] },
    });
  } catch (err) {
    await cleanupTmp();
    throw err;
  }
});

storageRouter.get("/getFiles", featureMap("storage/getfiles"), (req, res) => listFiles(req, res));
storageRouter.get("/getFilesByUser/:userId", featureMap("storage/getfilesbyuser"), (req, res) =>
  listFiles(req, res, String(req.params.userId)),
);

function resolveDiskPath(file: any): string | null {
  const name = safeOriginalName(file?.FileName || "");
  if (!name || !file?.FileLocation) return null;
  const root = uploadRoot();
  const folder = path.isAbsolute(file.FileLocation)
    ? path.resolve(file.FileLocation)
    : path.resolve(root, file.FileLocation);
  const full = path.resolve(folder, name);
  // Stored metadata must never point outside the configured storage root.
  if (full !== root && !full.startsWith(root + path.sep)) return null;
  return full;
}

// GET /storage/getFile/:fileId — guarded download (old guard was commented out).
storageRouter.get("/getFile/:fileId", featureMap("storage/getfile"), async (req: Request, res: Response) => {
  const file: any = await FileInfo.findOne({ _id: String(req.params.fileId) }).lean();
  if (!file || !canAccess(req, file)) {
    return res.status(404).json({ message: "File not found" });
  }
  const diskPath = resolveDiskPath(file);
  if (!diskPath || !existsSync(diskPath) || !(await stat(diskPath)).isFile()) {
    return res.status(404).json({ message: "File not found on server" });
  }
  // View-limit enforcement (2026-12-31): a customer download consumes one
  // view, claimed atomically so parallel requests cannot pass the limit.
  // Admin downloads never count. The disk check above runs first, so a
  // missing file never consumes a view. Unlimited (no ViewLimit) still
  // counts, so the admin can see usage before setting a limit.
  if (!isAdmin(req)) {
    const limit = viewLimitOf(file);
    const filter: any = { _id: file._id, IdsAllowedToRead: req.auth!.UserId };
    if (limit !== null) {
      filter.$expr = { $lt: [{ $ifNull: ["$ViewCount", 0] }, limit] };
    }
    const claimed = await FileInfo.findOneAndUpdate(
      filter,
      { $inc: { ViewCount: 1 }, $set: { LastViewedAt: new Date() } },
      { new: true },
    ).lean<any>();
    if (!claimed) {
      return res.status(403).json({
        message:
          "You have reached the view limit for this document. Please contact your Cranfield administrator.",
        ViewLimit: limit,
        ViewCount: viewCountOf(file),
        ViewsRemaining: 0,
      });
    }
    const remaining =
      limit === null ? null : Math.max(0, limit - viewCountOf(claimed));
    res.setHeader("X-Views-Remaining", remaining === null ? "unlimited" : String(remaining));
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.download(diskPath, safeOriginalName(file.FileName));
});

// PATCH /storage/:fileId/view-limit — admin only (2026-12-31).
// Body: { viewLimit: number | null, resetCount?: boolean }
// viewLimit null (or omitted with resetCount) = unlimited. Setting a
// limit never touches the stored file or any other field; resetCount
// zeroes ViewCount so the customer gets a fresh allowance.
storageRouter.patch("/:fileId/view-limit", featureMap("storage/viewlimit"), async (req: Request, res: Response) => {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const hasLimit = Object.prototype.hasOwnProperty.call(req.body || {}, "viewLimit");
  const resetCount = req.body?.resetCount === true;
  if (!hasLimit && !resetCount) {
    return res.status(400).json({ message: "Provide viewLimit (number or null) and/or resetCount" });
  }
  let viewLimit: number | null = null;
  if (hasLimit && req.body.viewLimit !== null) {
    const raw = req.body.viewLimit;
    if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0 || raw > 100000) {
      return res.status(400).json({ message: "viewLimit must be a whole number between 0 and 100000, or null for unlimited" });
    }
    viewLimit = raw;
  }
  const set: any = {};
  if (hasLimit) set.ViewLimit = viewLimit;
  if (resetCount) {
    set.ViewCount = 0;
    set.LastViewedAt = null;
  }
  const updated: any = await FileInfo.findOneAndUpdate(
    { _id: String(req.params.fileId) },
    { $set: set },
    { new: true },
  ).lean();
  if (!updated) return res.status(404).json({ message: "File not found" });
  return res.json({ IsSuccess: true, Data: (await withOwnerNames([updated]))[0] });
});

async function deleteFile(req: Request, res: Response) {
  // Admin-only (2026-12-31): customers have no document delete access.
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
  const file: any = await FileInfo.findOne({ _id: String(req.params.fileId) }).lean();
  if (!file || !canAccess(req, file)) {
    return res.status(404).json({ message: "File not found" });
  }
  const diskPath = resolveDiskPath(file);
  let diskRemoved = false;
  if (diskPath && existsSync(diskPath)) {
    await unlink(diskPath).catch(() => undefined);
    diskRemoved = !existsSync(diskPath);
    // Remove the now-empty guid folder, never anything wider.
    const folder = path.dirname(diskPath);
    if (folder.startsWith(uploadRoot() + path.sep)) {
      await rmdir(folder).catch(() => undefined);
    }
  }
  await FileInfo.deleteOne({ _id: file._id });
  return res.json({
    IsSuccess: true,
    Data: { FileId: file._id, Deleted: true, DiskFileRemoved: diskRemoved },
  });
}

// Old GET delete path kept + REST DELETE alias. Admin-only inside
// deleteFile: any non-admin (customer included) gets 403.
storageRouter.get("/deleteFile/:fileId", featureMap("storage/deletefile"), deleteFile);
storageRouter.delete("/deleteFile/:fileId", featureMap("storage/deletefile"), deleteFile);
