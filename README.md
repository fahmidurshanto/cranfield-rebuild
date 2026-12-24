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
- `POST /business/sendEmail` (authenticated, incl. the Phase 3C
  anonymous website token; unauthenticated = 401): saves the exact old `Contact`
  record, delivers to `CONTACT_RECIPIENT_EMAIL` with the submitter as
  Reply-To (old code mailed the submitter — open relay, fixed), validation
  + rate limit + honeypot (`Website` field). Contacts stay write-only, as
  in the old system (no list endpoint/UI existed).

Local activation test: sign in as admin → New customer, leave password
blank → open newest `backend/.mail-preview/*.json`, copy the link → set
password in a private/incognito window → sign in as that customer.

Phase 3C: public signup + anonymous website token + FeatureEndpointMap
enforcement.

- **Signup**: `/signup` page (linked from sign-in) + `POST /auth/signup`
  (old path, old `200 true` response). Creates an **Active** customer
  immediately with the exact old record shape — Roles
  `["annonymous", "customer", "appuser"]` (spelling as in the data),
  chosen password bcrypt-hashed, `RolesAllowedToRead/Update/Write`
  `["admin"]` — so the new customer signs in straight away; no activation
  email (that flow stays for admin-created accounts without a password).
  Payload `Roles`/`Active`/permissions/`_id`/finance fields are ignored
  (allow-listed profile fields only, no role escalation), password
  minimum 8 (old DTO said 6), email stored lowercase with
  case-insensitive duplicate check and login. Duplicate email still
  answers `409 "Email already exists"` exactly like the old signup and
  admin createCustomer — note this does reveal that an email is
  registered; kept for contract compatibility, change only with client
  agreement. Rate limit (30/15 min/IP) + honeypot (`Website` field).
- **Anonymous website token**: `POST /auth/token` with
  `{ GrantType: "authenticate_site" }` (old path/body) returns
  `{ login_token, expires_in }` — payload only
  `{ Roles: ["annonymous"] }`, 15-minute expiry
  (`ANONYMOUS_TOKEN_EXPIRES_SECONDS`), **no refresh token** (the old one
  was refreshable like a session yet every guarded endpoint 401'd on the
  missing user; it can never be upgraded into an account session).
  Rate-limited issuance (60/15 min/IP). Scope:

  | Endpoint | Anonymous token |
  |---|---|
  | `POST /business/sendEmail` (contact form) | **allowed** (validation + rate limit + honeypot still apply) |
  | `POST /auth/signup`, `POST /auth/token`, `POST /auth/setPassword` | public already, token not needed |
  | `/auth/me`, `/user/*`, `/storage/*` (profile, users, documents, admin) | **403 denied** |
  | `POST /auth/refresh` | 401 — cannot become a user token |
  | no token on `sendEmail` | 401 as before |

- **FeatureEndpointMap enforcement**: an extra layer over the existing
  role/ownership guards, reading the existing `featureendpointmaps`
  collection **read-only** (no row is created/changed/deleted; no DB
  structure change). Each protected route declares a canonical key
  (e.g. `user/get`); a map row matches case-insensitively, ignoring a
  trailing `/:param` in the stored value, and query strings never break
  matching (both were old-system bugs). Rules: rows present for a route
  are authoritative — a role with no row gets 403 even if the handler
  guard would allow it — plus three documented supplements where the
  seeded map contradicts approved rebuild behaviour
  (`user/getbyid` + `user/update`: customer/appuser self-access from
  Phase 2; `business/sendemail`: customer/appuser/annonymous contact
  form from 3B/3C). No row for a route = code fallback table mirroring
  the current guards (`auth/me`, `user/resendactivation`,
  `storage/getfilesbyuser`, `storage/deletefile`, `/user/:id` aliases),
  so nobody must insert rows into the client collection. Unknown route
  = denied (fail closed). Toggle: `FEATURE_MAP_ENFORCE` — default ON;
  set `false` to disable this layer instantly (role/ownership guards
  still protect every route). **Before production: confirm the
  client's real map rows** — they may differ from this local 10-row seed
  (especially `storage/* -> appuser`, which both seeded accounts carry,
  and `business/sendEmail -> admin`); if their rows restrict a route
  the portal needs, either the rows or the supplement/fallback tables
  must be agreed with the client first.

Phase 3D: token refresh, pagination, login logs + final QA.
Full write-up: `docs/PHASE3-REPORT.md`.

- **Refresh rotation**: `POST /auth/refresh { RefreshToken }` (old path/
  body) now ROTATES — response `{ login_token, refresh_token }`, the
  presented token is retired, and reusing a retired token revokes the
  whole session family (generic 401 either way). `POST /auth/logout
  { RefreshToken }` revokes server-side; sign-out calls it. Only token
  hashes are stored, in the refresh store (in-memory locally; Redis in
  production via `REFRESH_STORE`/`REDIS_URL`, same pattern as the
  activation store; lifetime `REFRESH_TTL_SECONDS`, default the old
  50,000s). The portal API client refreshes transparently once on a 401
  (single-flight for concurrent calls), retries the original request,
  and only sends the user to /login when the refresh itself fails. The
  anonymous website token still cannot refresh. With this in place,
  production `JWT_EXPIRES` can be much shorter than the old 7d.
- **Pagination**: `GET /user/get`, `GET /storage/getFiles[/ByUser]` and
  `GET /auth/login-logs` accept `?page=&limit=` (`size=` still works;
  no params = page 1, limit 20; limit clamped 1–100). Responses keep
  `{ IsSuccess, Data, TotalCount }` and add `Page/PageSize/TotalPages`;
  TotalCount (plus `ActiveCount` on users, `TotalSize` on documents) is
  exact, so dashboard figures have no 100-row cap. Customers, Documents
  and Login logs pages share one pager component (per-page 10/20/50).
- **Login logs (admin only)**: `/login-logs` page + `GET
  /auth/login-logs` / `GET /auth/login-stats` (old `POST
  /auth/getloginlog` kept as a guarded alias), read-only over the
  existing `userloginlogs` rows (`UserId/DisplayName/LoginTime` only —
  no success flag or IP exists; rows are successful sign-ins). Stats:
  total, today, 24h, 7 days, 6 months, unique users, daily last 14
  days; the admin dashboard shows a login-activity card. Customers and
  the anonymous token get 403 and no nav entry.

Tests (backend + local Mongo running): `cd backend && npm test`
Frontend checks: `cd frontend && npm run lint && npm run typecheck && npm run build`
