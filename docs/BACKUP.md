# Cranfield daily backup (database + documents)

`backend/scripts/backup.mjs` dumps MongoDB (mongodump-compatible
`<db>/<collection>.bson` + index metadata, restorable with `mongorestore`),
copies the documents/uploads directory, writes a `manifest.json` with
collection counts, packs everything into a timestamped `.tar.gz` with a
SHA-256 sidecar, and uploads both to the private Backblaze B2 bucket
`cranfield-backups` under `daily/YYYY-MM-DD/`.

```bash
cd backend
npm run backup -- --dry-run    # report counts only, write nothing
npm run backup -- --no-upload  # local archive only
npm run backup                 # full backup + B2 upload
```

## Configuration (backend/.env — names only, never commit values)

- `MONGODB_URI` — database to dump (used read-only)
- `SRORAGE_LOCATION` / `UPLOAD_DIR` — documents root (default `backend/uploads`)
- `BACKUP_DIR` — local archive directory (default `backend/backups`, git-ignored, mode 700)
- `BACKUP_RETENTION_DAYS` — local archives kept this long (default 14)
- `BACKUP_B2_KEY_ID`, `BACKUP_B2_APPLICATION_KEY` — Backblaze application key
- `BACKUP_B2_BUCKET` — default `cranfield-backups`
- `BACKUP_B2_ENDPOINT` — e.g. `https://s3.eu-central-003.backblazeb2.com`
- `BACKUP_B2_REGION` — e.g. `eu-central-003`
- `BACKUP_PRUNE_B2` — leave unset/false. The bucket has Object Lock, so
  expiry should be a B2 lifecycle rule on the bucket, not script deletes.

Local archives are pruned after `BACKUP_RETENTION_DAYS`. For B2, set a
bucket lifecycle rule (e.g. keep daily backups 30 days) in the Backblaze
console; Object Lock retention must allow it.

## Schedule — every 24 hours

Production server (where the real backend + documents live) crontab:

```cron
15 3 * * * cd /path/to/cranfield-rebuild/backend && /usr/bin/node scripts/backup.mjs >> backups/backup.log 2>&1
```

Use the production Node binary path (`which node`). The job takes a lock
file, so overlapping runs cannot corrupt an archive, and exits non-zero on
failure — point cron mail or a monitor at that.

**Render Free preview cannot run this reliably**: the free instance sleeps
and its disk is ephemeral, and the document files do not live there. The
cron must run on the production server (DigitalOcean) once go-live happens;
until then it can run on the home PC against Atlas, but home electricity
cuts mean it is a stopgap, not the production backup.

## Restore sketch

```bash
tar -xzf cranfield-backup-<stamp>.tar.gz
mongorestore --uri "<target-uri>" db/
# documents/ -> the server's uploads directory
sha256sum -c cranfield-backup-<stamp>.tar.gz.sha256
```

Run a restore test into a throwaway database after any change to this
script, and at production go-live.
