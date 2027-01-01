// Cranfield daily backup: MongoDB + documents -> tar.gz -> Backblaze B2.
//
// Usage:
//   node scripts/backup.mjs              full backup + B2 upload (if configured)
//   node scripts/backup.mjs --dry-run    report what would be backed up, write nothing
//   node scripts/backup.mjs --no-upload  local archive only, skip B2
//
// Config (backend/.env, never commit values):
//   MONGODB_URI                 database to dump (read-only use)
//   SRORAGE_LOCATION/UPLOAD_DIR documents root (default backend/uploads)
//   BACKUP_DIR                  local archive dir (default backend/backups)
//   BACKUP_RETENTION_DAYS       local archives kept this long (default 14)
//   BACKUP_B2_KEY_ID            Backblaze application key id
//   BACKUP_B2_APPLICATION_KEY   Backblaze application key
//   BACKUP_B2_BUCKET            bucket name (default cranfield-backups)
//   BACKUP_B2_ENDPOINT          S3 endpoint, e.g. https://s3.eu-central-003.backblazeb2.com
//   BACKUP_B2_REGION            e.g. eu-central-003
//   BACKUP_PRUNE_B2             "true" to delete B2 objects older than retention
//                               (default false: bucket has Object Lock, prefer a
//                               B2 lifecycle rule; deletes may be refused)
//
// The DB dump is mongodump-compatible layout: <db>/<collection>.bson
// (concatenated BSON documents) + <collection>.metadata.json (indexes),
// restorable with mongorestore. No mongodump binary is required here.
import { createHash, createHmac } from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { MongoClient, BSON } from "mongodb";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(backendDir, ".env"), quiet: true });

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const NO_UPLOAD = args.has("--no-upload") || DRY_RUN;

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + "Z";
const backupDir = process.env.BACKUP_DIR || path.join(backendDir, "backups");
const retentionDays = Number(process.env.BACKUP_RETENTION_DAYS || 14);
const uploadsDir =
  process.env.SRORAGE_LOCATION || process.env.UPLOAD_DIR || path.join(backendDir, "uploads");

const log = (msg) => console.log(`[backup ${new Date().toISOString()}] ${msg}`);
const fail = (msg) => {
  console.error(`[backup ${new Date().toISOString()}] FAILED: ${msg}`);
  process.exitCode = 1;
};

async function walkFiles(dir) {
  const out = [];
  let entries;
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walkFiles(full)));
    else if (e.isFile()) {
      const st = await fsp.stat(full);
      out.push({ path: full, rel: path.relative(dir, full), size: st.size });
    }
  }
  return out;
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = createHash("sha256");
    fs.createReadStream(file)
      .on("data", (d) => h.update(d))
      .on("end", () => resolve(h.digest("hex")))
      .on("error", reject);
  });
}

function run(cmd, cmdArgs, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, cmdArgs, { cwd, stdio: ["ignore", "inherit", "inherit"] });
    p.on("error", reject);
    p.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`)),
    );
  });
}

// --- Backblaze B2 via its S3-compatible API (SigV4, single PUT; archives
// here are well under the 5 GB single-PUT limit). ---
function b2Config() {
  const cfg = {
    keyId: process.env.BACKUP_B2_KEY_ID,
    appKey: process.env.BACKUP_B2_APPLICATION_KEY,
    bucket: process.env.BACKUP_B2_BUCKET || "cranfield-backups",
    endpoint: process.env.BACKUP_B2_ENDPOINT,
    region: process.env.BACKUP_B2_REGION,
  };
  return cfg.keyId && cfg.appKey && cfg.endpoint && cfg.region ? cfg : null;
}

function sigv4Headers(cfg, method, url, payloadHash, extra = {}) {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const headers = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    ...extra,
  };
  const signedNames = Object.keys(headers).sort();
  const canonicalHeaders = signedNames.map((n) => `${n}:${headers[n]}\n`).join("");
  const canonicalRequest = [
    method,
    url.pathname,
    url.searchParams.toString(),
    canonicalHeaders,
    signedNames.join(";"),
    payloadHash,
  ].join("\n");
  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");
  const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
  let key = hmac("AWS4" + cfg.appKey, dateStamp);
  key = hmac(key, cfg.region);
  key = hmac(key, "s3");
  key = hmac(key, "aws4_request");
  const signature = createHmac("sha256", key).update(stringToSign).digest("hex");
  return {
    ...headers,
    Authorization:
      `AWS4-HMAC-SHA256 Credential=${cfg.keyId}/${scope}, ` +
      `SignedHeaders=${signedNames.join(";")}, Signature=${signature}`,
  };
}

async function b2Put(cfg, objectKey, file, contentType) {
  const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${objectKey}`);
  const body = await fsp.readFile(file);
  const hash = createHash("sha256").update(body).digest("hex");
  const headers = sigv4Headers(cfg, "PUT", url, hash, { "content-type": contentType });
  const res = await fetch(url, { method: "PUT", headers, body });
  if (!res.ok) throw new Error(`B2 PUT ${objectKey} -> HTTP ${res.status} ${await res.text()}`);
  log(`uploaded ${objectKey} (${body.length} bytes)`);
}

async function b2Prune(cfg) {
  if (process.env.BACKUP_PRUNE_B2 !== "true") {
    log("B2 pruning off (Object Lock bucket; use a B2 lifecycle rule for expiry)");
    return;
  }
  const cutoff = Date.now() - retentionDays * 86400_000;
  const listUrl = new URL(`${cfg.endpoint}/${cfg.bucket}`);
  listUrl.searchParams.set("list-type", "2");
  listUrl.searchParams.set("prefix", "daily/");
  const emptyHash = createHash("sha256").update("").digest("hex");
  const res = await fetch(listUrl, {
    headers: sigv4Headers(cfg, "GET", listUrl, emptyHash),
  });
  if (!res.ok) throw new Error(`B2 list -> HTTP ${res.status}`);
  const xml = await res.text();
  const objects = [...xml.matchAll(/<Key>([^<]+)<\/Key>[\s\S]*?<LastModified>([^<]+)<\/LastModified>/g)];
  for (const [, key, modified] of objects) {
    if (new Date(modified).getTime() >= cutoff) continue;
    const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${key}`);
    const del = await fetch(url, {
      method: "DELETE",
      headers: sigv4Headers(cfg, "DELETE", url, emptyHash),
    });
    log(`prune ${key}: HTTP ${del.status}${del.ok ? "" : " (Object Lock may refuse)"}`);
  }
}

async function main() {
  if (!process.env.MONGODB_URI) return fail("MONGODB_URI is not set");
  await fsp.mkdir(backupDir, { recursive: true, mode: 0o700 });

  // Overlap lock: one backup at a time.
  const lockPath = path.join(backupDir, ".backup.lock");
  let lockFd;
  try {
    lockFd = fs.openSync(lockPath, "wx", 0o600);
  } catch {
    return fail("another backup is already running (lock file present)");
  }

  const workDir = path.join(backupDir, `.work-${stamp}`);
  try {
    const client = new MongoClient(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 30000,
    });
    await client.connect();
    const db = client.db();
    const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
      .map((c) => c.name)
      .filter((n) => !n.startsWith("system."))
      .sort();

    const manifest = {
      createdAt: new Date().toISOString(),
      database: db.databaseName,
      collections: {},
      documents: { files: 0, bytes: 0 },
    };
    const docFiles = await walkFiles(uploadsDir);
    manifest.documents = {
      files: docFiles.length,
      bytes: docFiles.reduce((s, f) => s + f.size, 0),
    };

    if (DRY_RUN) {
      for (const name of collections) {
        manifest.collections[name] = await db.collection(name).countDocuments({});
      }
      log(`dry-run: db=${db.databaseName} collections=${JSON.stringify(manifest.collections)}`);
      log(
        `dry-run: documents=${manifest.documents.files} files, ${manifest.documents.bytes} bytes from ${uploadsDir}`,
      );
      log(`dry-run: B2 upload ${b2Config() ? "configured" : "NOT configured"}`);
      await client.close();
      return;
    }

    const dumpDir = path.join(workDir, "db", db.databaseName);
    await fsp.mkdir(dumpDir, { recursive: true, mode: 0o700 });
    for (const name of collections) {
      const coll = db.collection(name);
      const out = fs.createWriteStream(path.join(dumpDir, `${name}.bson`), { mode: 0o600 });
      let count = 0;
      for await (const doc of coll.find({})) {
        out.write(BSON.serialize(doc));
        count += 1;
      }
      await new Promise((resolve, reject) => out.end((e) => (e ? reject(e) : resolve())));
      const indexes = await coll.indexes();
      await fsp.writeFile(
        path.join(dumpDir, `${name}.metadata.json`),
        JSON.stringify({ indexes }, null, 2),
        { mode: 0o600 },
      );
      manifest.collections[name] = count;
      log(`dumped ${name}: ${count} documents`);
    }
    await client.close();

    await fsp.mkdir(path.join(workDir, "documents"), { recursive: true, mode: 0o700 });
    for (const f of docFiles) {
      const dest = path.join(workDir, "documents", f.rel);
      await fsp.mkdir(path.dirname(dest), { recursive: true, mode: 0o700 });
      await fsp.copyFile(f.path, dest);
      await fsp.chmod(dest, 0o600);
    }
    log(`copied ${manifest.documents.files} document files (${manifest.documents.bytes} bytes)`);
    await fsp.writeFile(path.join(workDir, "manifest.json"), JSON.stringify(manifest, null, 2), {
      mode: 0o600,
    });

    const archiveName = `cranfield-backup-${stamp}.tar.gz`;
    const archivePath = path.join(backupDir, archiveName);
    await run("tar", ["-czf", archivePath, "-C", workDir, "."], backendDir);
    await fsp.chmod(archivePath, 0o600);
    const checksum = await sha256File(archivePath);
    await fsp.writeFile(`${archivePath}.sha256`, `${checksum}  ${archiveName}\n`, { mode: 0o600 });
    const { size } = await fsp.stat(archivePath);
    log(`archive ${archiveName}: ${size} bytes sha256=${checksum}`);

    const cfg = b2Config();
    if (NO_UPLOAD) {
      log("upload skipped (--no-upload)");
    } else if (!cfg) {
      return fail("B2 not configured (BACKUP_B2_* env missing); local archive kept");
    } else {
      const prefix = `daily/${stamp.slice(0, 10)}`;
      await b2Put(cfg, `${prefix}/${archiveName}`, archivePath, "application/gzip");
      await b2Put(cfg, `${prefix}/${archiveName}.sha256`, `${archivePath}.sha256`, "text/plain");
      await b2Prune(cfg);
    }

    // Local retention.
    const cutoff = Date.now() - retentionDays * 86400_000;
    for (const name of await fsp.readdir(backupDir)) {
      if (!name.startsWith("cranfield-backup-")) continue;
      const full = path.join(backupDir, name);
      if ((await fsp.stat(full)).mtimeMs < cutoff) {
        await fsp.rm(full);
        log(`pruned local ${name}`);
      }
    }
    log("backup complete");
  } finally {
    await fsp.rm(workDir, { recursive: true, force: true });
    fs.closeSync(lockFd);
    await fsp.rm(lockPath, { force: true });
  }
}

main().catch((err) => fail(err.message || String(err)));
