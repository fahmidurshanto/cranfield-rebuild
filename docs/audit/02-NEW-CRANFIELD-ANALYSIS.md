# 02 — NEW Cranfield Rebuild Analysis (Next.js portal + Express backend)

_Audit 2026-12-25. Source: `/media/fahmidurshanto/fahmidurs_drive/client_projects/cranfield-rebuild` (commits f2eec2e / 4a7dd26 / 876eeb5), local Mongo copy :27018. Read-only audit; production untouched; no secret values._

# Cranfield NEW rebuild — meticulous inventory + live test (draft, 2026-12-25)

Scope: read-only audit of the NEW stack only, for old-vs-new comparison.
Path (home PC `pop-os`): `/media/fahmidurshanto/fahmidurs_drive/client_projects/cranfield-rebuild`
Commits: `f2eec2e` phase 1 foundation, `4a7dd26` phase 2 users+documents,
`876eeb5` modern portal UI. Working tree clean before and after audit.
Stack: frontend Next.js 16 / React 19 / Tailwind 4 (`:3100`, `next start`),
backend Express 5 + TypeScript ESM (`:4100`), local MongoDB (`:27018`,
db `cranfield_local`), Mongoose 9, bcryptjs, jsonwebtoken, multer.
All three servers were **already running** when the audit started and were
**left running** (not started/stopped by the audit). Production untouched;
no secret values read; temp user/files were local-only and cleaned up
(counts in §8).

Evidence key: file paths are relative to the rebuild root. "Live" = verified
2026-12-25 ~00:15–00:25 Dhaka against the running local stack (API probe
script 84 checks + Playwright desktop/mobile flow, screenshots §9).

---

## 1. Portal (frontend)

### 1.1 Routes / pages (complete list — 6 page files, no others)

| Route | File | Who | What it does |
|---|---|---|---|
| `/` | `frontend/app/page.tsx` | anyone | Server redirect to `/dashboard` (which then bounces to `/login` if no token). Live: landed on `/login`. |
| `/login` | `frontend/app/login/page.tsx` | public | Email+password, show/hide password, busy state, inline generic error, "Local demo — tap to fill" Admin/Customer chips (**hardcoded demo credentials in page — must be removed before production**). No signup, no forgot-password, no activation link. Posts `{Email, Password, GrantType:"password"}` to `POST /auth/token`, stores tokens+user in `localStorage`, goes to `/dashboard`. |
| `/dashboard` | `frontend/app/dashboard/page.tsx` | admin + customer (different content) | Greeting header + quick actions. Admin: stat cards Customers / Active accounts / Documents / Storage used, recent documents (5), recent customers (5) with status badges. Customer: My account / Access / My documents / Storage cards, recent documents, profile card. Data from `GET /user/get?size=100` (admin only) + `GET /storage/getFiles?size=100`; **counts are derived client-side from at most 100 rows** (`TotalCount` ignored — see §7). Loading skeletons, empty states, partial-failure info alert. |
| `/users` | `frontend/app/users/page.tsx` | admin (customer sees "Administrators only" empty state with My profile / My documents links — live-verified) | Customers table (avatar, name, email, phone ≥md, company ≥lg, role badges ≥sm, status), server search box (name/email/phone/company, clear button, result count, empty/no-match states), "New customer" modal: First/Last/Display name, Email, Phone, Company, optional initial password (min 8), Active checkbox (**checked by default in UI**, backend default is false). Create → success toast + list reload; errors inline in modal. Fetches `size=100`, **no pagination UI**. |
| `/users/[id]` | `frontend/app/users/[id]/page.tsx` | admin any customer; customer own id only ("My profile") | Profile hero (avatar, name, email·phone·company, status+role badges, Documents link `→ /documents?userId=<id>`, admin-only Delete with confirm dialog). Edit form: 10 core fields (First/Last/Display name, Email, Phone, Date of birth, NRIC, Company, Address, Nationality) + New password (blank = keep) + admin-only Active checkbox. "Trust & finance fields" card: 15 fields (CBC, Finance, CapitalGainTax, StampFees, AntiMoneyLaundering, Abritration, SecurityDeposit, OffStoreFees, ReleaseForm, ConveyanceFee, AuditingReport, Cessation, OrientalTravel, VivaLeConciergeClub, Nixdax) — editable for admin, **disabled/read-only for customer** (live-verified both). 4 embedded lists (Financial summary, Service analysis, Primary entity, Third party entity) shown as read-only tables (Field/Amount/Active badge, entry count) — **no add/edit/remove UI for embedded entries**. Save → toast "Saved. Embedded and unknown existing fields were preserved."; error → alert + error toast. Skeleton while loading; not-found/access empty state. |
| `/documents` | `frontend/app/documents/page.tsx` | admin + customer | Upload card: admin must pick customer from dropdown (populated `GET /user/get?size=100`), customer uploads to self implicitly; drag-and-drop / browse dropzone (keyboard accessible), selected-file chip with size + remove, accept list mirrors backend, Upload button disabled until file chosen. List card: admin filter-by-customer dropdown (honours `?userId=` from profile), count + total size, table File (type badge, name, mobile size/date subline), Size ≥sm, Customer ≥md (admin), Uploaded ≥lg, Download + Delete actions (icon-only on mobile), delete confirm dialog, per-file downloading spinner, success toasts. Fetches `size=100`, **no pagination, no filename search UI** (backend supports `keyword`), no preview/rename. Wrapped in `Suspense` with page skeleton. |

There is **no public/marketing website, no contact page/form, no signup,
activation, forgot-password, login-log, settings, or admin-account
management page** in the new frontend. Root layout
(`frontend/app/layout.tsx`) only sets metadata ("Cranfield Portal") and the
toast provider. There is **no Next middleware** — route protection is
client-side in `AppShell` (below); the API guard is the real boundary.

### 1.2 Shell, role nav, session (`frontend/components/layout/AppShell.tsx`, `frontend/lib/auth.ts`, `frontend/lib/api.ts`)

- `AppShell` wraps dashboard/users/detail/documents. On mount: no
  `login_token` in localStorage → redirect `/login`; else validates via
  `GET /auth/me`, shows `PageSkeleton` until ready, on failure clears
  session + redirect `/login`. So a stale/expired token never renders data.
- Nav by role (`navFor`): everyone gets Dashboard + Documents; admin gets
  **Customers** (`/users`, matches `/users/*`); non-admin gets **My profile**
  (`/users/<own id>`). Sidebar labels "Administrator portal" /
  "Customer portal", user card with avatar/name/email/role badges, Sign out.
  Note: any non-admin role (e.g. `appuser`-only) is treated as "customer"
  by the UI.
- Sign out = clear localStorage (`login_token`, `refresh_token`,
  `session_user`) + redirect `/login`. **No server logout call** (none
  exists); JWT stays valid until expiry if copied. Live-verified token cleared.
- Session storage: access + refresh tokens in `localStorage`
  (`frontend/lib/auth.ts`). Frontend **never calls `/auth/refresh`** — the
  refresh token is stored but unused, so the session effectively ends at
  JWT expiry (default 7d) and the user must log in again.
- `apiFetch` (`frontend/lib/api.ts`): attaches `Authorization: Bearer`,
  JSON-encodes plain bodies, passes `FormData` through, throws
  `Error(body.message || "Request failed (<status>)")`. No automatic
  401→refresh/redirect handling inside `apiFetch` (pages surface the error;
  `AppShell` re-validates only on mount/navigation remount).
  `downloadFile` fetches with auth header → blob → temporary `<a download>`.
  Types: `UserRecord`, `FileRecord`, `PropertyItem`, `ApiEnvelope`
  (`{IsSuccess, Data, TotalCount?}`), `formatBytes`.

### 1.3 Reusable UI design system (`frontend/components/ui/*`, `frontend/components/brand.tsx`, `frontend/app/globals.css`)

Barrel export `components/ui/index.ts`. Navy/gold theme tokens, serif
display font (Georgia), card/lift/modal shadows, fade/scale/drawer/toast
animations, gold `:focus-visible` ring, `prefers-reduced-motion` support,
stagger helper. Components:

- `avatar.tsx`: `Avatar` (initials, deterministic palette, sm/md/lg), `initialsOf`.
- `badge.tsx`: `Badge` (navy/gold/green/red/slate, optional dot),
  `StatusBadge` (Active/Inactive), `RoleBadges` (maps roles to labels;
  `annonymous`/`appuser` not shown as primary badges in lists — customer
  rows show "Customer", admin shows "Admin").
- `button.tsx`: `Button` (primary/gold/secondary/ghost/danger/dangerGhost,
  sm/md/lg, `loading` spinner + `aria-busy`), `ButtonLink`, `IconButton`,
  `buttonClasses`.
- `card.tsx`: `Card`, `CardHeader` (title/description/action), `StatCard`
  (label/value/hint/icon/accent).
- `feedback.tsx`: `Spinner`, `Alert` (error `role=alert` / info
  `role=status`), `EmptyState` (icon/title/description/action), `Skeleton`,
  `TableSkeleton`, `PageSkeleton`.
- `field.tsx`: `Field` (label/htmlFor/hint), `Input`, `Textarea`, `Select`,
  `Checkbox`.
- `icons.tsx`: 22 inline SVG icons (dashboard, users, user, folder, file,
  shield, search, plus, x, menu, logout, download, upload, trash, arrows,
  check, alert, eye/eye-off, lock, chevron-down).
- `modal.tsx`: `Modal` (backdrop, Escape to close, `role=dialog`
  `aria-modal`, close button, wide variant), `ConfirmDialog`
  (title/message/confirm label/busy).
- `page-header.tsx`: `PageHeader` (eyebrow/title/description/actions).
- `table.tsx`: `TableWrap` (horizontal scroll container), `Thead`, `Th`,
  `Td`, `Tr`.
- `toast.tsx`: `ToastProvider` + `useToast` — success/error toasts,
  auto-dismiss 4.5s, `aria-live=polite`, dismiss button.
- `brand.tsx`: `BrandMark` (shield SVG), `BrandLockup` (dark/compact variants).
- `lib/cn.ts`: class-name joiner.

### 1.4 Responsive / mobile (live, 390×844 + code)

- Desktop: fixed 288px (`w-72`) sidebar ≥lg, content max-w-6xl, sticky
  blurred topbar with breadcrumb section + user identity.
- Mobile: sidebar hidden; topbar with hamburger + compact brand + avatar;
  slide-in drawer (84vw, max 320px) with backdrop, Escape close, body
  scroll lock, closes on navigate. Login brand panel hidden <lg, compact
  brand above card. Tables hide lower-priority columns by breakpoint and
  scroll horizontally inside `TableWrap`; stat grid 2-col → 4-col at xl;
  forms 1→2→3 col. Touch targets mostly ≥40px (`min-h-10/11`).
- Live overflow check: `scrollWidth == innerWidth` on mobile login,
  dashboard, users and desktop dashboard — no horizontal page overflow.
  Screenshots: `new-mobile-login.png`, `new-mobile-dashboard.png`,
  `new-mobile-drawer.png`, `new-mobile-users.png`.

### 1.5 Loading / error / toast behaviour (summary)

Skeletons for shell, dashboard stats/lists, users/documents tables, detail
page; button loading states (sign-in, search, create, save, upload,
download, delete); inline `Alert` for page/form errors; toasts for create
customer, save profile, delete customer, upload, delete document;
empty states for no customers / no search match / no documents /
admin-only / not-found. Login error is the backend generic message.
Only console errors in the whole Playwright run: two expected 401 resource
logs (wrong-password attempt + unauthenticated bounce); no page errors.

---

## 2. Backend API (complete endpoint inventory)

App wiring `backend/src/app.ts`: CORS allowlist (`http://localhost:3100`,
`http://127.0.0.1:3100`, plus comma-separated `FRONTEND_ORIGIN`;
credentials true; disallowed origin → error → **500**, live-verified, no
`Access-Control-Allow-Origin`), JSON body limit 2 MB, routers `/auth`,
`/user`, `/storage`, JSON 404 `{message:"Not found"}`, error handler logs
and returns generic 500 `{message:"Internal server error"}`.
No helmet/security-headers middleware, no rate limiting, no request
validation library. Auth middleware `backend/src/middleware/auth.ts`:
`requireAuth` (Bearer JWT verify → `req.auth {UserId,UserName,Roles}`,
else 401 `{message:"Unauthorized"}`); `requireRole` exists but is
**unused** — role checks are inline `isAdmin()` in each router.
Entry `backend/src/index.ts`: loads `backend/.env`, connects Mongoose with
`autoIndex:false`, listens `PORT` (4100).

### 2.1 Public / auth (`backend/src/routes/auth.ts`, `backend/src/lib/tokens.ts`)

| Method + path | Guard | Request | Response / behaviour | Live |
|---|---|---|---|---|
| `GET /health` | public | — | 200 `{ok:true, service:"cranfield-rebuild-backend"}` | ✔ 200 |
| `GET /` | public | — | same as `/health` | ✔ 200 |
| `POST /auth/token` | public | `{Email, Password, GrantType?}` (GrantType ignored) | 200 `{login_token, refresh_token, user:{id,DisplayName,Email,Roles}}`; writes one `userloginlogs` row. Any failure (missing fields, unknown email, no password hash, wrong password, **inactive customer**) → 401 `{message:"Incorrect email or password"}` (identical, anti-enumeration). | ✔ admin+customer+temp login; wrong/unknown/missing/inactive all same 401 |
| `POST /auth/login` | public | same | alias of `/auth/token` | ✔ 200 |
| `POST /auth/refresh` | refresh token in body (no Bearer guard) | `{RefreshToken}` or `{refresh_token}` | 200 `{login_token}` (new JWT, same claims). Unknown/expired → 401 `{message:"Refresh token expired, login again to continue"}`. Store is **in-memory Map**, TTL 50,000s (~13.9h), **no rotation — same refresh token reusable** (live-verified), lost on backend restart, single-instance only. No new refresh token issued. | ✔ valid/reuse 200, bogus 401 |
| `GET /auth/me` | Bearer | — | 200 `{id, DisplayName, Email, Roles}` from DB by token `UserId`; user gone → 401. | ✔ 200; unauth/bad token 401 |

JWT (`lib/tokens.ts`): HS256 via `jsonwebtoken`, secret from env
`JWT_SECRET` (throws if unset), claims exactly `{UserId, UserName, Roles}`
+ iat/exp, expiry env `JWT_EXPIRES` default `7d` (live token TTL = 7.00
days). Password check `bcrypt.compare` (bcryptjs) against
`users.Password`; new hashes `bcrypt.hash(...,10)`.
**Absent (all live-probed 404):** `POST /auth/signup`,
`POST /auth/setPassword` (activation), `POST /auth/getloginlog`,
`POST /auth/logout`, anonymous-token minting (`GET /auth/anonymous` 404;
no code path issues `annonymous` tokens — the role string only survives
inside existing/new customer `Roles` arrays), password reset/forgot,
email verification. `createCustomer` still stamps `ActivationId` +
10-day `ActivationIdExpiry`, but nothing can redeem it yet — a customer
created **without** an initial password currently has no way to set one
(admin must set/reset it via update).

### 2.2 Users (`backend/src/routes/users.ts` — whole router behind `requireAuth`)

Envelope `{IsSuccess:true, Data, TotalCount?}`; errors `{message}`.
`sanitize()` strips `Password`, `ActivationId`, `ActivationIdExpiry` and
adds `ItemId=_id`; list rows use a fixed projection (`listItem`).
Allow-lists: `CUSTOMER_EDITABLE` (10 core fields), `ADMIN_EDITABLE`
(core + 15 trust fields + `Active` + `Roles` + 4 embedded lists);
`FORBIDDEN` (`_id`, activation fields, all `RolesAllowed*/IdsAllowed*`,
timestamps, `__v`) never accepted. Updates are `$set` of sent allow-listed
fields only.

| Method + path | Role rule | Request → response | Live |
|---|---|---|---|
| `GET /user/get?size&page&keyword` | **admin only** (else 403) | Customers only (`Roles` contains `customer` — admin/appuser-only accounts never listed), sorted `createdAt` desc, paging size default 50 max 100. `keyword` = case-insensitive regex-escaped substring over FirstName/LastName/DisplayName/Email/Phone/NameOfCompany. → `{Data:[listItem], TotalCount}` | ✔ total=2; `keyword=demo cust`→1; `keyword=.*`→0 (escaped); customer 403; unauth 401 |
| `GET /user/getById/:id` | admin any; non-admin **self only** (else 403) | → full sanitized record incl. trust fields, embedded lists, permission arrays, timestamps; 404 if absent | ✔ self 200, cross both ways 403, nonexistent 404, unauth 401 (old commented-out guard now enforced) |
| `POST /user/getByEmail` | **admin only** | `{Email}` validated (400 `Please enter correct email`), 404 if absent → sanitized record | ✔ 200/400/404; customer 403 |
| `POST /user/createCustomer` | **admin only** | Requires FirstName, LastName, valid Email (400s); duplicate email 409; optional Password ≥8 (400 if shorter) else hashes a random UUID (unusable until activation exists); optional Phone/DateOfBirth(valid date)/NRIC/NameOfCompany/CBC/Finance(number)/CapitalGainTax/Address/Nationality/Active(default **false**). Forces `Roles:["appuser","annonymous","customer"]`, `RolesAllowedTo{Read,Update,Write}:["admin"]`, empty embedded lists, `ActivationId`+10d expiry, string GUID `_id`. → 201 sanitized record. **No email sent.** | ✔ 201 roles/active correct, no hash/activation in response; duplicate 409; bad email 400; short pw 400; customer 403; temp could log in with set password |
| `POST /user/update`, `PUT /user/update`, `PATCH /user/update`, `PUT /user/:id`, `PATCH /user/:id` | admin any; non-admin self only (403 cross). Non-admin sending `Roles`/`Active`/forbidden fields → **403 `Forbidden field: X`** (explicit, not silent). Trust/embedded fields from non-admin are silently ignored (not in allow-list). | Id from `:id` or body `ItemId/_id/id` (400 if missing), 404 if absent. Validates Email format + uniqueness vs other users (409), DateOfBirth, Finance number, Active boolean, Roles string[], embedded lists must be arrays (each item normalised to keep extra keys + `FieldName/FieldAmount/IsActive`). Non-empty `Password` ≥8 → rehash; blank/absent keeps hash. No effective changes → returns current record. → sanitized updated record. Admin **can** edit embedded lists + Roles via API even though UI cannot. | ✔ temp PATCH own Phone 200; Roles/Active escalation 403; CBC attempt 200 but value unchanged; cross update 403; admin set Active=false → login blocked generic 401 |
| `POST /user/delete`, `DELETE /user/:id` | **admin only**; cannot delete self (400) | Id from param/body; 404 if absent → `{Data:{ItemId, Deleted:true}}`. **No cascade**: documents/`fileinfos` of the user remain (admin still lists them; owner name lookup just misses). | ✔ temp deleted, then getById 404; customer delete 403; admin self-delete 400 |

Search is only via `GET /user/get?keyword=` (no separate search endpoint).
No bulk import/export, no admin-account creation/listing, no role-management
endpoint beyond admin `Roles` in update.

### 2.3 Documents / storage (`backend/src/routes/storage.ts` — whole router behind `requireAuth`)

Ownership model: `fileinfos.IdsAllowedToRead` contains uploader id +
customer id; access = admin **or** own id in that array.
`RolesAllowedToRead/Delete:["admin"]` are written but **not consulted** for
decisions. List items expose `ItemId,_id,FileName,FileSize,
IdsAllowedToRead,createdAt,updatedAt` + resolved `Owners`
(id/DisplayName/Email) — `FileLocation` is **not** exposed.
Upload rules: single file, field name `file`, **10 MB max** (413
`File too large`), extension allow-list `.pdf .png .jpg .jpeg .webp .gif
.doc .docx .xls .xlsx .txt .csv` **and** MIME allow-list (`image/*`,
`text/*`, pdf/msword/docx/xls/xlsx, `application/octet-stream`) else 400;
original filename kept after stripping any client path; stored as
`<uploadRoot>/<guid>/<original name>` via `.tmp` staging + rename;
`FileLocation` = absolute folder path + trailing separator (old shape),
`_id` = same guid. Root = env `SRORAGE_LOCATION` (old spelling) or
`UPLOAD_DIR`, else `backend/uploads` (git-ignored).

| Method + path | Role rule | Request → response | Live |
|---|---|---|---|
| `POST /storage/uploadFile` (multipart `file` + `customerId`) | admin: any **existing** customer (404 `Customer not found`; omitted → own id). Customer: forced self; naming another customer → 403. No file → 400. | → 201 `{Data:{FileId, ...fileItem, Owners}}` | ✔ admin→temp 201; temp own 201; `.exe` 400; `.txt` with exe MIME 400; 10MB+1 → 413; customer-for-other 403; nonexistent customer 404; no file 400; unauth 401 |
| `GET /storage/getFiles?size&page&keyword&userId` | admin: all, or filtered by `userId`; non-admin: **forced own** (`userId` param ignored) | `keyword` regex-escaped substring on `FileName`; paging default 50 max 100, `createdAt` desc → `{Data, TotalCount}` | ✔ admin total=1 with Owners; temp sees own 1; demo customer sees 0 (temp file invisible); keyword filter 200 |
| `GET /storage/getFilesByUser/:userId` | admin any; non-admin self only (403 cross) | same list shape scoped to that user | ✔ admin 200; cross 403; unauth 401 |
| `GET /storage/getFile/:fileId` | admin or owner; **anyone else 404** (existence not leaked) | Streams file as attachment (`Content-Disposition: attachment; filename=...`), `X-Content-Type-Options: nosniff`. Disk path resolved from stored `FileLocation`+basename of `FileName` and **must stay inside upload root**, else 404; metadata without disk file → 404 `File not found on server`. | ✔ owner download bytes identical, disposition+nosniff present; cross-user 404; after delete 404; unauth 401 |
| `DELETE /storage/deleteFile/:fileId` and `GET /storage/deleteFile/:fileId` (old path kept) | admin or owner; else 404 | Deletes disk file + empty guid folder + metadata → `{Data:{FileId, Deleted:true, DiskFileRemoved}}`. Note state-changing **GET alias** remains (Bearer header still required). | ✔ admin DELETE 200 `DiskFileRemoved:true`; owner GET-alias delete 200; cross DELETE 404; unauth 401 |

### 2.4 Email / contact / login log / feature map

- **Email/contact: absent.** No `POST /business/sendEmail` (404 live), no
  SMTP code/config use, no contact endpoint or UI. `Contact` model exists
  (§3) but is never read/written by any route.
- **Login log: write-only.** Successful login inserts
  `{_id:guid, UserId, DisplayName, LoginTime}` into `userloginlogs`
  (counts §8 prove writes). No read endpoint (`/auth/getloginlog` 404),
  no UI. Failed logins are not logged.
- **FeatureEndpointMap: preserved, not enforced.** Model defined, 10 rows
  present locally, but no code reads it — authorization is purely
  JWT roles + inline admin/self/owner checks. Per-endpoint feature-map
  gating from the old system is **not** reproduced (documented in
  `docs/SCHEMA-MAPPING.md` as a later-phase decision).

---

## 3. Database mapping (`backend/src/models/index.ts`, `docs/SCHEMA-MAPPING.md`)

- Exact old collection names: `users`, `fileinfos`, `contacts`,
  `userloginlogs`, `featureendpointmaps` (Mongoose `collection:` pinned;
  phase-1 test asserts all five). All `_id` are **strings** (GUID-style),
  new ids `randomUUID()`.
- Every schema: `strict:false` (unknown/existing fields survive saves),
  `autoIndex:false` (schema-level, `mongoose.set`, and connect option —
  app never creates/changes indexes; consequently **no unique index on
  Email** — duplicate check is application-level count-then-insert, racy
  under concurrency), `timestamps:true` (createdAt/updatedAt).
- Root permission fields on User/FileInfo/Contact/UserLoginLog:
  `RolesAllowedTo{Read,Write,Update,Delete}: string[]`,
  `IdsAllowedTo{Read,Write,Update,Delete}: string[]` — stored/preserved;
  only `IdsAllowedToRead` (files) actually drives a decision.
- `users` fields exactly as old, spellings preserved (`Abritration`,
  role `annonymous`): strings FirstName, LastName, DisplayName, Email,
  Phone, Password (bcrypt hash), ActivationId, NRIC, NameOfCompany, CBC,
  OrientalTravel, VivaLeConciergeClub, Nixdax, CapitalGainTax, Cessation,
  StampFees, AntiMoneyLaundering, Abritration, SecurityDeposit,
  OffStoreFees, ReleaseForm, Address, Nationality, ConveyanceFee,
  AuditingReport; `ActivationIdExpiry:Date`, `Active:Boolean`,
  `Roles:[String]`, `DateOfBirth:Date`, `Finance:Number`; embedded
  `FinancialSummaryList / ServiceAnalysisList / PrimaryEntityList /
  ThirdPartyEntityList` of Property subdocuments
  `{FieldName:String, FieldAmount:String, IsActive:Boolean}` (subdoc
  schema also `strict:false`, default `[]`). Note `CapitalGainTax` is
  `String` in schema; create/update pass client value through Mongoose
  casting.
- `fileinfos`: root fields + `FileName, FileLocation, FileSize:Number`.
  `contacts`: root + Name/Email/Phone/Subject/Message/CompanyName.
  `userloginlogs`: root + UserId/DisplayName/LoginTime:Date.
  `featureendpointmaps`: `_id, FeatureId, FeatureName, APIToAccess, RoleName`
  (no root fields).
- Embedded fields status: **view** — yes, read-only tables in profile;
  **edit** — no UI; backend admin-only via update allow-list (items keep
  unknown keys); customer edits silently dropped; profile save from UI
  never sends the lists, and `$set`-only updates leave them (and any
  unknown fields) untouched — covered by phase-2 test "unknown + embedded
  fields survive" (passing) and live CBC-ignore probe.
- Password compatibility: same field, bcryptjs `compare` for login,
  `hash(cost 10)` for create/update — existing bcrypt hashes keep working
  by construction; local demo logins + phase-1 test ("login with local
  fake demo user (existing bcrypt hash)") pass. (Production hashes
  themselves were not — and must not be — tested here.)
- Scripts: `backend/scripts/copy-local-db.mjs` (collection copy old local
  → rebuild local, preserving ids), `seed-local.mjs` (fake demo users,
  refuses non-local URI, skips if users exist). `data/` + `uploads/`
  git-ignored.

---

## 4. Security: improvements vs typical old holes

1. Every non-public route guarded — old commented-out guards
   (`user/getById`, `storage/getFilesByUser`, `storage/getFile`,
   `storage/deleteFile`, `auth/refresh` contract) are now authenticated
   and ownership-checked; unauth probe: 12/12 protected routes → 401.
2. Cross-user isolation enforced server-side: profile read/update 403,
   file list scoped, file download/delete cross-user 404, customer upload
   forced to self, escalation fields (`Roles`/`Active`/permission arrays)
   → 403. UI hiding is never the only barrier (customer direct `/users`
   shows admin-only state **and** API returns 403).
3. No credential leakage: `Password`/`ActivationId*` stripped from every
   user response (live-checked list/detail/create/update), `FileLocation`
   not exposed, generic login error (unknown = wrong = inactive =
   missing), inactive customers cannot sign in.
4. Input hardening: allow-list updates (mass-assignment blocked),
   email/date/number/boolean/array validation, duplicate-email 409,
   regex-escaped search keywords (`.*` matched nothing), JSON 2 MB cap,
   CORS origin allowlist, admin self-delete blocked.
5. Upload/download hardening: extension **and** MIME allow-lists, 10 MB /
   1-file limits, filename path-stripping, staging dir + guid folder,
   download path must resolve inside storage root (stored-metadata
   traversal blocked), attachment disposition + `nosniff`.
6. Secrets hygiene in repo shape: `.env`/`.env.local`/`data`/`uploads`
   git-ignored, `.env.example` placeholders only, seed refuses non-local
   DB, JWT secret required from env (no hardcoded fallback).

## 5. Known limits / gaps / risks (new stack as-is)

**Missing features (old-system parity gaps):**
- No signup, activation/`setPassword`, forgot/reset password — customers
  created without a password are stuck until an admin sets one.
- No anonymous token (if the public site needs it, it will break).
- No email sending, no contact form/`contacts` use, no login-log viewing.
- No FeatureEndpointMap enforcement; `RolesAllowed*/IdsAllowed*` (except
  file `IdsAllowedToRead`) not enforced.
- No public website in this rebuild (portal only, by design so far).
- No embedded-list editing UI; no Roles editing UI; no admin-account
  management (admins neither listed nor creatable in UI/API);
  `/user/get` lists customers only.
- No pagination UI anywhere; dashboard/users/documents/dropdowns cap at
  **100 rows** (dashboard totals silently undercount beyond 100
  customers/documents; backend paging exists but UI never pages).
  No document filename search UI, preview, rename, or bulk ops.
  Single-file upload only.

**Session/auth limits:**
- Refresh tokens in-memory (restart = all refresh tokens dead,
  single-instance only), **no rotation/reuse detection** (reuse live-proven),
  frontend never refreshes anyway; no server logout/revocation — JWT
  (default 7d) valid until expiry even after sign-out if copied.
- Tokens in `localStorage` (XSS-readable); no httpOnly cookie option.
- No login rate-limiting/lockout/CAPTCHA, no password complexity policy
  (min 8 only when set through API), no MFA.

**Hardening / correctness notes:**
- **Demo login hint with working demo credentials hardcoded in
  `frontend/app/login/page.tsx`** — fine locally, must be removed (and
  demo accounts not seeded) before any real deployment.
- No security-headers middleware (only download `nosniff`); CORS
  rejection surfaces as 500 instead of a clean CORS denial.
- State-changing `GET /storage/deleteFile/:id` alias retained for old
  compatibility (mitigated by Bearer-header auth, still poor practice).
- Upload trust: MIME is client-declared and `application/octet-stream`
  is allowed (for Office files); no content sniffing/AV scan. Stored
  files are only ever served as attachments with `nosniff`.
- `FileLocation` stores an **absolute** path: pre-existing production
  metadata will only download if the new `SRORAGE_LOCATION`/`UPLOAD_DIR`
  root matches/contain those paths — otherwise 404 by design. Uploaded
  files themselves must come from client/hosting (not in source ZIP).
- Duplicate-email guard is check-then-insert with no unique index
  (`autoIndex:false`) — concurrent creates could duplicate.
- Deleting a user orphans their documents (old behaviour, kept
  deliberately); failed-login attempts are not logged; `requireRole`
  helper unused (inline checks instead).
- Frontend build was **not re-run** in this audit: `next start` is
  serving the existing `.next` build (BUILD_ID dated 2026-12-25 00:01)
  and rebuilding would overwrite it under the running server. Lint +
  typecheck were run instead (§6); the served build itself was
  live-tested end-to-end.

---

## 6. Tests present + run

Backend (`backend/package.json` `npm test` =
`tsx --test src/phase1.test.ts src/phase2.test.ts`, Node test runner,
hits live backend+local Mongo, creates and cleans its own temp records,
asserts user/file counts restored). **Run in audit: 12/12 pass** (~1.1s):
collection names exact; health; demo login with existing bcrypt hash;
generic error parity; missing-token 401; unauthenticated users/documents
401; admin creates customer + hash never returned + duplicate 409;
admin list/search/detail + customer cannot list/create/delete/getByEmail;
customer self-only read/update + cross/escalation denied; blank-password
update keeps login + unknown/embedded fields survive; upload→list→
download bytes match→cross-user denied→delete; admin deletes temp customer.

Frontend: **no unit/e2e tests in repo.** `npm run lint` → pass (0 errors),
`npm run typecheck` (`tsc --noEmit`) → pass. `npm run build` not re-run
(reason §5); existing production build served all live tests.

Audit's own live tests (not in repo): API probe 84 checks (§2 "Live"
column) + Playwright flow (§7). Probe/PW scripts were run from `/tmp` on
the home PC and removed after; copies kept with this draft
(`probe.mjs`, `pw.mjs` in the audit folder).

## 7. Live test narrative (Playwright, Chromium, home PC)

Desktop 1440×900: `/` → `/login` (brand panel + demo chips visible);
wrong password → generic "Incorrect email or password", stayed on login;
Admin chip → dashboard (2 customers, 2 active, 0 documents, 0 B, recent
customers with Active badges, empty-documents state); Customers →
search "Demo" → 2 rows (Demo Customer + Second Customer via "Second Demo
Ltd" company — correct substring match) with `2 customers for "Demo"`;
open Demo Customer → profile hero, core form, trust fields enabled for
admin, 4 embedded lists present; Documents (via profile link, customer
preselected) → upload `audit-ui.txt` (19 B) → row + "Uploaded
audit-ui.txt" toast → Download saved file content byte-identical
(`ui-upload-bytes-456`) → Delete + confirm → row gone. Sign out → login,
token cleared. Customer chip → customer dashboard (My account/Access/My
documents), My profile (trust `CBC` disabled, core fields enabled),
direct `/users` → "Administrators only", My documents empty state.
Mobile 390×844: login (no brand panel), admin dashboard 2-col stats,
drawer opens with nav + user card + sign out, Customers table usable;
no horizontal overflow anywhere checked. Console: only the two expected
401 resource logs; zero page errors.

## 8. Data counts before / after (local Mongo `:27018`, `cranfield_local`)

| Collection | Before | After | Note |
|---|---|---|---|
| `users` | 3 (Local Admin, Demo Customer, Second Customer) | 3 | temp `audit-temp@local.test` created, tested, deleted; 0 audit users remain |
| `fileinfos` | 0 | 0 | probe + UI files uploaded/downloaded/deleted; `backend/uploads` empty after |
| `contacts` | 0 | 0 | untouched |
| `featureendpointmaps` | 10 | 10 | untouched (preserved, unenforced) |
| `userloginlogs` | 71 | 82 | +11 = successful audit/test logins (probe, Playwright, backend tests). Left in place deliberately — it is the login audit trail; deleting it would falsify the log. |

Git status clean after audit; no code changed. Servers (Mongo 27018,
backend 4100, frontend 3100) were already running and **left running**;
`/health` 200 and `/login` 200 re-verified at the end.

## 9. Screenshots (`~/workspace/cranfield-audit-2026-12-25/`)

`new-login.png`, `new-login-wrong-password.png`,
`new-dashboard-admin.png`, `new-users.png`, `new-users-search.png`,
`new-user-detail.png`, `new-user-detail-full.png`, `new-documents.png`,
`new-documents-uploaded.png`, `new-documents-after-delete.png`,
`new-dashboard-customer.png`, `new-my-profile.png`,
`new-documents-customer.png`, `new-mobile-login.png`,
`new-mobile-dashboard.png`, `new-mobile-drawer.png`,
`new-mobile-users.png` (17 PNGs, visually spot-checked: login, admin
dashboard, users search, documents uploaded+toast, user detail, customer
dashboard, mobile dashboard, mobile drawer).
