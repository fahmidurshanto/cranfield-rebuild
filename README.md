# Cranfield Rebuild

Portal-first rebuild of the Cranfield Commonwealth Trust system.
Public website comes later. **Existing database/data structure is preserved
exactly** — see `docs/SCHEMA-MAPPING.md`.

- `frontend/` — Next.js portal (port 3100)
- `backend/` — Express + TypeScript API (port 4100)
- `data/` — local MongoDB copy for development only (git-ignored)

## Run locally (Node 24)

Terminal 1 — local Mongo copy (port 27018):

```bash
mkdir -p data/mongo
~/.cache/mongodb-binaries/mongod-x64-pop-6.0.14 --port 27018 \
  --dbpath data/mongo --bind_ip 127.0.0.1 --fork --logpath data/mongod.log
```

Terminal 2 — backend:

```bash
cd backend
cp .env.example .env   # set a local JWT_SECRET
npm install
npm run copy-local-db  # one-time: copy old local fake DB, counts printed
npm run dev
```

Terminal 3 — frontend:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3100 — local demo logins (fake local accounts only):

- Admin: `admin@local.test` / `Admin@12345`
- Customer: `customer@local.test` / `Customer@12345`

Phase 2 portal: admin Users list/search/create, customer detail/edit,
Documents upload/list/download/delete with per-customer ownership.
Customer sees My profile + own documents only.

Phase 3A: admin edits the four embedded Property lists on the customer
detail page (Financial summary = name + USD amount, Service analysis =
name + value, Primary / 3rd-party entities = name + active toggle), each
list saving separately; add/edit/remove rows, empty lists allowed.
Customer sees their own lists read-only and the API rejects customer
list edits (403). Unknown keys inside a row and lists untouched by a
profile save are preserved exactly.

Phase 3B: activation/set-password/email + contact sendEmail.

- Admin creates a customer **without** a password (Users → New customer,
  leave password blank) → account is pending (`Password: null`,
  `Active: false`, cannot sign in) and an activation email with a
  single-use set-password link (10-day expiry) is sent. **With** a password
  creation works exactly as before. Customer detail shows "Pending
  activation" + **Resend activation email** (resend cancels the old link).
- Customer opens `/set-password?token=...`, chooses a password (min 8,
  confirm field), account becomes active, then signs in normally.
  Invalid/expired/reused links all get the same generic error.
- Tokens are random, stored only as SHA-256 hashes in the activation store
  (in-memory locally; Redis in production via `REDIS_URL` — see
  `backend/.env.example`). Nothing is added to Mongo: no new collection,
  no new user field; pending = no password yet, as in the old system.
- Mail: no `SMTP_HOST` = **preview mode** (local default): nothing is sent,
  each message is a JSON file in `backend/.mail-preview/` — open the newest
  file and copy the `set-password` link from `text` to test the flow.
  Production: set `SMTP_HOST/PORT/USER/PASS/FROM` + `APP_BASE_URL` with new
  client credentials (never the exposed old ones).
- `POST /business/sendEmail` (authenticated; unauthenticated = 401, ready
  for the Phase 3C anonymous website token): saves the exact old `Contact`
  record, delivers to `CONTACT_RECIPIENT_EMAIL` with the submitter as
  Reply-To (old code mailed the submitter — open relay, fixed), validation
  + rate limit + honeypot (`Website` field). Contacts stay write-only, as
  in the old system (no list endpoint/UI existed).

Local activation test: sign in as admin → New customer, leave password
blank → open newest `backend/.mail-preview/*.json`, copy the link → set
password in a private/incognito window → sign in as that customer.

Tests (backend + local Mongo running): `cd backend && npm test`
Frontend checks: `cd frontend && npm run lint && npm run typecheck && npm run build`
