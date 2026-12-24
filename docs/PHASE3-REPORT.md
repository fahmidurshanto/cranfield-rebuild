# Phase 3 Report — Portal/Backend Completion (3A–3D)

Phase 3 closed every portal/backend gap from the old-vs-new audit
(`docs/audit/03-FEATURE-COMPARISON.md`) on the **existing database
structure**: exact collection names and field names, `strict: false`,
`autoIndex: false`, no migration, no new Mongo collection, no new stored
field. Everything below ran **locally only** (frontend :3100, backend
:4100, local Mongo copy :27018, mail preview mode). Production was not
touched, no real mail was sent, no real secret was used. All commits are
local; nothing was pushed.

## Sub-phases and commits

| Sub-phase | Commit | What landed |
|---|---|---|
| 3A Embedded list editor | `14e2845` | Admin edits FinancialSummary / ServiceAnalysis / PrimaryEntity / ThirdPartyEntity rows inline on the customer detail page (add/edit/remove, per-list save, USD validation for finance amounts); customer read-only, API rejects customer list edits (403); unknown keys inside a row and untouched lists preserved exactly |
| 3B Activation + email | `3685c32` | Admin create-customer without password → pending account + activation email; single-use hashed token (memory dev / Redis prod, 10-day TTL); `/set-password` sets password **and** activates; resend invalidates the old link; `POST /business/sendEmail` saves the exact old Contact record and mails the configured recipient (Reply-To = submitter); mail preview mode locally |
| 3C Signup + anonymous + FeatureEndpointMap | `324f8a1` | Public `/signup` + `POST /auth/signup` with the exact old record/roles, Active immediately, escalation fields ignored, rate limit + honeypot; scoped anonymous website token (15 min, no refresh, sendEmail only); FeatureEndpointMap enforced read-only as an extra layer with canonical route keys, documented supplements/fallback, `FEATURE_MAP_ENFORCE` toggle |
| 3D Refresh + pagination + login logs + final QA | `8a9b7fa` | Rotating refresh tokens with reuse revocation + logout revocation; transparent single-flight refresh in the API client; server pagination (users/documents/login-logs) with exact totals and a reusable pager; admin login-log page + stats; dashboard exact totals + login-activity card; full QA sweep |

## Phase 3D in detail

### Token refresh

- Old behaviour: refresh token stored in Redis for 50,000s, `/auth/refresh`
  only read it — reusable until expiry, logout revoked nothing, and the
  anonymous token was refreshable too.
- New backend (`backend/src/lib/refresh.ts`, same store pattern as the 3B
  activation store): every refresh **rotates** — the presented token is
  retired and the response is `{ login_token, refresh_token }` (old
  clients reading only `login_token` keep working). Presenting an
  already-rotated token is treated as theft: the **whole session family
  is revoked** and the answer is the same generic 401 as expiry.
  `POST /auth/logout { RefreshToken }` revokes the family server-side and
  always answers success. Only SHA-256 hashes are stored. Lifetime stays
  the old 50,000s per rotation (`REFRESH_TTL_SECONDS`); store is
  in-memory locally, Redis in production (`REFRESH_STORE` / `REDIS_URL`,
  atomic Lua rotate/revoke). No Mongo change.
- New frontend (`frontend/lib/api.ts`): any 401 triggers **one**
  refresh and **one** retry of the original request; concurrent 401s
  share a single in-flight refresh (parallel refreshes with a rotating
  token would look like reuse). Auth endpoints (token/login/refresh/
  logout/signup/setPassword) never trigger it, so a wrong password stays
  a wrong-password error and refresh cannot loop. Refresh failure (or a
  second 401) clears the session and redirects to `/login`. Downloads
  and the AppShell `/auth/me` check go through the same path; sign-out
  revokes server-side (keepalive fetch) and clears locally either way.
- The anonymous website token still has no refresh token and cannot be
  upgraded into a session (tested).

### Pagination

- API shape (users, documents, login-logs): `?page=2&limit=20`
  (`size=` still accepted from before 3D; `limit` wins). No params =
  page 1, limit 20. `limit` clamps to 1–100, `page` to ≥1, junk falls
  back to defaults. Search/filter stays server-side (users `keyword`,
  documents `keyword` + `userId`, login-logs `keyword` + `from`/`to`).
- Response keeps the old envelope `{ IsSuccess, Data, TotalCount }` and
  **adds** `Page`, `PageSize`, `TotalPages`. `TotalCount` is always the
  exact filtered count. Users list also returns exact `ActiveCount`;
  documents list exact `TotalSize` — so the dashboard (which now fetches
  a recent page of 5) shows exact customer/active/document/storage
  figures with **no 100-row cap anywhere**. The documents upload/filter
  customer dropdown walks all pages instead of capping at 100.
- UI: one reusable `Pager` component (Showing x–y of z · Page n of m,
  per-page 10/20/50, Previous/Next) on Customers, Documents and Login
  logs. Search/filter/page-size changes reset to page 1; deleting the
  last row of a page steps back a page.
- Sorts gained an `_id` tie-break so pages never overlap/skip rows that
  share a timestamp.

### Login stats + login-log UI

- Real fields only: a `userloginlogs` row is `{ _id, UserId,
  DisplayName, LoginTime }` (+ root permission fields/timestamps). There
  is **no success flag and no IP** in the data, and rows are written
  only after a successful password match — so every statistic counts
  successful sign-ins, and the UI says so.
- Admin-only API: `GET /auth/login-logs` (paginated/searchable/
  date-filtered list + `Stats`), `GET /auth/login-stats`, and the old
  `POST /auth/getloginlog` kept as a guarded, paginated alias (old one
  returned everything unguarded and ignored its date params). Customer
  and anonymous tokens get 403, no token 401; the FeatureEndpointMap
  layer covers the route (`auth/loginlogs` fallback = admin). Read-only:
  nothing writes to the collection from these endpoints, and rows expose
  only `ItemId/_id/UserId/DisplayName/LoginTime`.
- Stats: total, today, last 24 hours, last 7 days, last 6 months,
  unique users, and a zero-filled daily series for the last 14 local
  days (server timezone). `/login-logs` page (admin nav item only;
  direct visit as customer shows administrators-only) with stat cards,
  daily bars, search and pager; dashboard admin card shows
  today/7d/6mo/all-time + mini daily bars linking to the page.

## Security decisions (Phase 3)

- Activation and refresh tokens are random, stored only as SHA-256
  hashes, single-use (activation) / rotating with reuse-revokes-family
  (refresh); resend/logout invalidate server-side.
- Anonymous token is scoped to the contact endpoint, short-lived, and
  can never become a session; every account route denies it 403.
- Signup/create payloads are allow-listed — role/Active/permission
  escalation fields are ignored or rejected, never stored.
- sendEmail mails the configured recipient, not the submitter (old
  open-relay behaviour fixed); validation, rate limits and honeypots on
  signup/sendEmail/setPassword/anonymous issuance.
- FeatureEndpointMap is an additional layer, never a replacement for
  role/ownership guards; it fails closed and can be toggled off without
  losing the guards.
- No password hash, ActivationId, or token material appears in any API
  response, including the login-log view.
- Known kept-for-compatibility item: duplicate-email signup/create still
  answers `409 "Email already exists"` (reveals a registered email, as
  the old system did) — change only with client agreement.

## Email preview test steps (local)

1. Sign in as admin → Customers → New customer → fill name/email, leave
   the password blank → Create customer. The account is pending
   (inactive, cannot sign in) and an activation email is generated.
2. Open the newest JSON file in `backend/.mail-preview/` (nothing is
   sent locally) and copy the `/set-password?token=…` link from `text`.
3. Open the link in a private/incognito window, choose a password
   (min 8, twice) → "Password set" → sign in as that customer.
4. Resend: customer detail → Resend activation email — the previous
   link stops working, the new preview file's link works.
5. Contact mail: `POST /business/sendEmail` (authenticated or anonymous
   website token) writes a Contact record and a preview file addressed
   to `CONTACT_RECIPIENT_EMAIL` with the submitter as Reply-To.
   Production replaces preview with `SMTP_HOST/PORT/USER/PASS/FROM` +
   `APP_BASE_URL` using **new** client credentials.

## Final QA evidence (3D)

- Backend: `npm test` — **41/41 pass** (33 pre-3D + 8 new 3D tests:
  pagination parsing/clamps, refresh store rotation/reuse/logout/
  expiry, expired-token rejection + refresh recovery, reuse denied +
  family revoked, logout invalidation, anonymous cannot refresh, users
  pagination with 115 temp customers (pages/search/clamps/exact
  TotalCount+ActiveCount beyond 100), documents pagination with 115
  temp files (exact TotalCount+TotalSize, ownership), login-logs
  admin/customer/anonymous access + exact stats + date filter).
  Phase 1/2/3A test cleanup was also fixed so the full suite restores
  `userloginlogs` counts, not just users/files.
- Frontend: `npm run lint` clean, `npm run typecheck` clean,
  `npm run build` succeeds (11 routes incl. `/login-logs`).
- Playwright E2E sweep: **29/29 checks** — admin login, dashboard login
  activity, expired-access-token reload recovering with exactly **1**
  refresh request for concurrent 401s (access replaced, refresh
  rotated), users pager next/previous, embedded-list edit save+reload,
  create-no-password → preview mail → set-password → login, signup →
  login, document upload/download/delete, login-logs page, mobile
  (390px) dashboard + users with zero horizontal overflow, customer
  restrictions (no Customers/Login-logs nav, administrators-only pages),
  sign-out, and no console/page errors outside the expected 401 noise
  of the refresh test. One real bug was found and fixed by the sweep:
  long emails widened dashboard cards on mobile (`min-w-0` on Card).
- Counts proof: before and after both the backend suite and the E2E
  sweep the local collections were exactly
  `users 3, fileinfos 0, contacts 0, userloginlogs 80,
  featureendpointmaps 10` — all temp users/documents/login-log rows and
  preview mail files created by testing were removed (login-log delta
  from test sign-ins included).
- Screenshots (read and verified): `login-logs.png` and
  `pagination.png` from the 3D sweep, alongside the earlier Phase 3
  shots (`embedded-editor.png`, `set-password.png`, `signup.png`, …) in
  the phase-3 screenshot folder handed over with this report.

## Match estimate

Same denominator as the audit (29 portal/backend use cases, website
counted separately):

- **Portal/backend: 23 MATCH + 6 INTENTIONALLY-CHANGED = 29/29
  full-equivalent (100%)**, partial 0, missing 0. Weighted coverage
  100%. (Audit baseline: 17/29, 58.6%, weighted 72.4%.)
- **Website: 0/9** — intentionally later, unchanged.
- Combined: 29/38 (76.3%).

Intentionally-changed rows are deliberate security/contract fixes of
broken or unsafe old behaviour (upload restrictions, delete cleanup,
activation chain, anonymous scope, sendEmail recipient,
FeatureEndpointMap matching), each documented in the comparison table.

## Honest limits

- Redis paths (activation + refresh) are implemented to the same store
  interface but were **not live-tested** — there is no Redis on the
  local PC. Test against the production Redis (new credentials) before
  go-live; the in-memory stores are fully tested.
- In-memory stores mean backend restart ends sessions and outstanding
  activation links locally (resend/sign in again). Production Redis
  removes this.
- Access-token lifetime is still the configured `JWT_EXPIRES` (7d in
  the example). Now that refresh works transparently, shorten it in
  production (e.g. 1h).
- Login stats use the server's local timezone for "today"/daily
  buckets, and only successful sign-ins exist in the data — failed
  attempts and IPs cannot be reported from existing records.
- Contacts remain write-only (as in the old system); there is no
  contact inbox UI.
- Repeated full test-suite runs inside 15 minutes can hit the in-memory
  rate limits (429) on setPassword/sendEmail/signup/anonymous issuance;
  restarting the backend resets them. This is the limiter working, not
  a failure of the features.

## What remains — website + go-live only

Portal/backend Phase 3 is complete. Remaining work is **not** portal
features:

1. **Public website rebuild** (9 use cases: home, overview/team,
   shared-ownership pages, services, finance, contact page wired to
   sendEmail + anonymous token, portal login link, theme, nav) —
   planned as its own phase.
2. **Go-live configuration (client/hosting side):**
   - remove the local demo-login hint from the login page and change/
     remove demo accounts;
   - rotate **every** credential exposed in the old source ZIP
     (database, Redis, SMTP, JWT secret) — never reuse them;
   - provide production SMTP (`SMTP_*`, `CONTACT_RECIPIENT_EMAIL`,
     `APP_BASE_URL`), Redis (`REDIS_URL`) and hosting/domain/DNS, then
     live-test activation mail + refresh against real Redis;
   - confirm the client's real `featureendpointmaps` rows (especially
     `storage/* -> appuser` and `business/sendEmail`) before enabling
     enforcement in production, or set `FEATURE_MAP_ENFORCE=false`
     until confirmed;
   - shorten `JWT_EXPIRES`, set `FRONTEND_ORIGIN` to the real portal
     origin, and point `MONGODB_URI`/`SRORAGE_LOCATION` at production
     storage with backups verified.
