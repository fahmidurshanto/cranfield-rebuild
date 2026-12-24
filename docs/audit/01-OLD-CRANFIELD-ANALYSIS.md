# 01 — OLD Cranfield Analysis (website + Angular portal + NestJS backend)

_Audit 2026-12-25. Source: `/media/fahmidurshanto/fahmidurs_drive/client_projects/cranfield` on home PC (sanitised local copy, fake data). Read-only audit; production untouched; no secret values._

# OLD Cranfield — meticulous inventory (old-vs-new audit denominator)

Date: 2026-12-25 (Asia/Dhaka). Source inspected read-only on home PC (`pop-os`):
`/media/fahmidurshanto/fahmidurs_drive/client_projects/cranfield`
(`website/` static, `frontend/` Angular 8 + Fuse portal, `backend/` NestJS 9,
`local-run.js` local fake-data runner). Production was not touched; no secret
values are recorded (presence/names only).

## 0. Local-run adaptations already present in this copy (not original code)

These differ from the original ZIP and must not be credited to the old system:

- `backend/.env` is a local fake env (keys in §6); `backend/src/services/redis-helper.service.ts`
  was modified 2026-12-24 to support `REDIS_MODE=memory` and env-based Redis
  host/port/password. The original file had hardcoded Redis credentials
  (presence confirmed in the 2026-12-24 ZIP analysis; values not recorded).
- All three `frontend/src/environments/environment*.ts` now point
  `BusinessService` at `http://localhost:3000/` (originally dev+prod both
  pointed at the live API).
- `local-run.js` starts a persisted local MongoDB (`data/mongo`, db
  `cranfield_local`), seeds 3 fake users (1 admin `admin@local.test`, 2
  customers) + 10 `featureendpointmaps` rows if empty, then runs
  `backend/dist/main.js` on :3000. It never uses production DB/Redis/.env.
- Servers were already running before this audit and were left running:
  website python http.server :8080 (127.0.0.1), portal `ng serve` :4200
  (Node 12.22.12 via nvm), backend :3000 (Node 24). All returned 200.

Live verification done this audit (local fake data only, temp data cleaned):
unauthenticated guard probes, temp admin/customer login + API probes,
Playwright (system Chrome) screenshots (§9). DB counts before = after cleanup:
`users 3, fileinfos 0, contacts 0, userloginlogs 2, featureendpointmaps 10`;
`backend/uploads/` empty again. In-memory refresh-token entries for the temp
logins remain in the backend process until their 50,000s TTL (no revocation
API exists — itself a finding); temp users/logs/files/dirs were deleted.

---

## 1. REAL use cases — portal/backend (denominator)

Tags: [UI] portal screen, [API] backend-only, [UI+API] both. Root
`GET /` "Hello World!" is not counted.

1. **Login + role redirect** [UI+API] — email/password; admin → `/dashboard`,
   customer → `/users/dashboard` (customer wins if both roles, see bugs);
   inactive customer blocked ("Your account is disabled"); wrong credentials
   toast "Incorrect email or password", password field cleared.
2. **Access-token refresh on 401 with one retry** [UI+API] — interceptor
   exchanges stored refresh token at `auth/refresh`, saves new login token,
   replays original request; refresh failure clears storage → login page.
3. **Logout** [UI] — toolbar menu; clears `login_token`, `refresh_token`,
   `user_displayName` from localStorage, routes to login. No server revocation.
4. **Admin login-activity dashboard** [UI+API] — counts of logins in last
   24h / 1 week / 6 months + daily "User login timeline" line chart
   (zero-filled from 2024-09-01), computed client-side from all login logs.
5. **Admin lists customers** [UI+API] — only users with `customer` role;
   table avatar/name/email (+ `finance` "Accumulated Total Disbursement" USD
   and `activestatus` "Account" columns defined/`fxShow.gt-lg`, not visible
   in the 1440px screenshot); row click → customer detail. No search
   (commented out), no pagination UI (backend default returns all, §5).
6. **Admin adds a customer** [UI+API] — `person_add` FAB → "New User" dialog,
   Personal section only: first/last name, phone, email, NRIC, address,
   nationality, password (required, min 6). Calls public `auth/signup`, so
   the customer is **Active immediately** with admin-chosen password; finance/
   entity/service lists in the form model are not shown and not sent.
7. **Admin customer-detail hub** [UI] — `/users/:id/details`, title
   "First Last", five boxes: Personal, Financial Summary, Entities,
   Service Analysis, Documents.
8. **Admin edits Personal + resets password** [UI+API] — same fields as (6);
   password optional on edit (blank = unchanged; non-blank re-hashed).
   Date-of-birth input is commented out; company/CBC/finance have form
   controls but no inputs.
9. **Admin edits Financial Summary rows** [UI+API] — repeatable
   FieldName + FieldAmount (USD) rows, add/remove; saved to
   `FinancialSummaryList`.
10. **Admin edits Entities rows** [UI+API] — Primary entities and
    "3rd Party Entities/ Marketing Agents", each repeatable FieldName +
    IsActive slide-toggle; saved to `PrimaryEntityList`/`ThirdPartyEntityList`.
11. **Admin edits Service Analysis rows** [UI+API] — repeatable
    FieldName + Field Value rows; saved to `ServiceAnalysisList`.
    (8–11: dialog is section-scoped, but SAVE always sends the whole
    `user/update` payload incl. all four lists.)
12. **Admin activates/deactivates a customer** [UI+API] — row `more_vert`
    menu Activate/Deactivate → `user/update {ItemId, Active}`; deactivated
    customer can no longer log in. No confirmation.
13. **Admin deletes a customer** [UI+API] — row menu Remove → confirm dialog
    → `user/delete`. Hard delete; customer's files/file-records not cleaned.
14. **Customer views own profile sections** [UI+API] — `/users/dashboard`
    hub (same five boxes, title "Dashboard"); Personal/Financial Summary/
    Entities/Service Analysis open read-only view dialogs (label:value,
    entities Active/Inactive text, no SAVE). Data via `user/getById/<own id
    from JWT>`.
15. **Customer lists/downloads own documents** [UI+API] — Documents box →
    `/users/<own id>/document` (same component as admin: upload and delete
    buttons are also shown to the customer).
16. **Per-customer document list** [UI+API] — `/users/:id/document`,
    "<FirstName>'s Documents", table File / Size (MB, 2dp), empty state
    "No Documents Available"; data via unauthenticated `getFilesByUser`.
17. **Upload a document assigned to a customer** [UI+API] — `+` FAB, hidden
    file input, any file type/size, single file; multipart `file` +
    `customerId`; list refreshes. No progress/validation/error toast path
    beyond promise rejection.
18. **Download a document** [UI+API] — cloud-download icon; blob fetch +
    FileSaver save under original filename; error toast "Somehting went
    wrong !" (sic).
19. **Delete a document** [UI+API] — trash icon, no confirmation, toast
    "File deleted"; backend deletes only the DB record, disk file remains.
20. **All-documents page** [UI+API] — `/documents` (no nav entry for any
    role; URL-only): role-filtered list (admin = all files, customer = own)
    with download only (no upload/delete).
21. **Public self-signup API** [API] — unauthenticated `auth/signup` creates
    an Active customer (`annonymous`+`customer`+`appuser`) with caller-chosen
    password; duplicate email → 409. No UI (register link commented out);
    this is also the endpoint the admin Add-User dialog uses (6).
22. **Admin create-customer + activation/set-password API** [API, broken
    chain] — `user/createCustomer` creates **inactive** customer,
    `Password: null`, `ActivationId` + 10-day expiry stored in DB and Redis
    (`ActivationId → userId`); `auth/setPassword {ActivationId, Password}`
    sets the hash. But: response does not return the ActivationId, no email
    is sent, no portal UI exists, and setPassword does **not** set
    `Active=true` — so the account still cannot log in. Not used by portal.
23. **Get user by email** [API] — `user/getByEmail` (admin per permission
    map) returns a subset record; 404 if absent. No portal caller.
24. **Full user record incl. trust/finance scalars** [API; UI uses subset] —
    `user/getById` returns and `user/update` accepts fields the portal never
    shows/sends: DateOfBirth, NameOfCompany, CBC, Finance, OrientalTravel,
    VivaLeConciergeClub, Nixdax, CapitalGainTax, Cessation, StampFees,
    AntiMoneyLaundering, Abritration (sic), SecurityDeposit, OffStoreFees,
    ReleaseForm, ConveyanceFee, AuditingReport. (Portal update payload omits
    CBC/CapitalGainTax and all trust scalars; detail component drops them.)
25. **Anonymous site token** [API] — `auth/token {GrantType:
    "authenticate_site"}` returns login+refresh tokens whose payload is only
    `Roles:["annonymous"]` (no UserId). Guarded endpoints then 401 (user
    lookup fails); refreshable like a real session. No portal/website caller.
26. **Send email + save contact message** [API] — guarded
    `business/sendEmail` sends mail via SMTP **to the submitted Email**
    (not to the company) and saves a `Contact` record. No portal/website
    caller; no endpoint/UI ever reads contacts back (write-only).
27. **Login audit log** [API+UI] — successful password login writes
    `UserLoginLog {UserId, DisplayName, LoginTime}`; `auth/getloginlog`
    returns **all** logs (StartDate/EndDate required by DTO but ignored).
    Feeds use case 4. Failures/anonymous/refresh are not logged.
28. **DB-driven endpoint permission gating** [API] — `FeatureEndpointMap`
    rows (RoleName × APIToAccess) decide 403s in the JWT strategy (§5);
    no admin UI/API to manage rows — direct DB seeding required, otherwise
    every guarded endpoint 403s.
29. **Role-filtered file listing** [API+UI] — `storage/getFiles`: caller with
    `customer` role sees only files whose `IdsAllowedToRead` contains their
    id; non-customer (admin) sees all. Backs use case 20.

**Portal/backend denominator: 29 real use cases** (20 UI-facing incl.
orphan-route 20; 9 API-only/API-led: 21–29).

## 2. REAL use cases — public website (separate denominator)

Static Bootstrap site, 18 HTML files: **17 real pages + 1 orphan template
page** (`service.html`, §8). No forms anywhere, no API/fetch/ajax calls.

- W1. **Home** (`index.html`) — hero Owl carousel (4 slides, same
  "Cranfield Commonwealth Trust Limited / INCORPORATED WITH CRANFIELD
  COMMONWEALTH SOLUTIONS INC." caption), About CCTL, region cards
  EUROPE / AMERICAS & THE CARRIBEAN (sic) / ASIA PACIFIC all linking to
  `overview.html`, footer address + support email.
- W2. **Overview** (`overview.html`) — company pitch (25+ years, 300+
  resorts, ~750,000 consumers claims), capability list, team grid of 7
  named members with roles/photos.
- W3. **Shared Ownership Models (6 pages)** — Fractional Ownership,
  Timeshare Resorts & Clubs, Points Clubs, Mixed Use Developments,
  Condo Hotel, Private Residence Clubs; each breadcrumb hero + body copy,
  several with "How it works" sections.
- W4. **Services (5 pages)** — Flexible Legal Structures, System Integration
  Software, Secure Ecommerce Collection (Cardscape®), Management Fee
  Collection, Resale Stakeholder Services.
- W5. **Finance (3 pages)** — Escrow Services, Consumer Credit
  Administration, Consumer Finance.
- W6. **Contact** (`contact.html`) — "We look forward to hearing from you!" /
  "Send Your Message" heading but **no form/inputs at all**; only Address
  and Mail Us blocks (same as footer). Nothing is submittable.
- W7. **Customer Login link** — header link to the portal subdomain
  (`https://app.cranfieldcommonwealthtrustltd.com`) on all 17 real pages
  (visible text on 16; link present without that text on
  `finance/consumer-credit-administration.html`). Contact page's nav
  dropdown omits Mixed Use Developments (13 dropdown items vs 14 elsewhere).
- W8. **Dark/light theme toggle** — checkbox switch swaps `css/style.css` ↔
  `css/style-dark.css` (`#style-theme`), swaps logo variant, persists
  `localStorage.theme` (`white`/`dark`, default white) via `js/toggle.js`.
  (A second, commented-out `darkMode` mechanism sits in `js/main.js`.)
- W9. **Chrome/UX behaviour** — top nav (Home, Overview, 3 dropdowns,
  Contact, Customer Login), mobile collapse menu, sticky navbar on scroll,
  loading spinner, WOW scroll animations, back-to-top button, footer with
  address/support email/"Incorporated with Cranfield Commonwealth
  Solutions INC." Testimonial carousel/counter/lightbox code is loaded but
  no real page uses those widgets (only orphan `service.html`).

**Website denominator: 9 use cases over 17 real pages.**

---

## 3. Website inventory detail

Pages (title is "Cranfield Commonwealth Trust Limited" except contact +
service, which still say "LifeSure - Life Insurance Website Template";
hidden `<h*>LifeSure</h*>` template residue on every page):

| Page | Content |
|---|---|
| `index.html` | W1 |
| `overview.html` | W2 |
| `contact.html` | W6 |
| `shared-ownership-models/{fractional-ownership,timeshare-resorts-clubs,points-clubs,mixed-use-developments,condo-hotel,private-residence-clubs}.html` | W3 |
| `services/{flexible-legal-structures,system-integration-software,secure-ecommerce-collection,management-fee-collection,resale-stakeholder-services}.html` | W4 |
| `finance/{escrow-services,consumer-credit-administration,consumer-finance}.html` | W5 |
| `service.html` | orphan template page, §8 |

- Forms: **zero `<form>` elements in the whole site**; only inputs are the
  theme checkbox (17 pages) and, on `service.html`, a dead search box.
  Contact submissions therefore cannot reach `business/sendEmail` (26).
- Links: internal nav/footer links resolve except `/site.webmanifest`
  (referenced by index+overview, file absent) and `service.html` →
  `about.html` (absent, ×2). 158 `href="#"` placeholders site-wide.
  External: portal subdomain, Google Fonts (DM Sans/Inter), FontAwesome
  5.15.4, Bootstrap Icons 1.4.1 (CDN). `mailto:example@gmail.com` residue on
  overview/mixed-use/service; footer support email is plain text, not mailto.
- JS: jQuery + Bootstrap bundle, WOW, OwlCarousel, CounterUp, Waypoints,
  Easing, Lightbox (vendored in `lib/`); `js/main.js` (spinner, sticky nav,
  header/testimonial carousels, counters, back-to-top), `js/toggle.js` (W8).
  SCSS sources for Bootstrap vendored under `scss/` (build-time only).
- Footer address (all pages): Yorkville, Bay & Bloor, 1200 Bay Street,
  Suite 202, Toronto (postal code shown inconsistently "M5R 2A" / "M5R 2A5");
  support@cranfieldcommonwealthtrustltd.com.

## 4. Portal inventory detail (Angular 8.1.2, Fuse template, TS 3.4.5)

### Routes (no route guards anywhere — no `CanActivate` in the app)

| Route | Screen | Nav visibility |
|---|---|---|
| `` (root) | Login (`login-2`) | — |
| `/dashboard` | Admin login-stats dashboard | admin nav "Dashboard" |
| `/users` | Customer list | admin nav "Users" |
| `/users/:id/details` | Customer detail hub (admin edit) | via row click |
| `/users/:id/document` | Per-customer documents (upload/download/delete) | via Documents box |
| `/users/dashboard` | Customer own hub (view-only sections) | customer nav "Dashboard" |
| `/documents` | All documents (download only) | **no nav entry** |

Route-order note: `/users/dashboard` is declared after `:id/details` and
`:id/document` but still matches because those need a second segment.
Unknown URLs (e.g. commented-out register/forgot links) match nothing.
Direct unauthenticated navigation renders the shell; API 401s leave empty
screens (interceptor only redirects when a refresh attempt fails).

### Shell / role navigation

- Fuse vertical-layout-1, navbar "CCTL - User Portal", user display name +
  avatar in navbar and toolbar (from `localStorage.user_displayName`),
  toolbar user menu = Logout only (search/shortcuts/language/quick-panel
  toggle all commented out; quick-panel + theme-options panels exist in the
  layout but have no working opener).
- `adminNavigation` = Dashboard, Users. `customerNavigation` = Dashboard
  (`/users/dashboard`). Selected in `AppComponent.setUserSpecificNavigation`
  by decoding the JWT client-side; admin check first, then customer
  **overwrites** — a user with both roles gets customer nav + customer
  landing. No token → admin nav remains registered as default.
- Login screen hides navbar/toolbar/footer/sidepanel; "Welcome / Cranfield
  Commonwealth Trust Limited user portal. / LOGIN TO YOUR ACCOUNT", email
  (required+email) + password (required), LOGIN disabled while invalid.
  Remember-me, forgot-password, social login, register — all commented out.

### Services → API calls (complete list)

`LoginService.login` → `POST auth/token`; interceptor refresh →
`POST auth/refresh`; `ContactsService` → `GET user/get`,
`GET user/getById/:id`, `POST auth/signup` (add), `POST user/update`
(edit + activate toggle), `POST user/delete`; `DocumentService` →
`GET storage/getFiles`, `GET storage/getFilesByUser/:id`,
`GET storage/getFile/:id` (blob), `GET storage/deleteFile/:id`,
`POST storage/uploadFile` (FormData); `DashboardService` →
`POST auth/getloginlog`. Nothing calls `createCustomer`, `getByEmail`,
`setPassword`, `business/sendEmail`, or anonymous token.

### Auth mechanics (portal side)

- Tokens in **localStorage**: `login_token`, `refresh_token`,
  `user_displayName` (decoded from JWT `UserName` via jwt-decode, no
  signature check client-side). Roles/UserId read by decoding JWT wherever
  needed (nav, redirect, customer id).
- Interceptor adds `Authorization: Bearer <login_token>` to **every**
  request if present (including login/refresh), on 401 refreshes once and
  retries; if the refresh call itself 401s it clears storage and routes to
  login. No request queueing (parallel 401s → parallel refreshes).
- Toasts via MatSnackBar (2s, bottom-end) for login errors, user
  add/update errors (server `message` if present), file download/delete.

### Screen details

- **Users list**: header banner "Users", `person_add` FAB above table.
  Columns rendered: avatar (default profile image), name, email, finance,
  account status, row menu (Remove / Activate / Deactivate; Edit and
  Documents menu items commented out; star toggle commented out).
  Checkbox/select-all/selected-bar/filter sidebar (All/Frequently
  contacted/Starred) exist in code but are unreachable: checkbox column not
  in `displayedColumns`, sidebar component never instantiated, search input
  commented out (its debounce→client-side filter logic remains in service).
- **Add/Edit/View dialog** (`contact-form`, 340-line template): section
  titles Personal / Financial Summary / Entities / Service Analysis.
  Personal fields §1(6/8); DOB datepicker, nickname, company, job title,
  birthday, notes inputs commented out. Finance rows: Field Name +
  Amount (number input, "USD" suffix); view mode "FieldName : USD amount".
  Entities: Primary + 3rd-party rows FieldName + toggle; view mode
  "FieldName : Active/Inactive". Service rows: FieldName + Field Value.
  Buttons: ADD (new), SAVE (edit), none (view); delete button commented
  out. Dialog always seeds ≥1 blank row per list.
- **Detail/customer hub**: five boxes (§1.7/14); admin boxes open edit
  dialogs and refresh after save; customer boxes open view dialogs.
- **Documents (per-customer)**: §1.16–19. Size shown `(FileSize/1MB).toFixed(2)`.
- **All documents**: same table minus upload/delete; commented-out card
  grid remains in template.
- **Dashboard**: §1.4; axis labels broken in code (`xAxisLabel: "Years"`
  is a type annotation, never assigned — same `"Salary"`).

## 5. Backend inventory detail (NestJS 9, Express, Mongoose 6.8, port 3000)

Modules: `AppModule` (Config global `.env`, Mongoose `DB_URI`),
`AuthModule`, `UserModule`, `StorageModule`, `BusinessModule`
(each imports AuthModule for the JWT guard), providers `SharedService`
(UUIDv4-shaped random id, future-date helper), `RedisHelperService`
(ioredis; local memory mode in this copy). Global `ValidationPipe()`
(no whitelist/transform/forbid-unknown), `cors: true` (reflects `*`,
verified preflight `Access-Control-Allow-Origin: *`), no helmet, no rate
limiting, no global exception filter, 7 `console.log`s (incl. per-request
"successfully validate endpoint: <url>").

Response envelopes: `CommandResponse {IsSuccess:true, Data:[]|{...},
ErrorMessage, ErrorMessageKey}` (error fields never set; failures are HTTP
exceptions), `QueryRespone` (sic) `{IsSuccess, Data, TotalCount}`.
Most endpoints `@HttpCode(200)`.

### Endpoint table (18 routes; guard = `@UseGuards(AuthGuard())` JWT + permission map)

| # | Method & path | Guard | Request → Response | Notes / live probe |
|---|---|---|---|---|
| 1 | `GET /` | none | → `Hello World!` | 200 |
| 2 | `POST /auth/signup` | **none** | SignUpDto → `true` | §1.21; live: 200, roles forced, Active true |
| 3 | `POST /auth/token` | none | LoginDto{Email,Password,GrantType} → `{login_token, refresh_token}` | `password` or `authenticate_site`; other GrantType → 400 (live) |
| 4 | `POST /auth/refresh` | none (guard commented) | {RefreshToken} → `{login_token}` | Redis lookup; reuse allowed (live ×2 200); bogus → 401 |
| 5 | `POST /auth/setPassword` | none | {ActivationId, Password≥6} → CommandResponse | Redis ActivationId→userId; bogus → 401; does not activate/delete key |
| 6 | `POST /auth/getloginlog` | **none** | {StartDate,EndDate} (ignored) → QueryRespone all logs | **live unauth 200 with data** |
| 7 | `GET /user/get` | JWT+map `admin` | ?size&page (broken, below) → QueryRespone customers subset | unauth 401; customer 403; admin 200 all |
| 8 | `GET /user/getById/:id` | **commented out** | → QueryRespone full record (§1.24) | unauth reaches handler (404 for fake id live) |
| 9 | `POST /user/getByEmail` | JWT+map `admin` | {Email} → QueryRespone subset | unauth 401; admin 200 live |
| 10 | `POST /user/createCustomer` | JWT+map `admin` | CreateUserDto → CommandResponse | §1.22; empty body 400 validation (live) |
| 11 | `POST /user/update` | JWT+map `admin` | UpdateUserDto{ItemId,...} → CommandResponse | customer self-update 403 live; partial update, empty-string fields skipped (except Phone/Finance/lists/Active etc. null-check only) |
| 12 | `POST /user/delete` | JWT+map `admin` | {ItemId} → CommandResponse | hard delete; live 200 on temp user |
| 13 | `POST /storage/uploadFile` | JWT+map `appuser` | multipart `file`+`customerId` → CommandResponse{Data:{FileId}} | any appuser (incl. customer) can assign to **any** customerId; no type/size limit |
| 14 | `GET /storage/getFiles` | JWT+map `appuser` | → QueryRespone [{ItemId,FileName,FileSize}] role-filtered | unauth 401; customer own-only live |
| 15 | `GET /storage/getFilesByUser/:userId` | **commented out** | → QueryRespone file list for any userId | **live unauth 200** |
| 16 | `GET /storage/getFile/:fileId` | **commented out** (map row exists, unused) | → file download (res.download) | **live unauth 200, content matched** |
| 17 | `GET /storage/deleteFile/:fileId` | **commented out** | → `true`; deletes DB record only | **live unauth 200**; disk file orphaned (verified) |
| 18 | `POST /business/sendEmail` | JWT+map `admin` | SendMailDto → CommandResponse; SMTP send + Contact save | empty body 400 (live, no mail sent); §1.26 |

DTO validation (class-validator): login email format + password ≥6 only
when GrantType=password; signup requires First/Last/Phone/NRIC strings,
valid email, password ≥6, **Roles non-empty (then ignored)**; createCustomer
requires First/Last/NRIC/NameOfCompany/CBC strings, valid email, Finance
number (so admin API creation fails without finance/company fields);
update DTO has almost no validators (only ItemId); sendMail all six fields
non-empty strings (Email not format-checked); getloginlog Start/End
non-empty strings. Unknown extra fields are accepted everywhere
(no whitelist). `user/get` keyword search builds a `title` regex filter
that is never applied; pagination: `size=Number(query.size) ?? 2` — absent
size gives `NaN`, limit(NaN) is ignored by Mongoose so **all** customers
return (live 3/3); but any `?size=` makes the permission regex fail → 403
(live, §5 permission logic), so pagination is unusable. Same pattern in
`getFiles`/`getFilesByUser`.

### Auth/token logic exact

- Passwords bcryptjs hash, 10 rounds; compare on login. Login: find by
  Email (exact case), unknown email and wrong password both 401
  "Incorrect email or password"; if user has `customer` role and
  `Active=false` → 401 "Inactive Customer" (checked **before** password;
  inactive admin/appuser-only accounts can still log in).
- JWT payload `{UserId, UserName: DisplayName, Roles}` (+iat/exp);
  secret `JWT_SECRET`, expiry `JWT_EXPIRES` env (values not recorded).
  Refresh token is an opaque id stored in Redis as
  `refresh_token → JSON.stringify(payload)` with TTL **50,000s (~13.9h)**;
  refresh re-signs the stored JSON. No rotation, no revocation, no
  per-user session list; logout is client-only. Anonymous token payload
  `{Roles:["annonymous"]}` with same refresh storage.
- Signup/createCustomer role sets: signup `[annonymous, customer, appuser]`
  Active=true; createCustomer `[appuser, annonymous, customer]`
  Active=false, Password=null, ActivationId+expiry (10 days) in DB +
  Redis `ActivationId → userId` TTL 10 days. `RolesAllowedToRead/Update/
  Write = [admin]` on both. Duplicate email → 409 "Email already exists"
  (check-then-create; **no unique index**, race possible; update can also
  set a duplicate email — no check at all).
- Login log written only on successful password login (§1.27).

### FeatureEndpointMap permission logic exact (`jwt.strategy.ts`)

On every guarded request, after passport-jwt verifies signature/expiry and
extracts Bearer token: (1) load user by payload `UserId` — missing user →
401 "Login first to access this endpoint."; (2) manual exp re-check → 401;
(3) `permissionCount = countDocuments({RoleName: {$in: payload.Roles},
APIToAccess: {$regex: new RegExp(currentApiRoute, 'i')}})` where
`currentApiRoute = req.url.toLowerCase().substring(1)` — i.e. the **full
URL incl. query string and path params is used as an unanchored regex
pattern matched against the stored APIToAccess string**; count 0 → 403
"Forbidden". Consequences (live-verified where noted): query strings break
matching (`/user/get?size=1` → 403); path-param routes can never match
their `:param` map rows (`storage/getFile/:fileId` row is dead even if the
guard were restored); conversely a short route regex matches longer stored
strings (`user/get` pattern also matches stored `user/getById`/
`user/getByEmail` rows — harmless here since same role); regex
metacharacters in the URL are interpreted. Roles are taken from the JWT,
not re-read from DB (role changes apply only after re-login/refresh —
refresh re-signs the **stored** payload, so effectively until refresh TTL).
`req.user` = full Mongoose user document (incl. password hash) for handlers.

Local seed map rows (10; mirror the 10 records reported in the original
dump): `user/get|getById|getByEmail|createCustomer|update|delete → admin`,
`storage/uploadFile|getFile/:fileId|getFiles → appuser`,
`business/sendEmail → admin` (FeatureId wrongly "User"). No rows for
`getFilesByUser`, `deleteFile`, `auth/*` — those rely on absent/commented
guards. Roles constant: `annonymous` (sic), `customer`, `appuser`, `admin`
(portal signup payload sends `anonymous` — ignored by backend).

### Storage / email / Redis behaviour

- Upload: multer diskStorage, destination
  `${SRORAGE_LOCATION}<uuid>/` (env name misspelled in code), filename =
  original filename unsanitised; creates dir recursively. FileInfo:
  `_id=uuid, FileName, FileLocation=<dir>, FileSize,
  RolesAllowedToRead/Delete=[admin], IdsAllowedToRead=[uploaderId,
  customerId]` (customerId may be undefined/arbitrary). Permission fields
  are never enforced on read/download/delete (guards commented out);
  only `getFiles` filtering uses `IdsAllowedToRead`.
- Download: `res.download(FileLocation + "/" + FileName)`; 404 JSON if
  record or disk file missing (leaks which). Delete: `deleteOne` record,
  returns `true` even though the commented-out unlink code means the disk
  file always remains. Delete is a **GET** (CSRF-able if it ever gets
  cookie auth; currently just unauthenticated).
- Email: nodemailer transport `host=EMAIL_SERVICE, port=EMAIL_PORT,
  secure=false, auth EMAIL_USER/EMAIL_PASS`; from `"Contact Form"
  <EMAIL_USER>`, **to = dto.Email**, subject/text/html from dto with
  unescaped interpolation (HTML injection into the mail; Phone/CompanyName
  mislabelled "Email:" in HTML). Send failure throws
  `Error('Failed to send email: ' + smtp message)` → 500 with internal
  error text. Contact record saved after send, `create()` not awaited.
- Redis uses: refresh tokens + activation ids only. Original code:
  hardcoded host/port/password in `redis-helper.service.ts` (presence only);
  this copy: env `REDIS_HOST/REDIS_PORT/REDIS_PASSWORD` or in-memory map
  (`REDIS_MODE=memory`, per-process, lost on restart → all refresh/
  activation tokens die).

## 6. Database / env / dependencies

Collections (Mongoose pluralised; local fake counts §0): `users`,
`fileinfos`, `contacts`, `userloginlogs`, `featureendpointmaps`.
No indexes beyond `_id` (verified on users); no required/unique/default
constraints in any schema except embedded list defaults `[]`; all `_id`s
are app-generated UUID strings.

`RootSchema` (extended by User, FileInfo, Contact, UserLoginLog):
`_id, RolesAllowedToRead[], RolesAllowedToWrite[], RolesAllowedToUpdate[],
RolesAllowedToDelete[], IdsAllowedToRead[], IdsAllowedToWrite[],
IdsAllowedToUpdate[], IdsAllowedToDelete[]` — written in a few places,
enforced almost nowhere (§5).

- **User** (timestamps): FirstName, LastName, DisplayName, Email, Phone,
  Password (hash or null), ActivationId, ActivationIdExpiry, Active,
  Roles[], DateOfBirth, NRIC, NameOfCompany, CBC, Finance (number),
  OrientalTravel, VivaLeConciergeClub, Nixdax, CapitalGainTax, Cessation,
  StampFees, AntiMoneyLaundering, Abritration, SecurityDeposit,
  OffStoreFees, ReleaseForm, Address, Nationality, ConveyanceFee,
  AuditingReport (all strings unless noted), plus embedded
  `FinancialSummaryList[]`, `ServiceAnalysisList[]`, `PrimaryEntityList[]`,
  `ThirdPartyEntityList[]` of **Property** `{FieldName, FieldAmount,
  IsActive}` (subdocs get their own `_id`; finance/service use
  FieldName+FieldAmount, entities FieldName+IsActive).
- **FileInfo** (timestamps): FileName, FileLocation, FileSize + RootSchema.
- **Contact** (timestamps): Name, Email, Phone, Subject, Message,
  CompanyName + RootSchema. Write-only (§1.26).
- **UserLoginLog** (timestamps): UserId, DisplayName, LoginTime + RootSchema.
- **FeatureEndpointMap** (timestamps; does **not** extend RootSchema
  despite importing it): _id, FeatureId, FeatureName, APIToAccess, RoleName.

Env keys (names only). Backend `.env` in this copy: `DB_URI, JWT_SECRET,
JWT_EXPIRES, SRORAGE_LOCATION, EMAIL_SERVICE, EMAIL_PORT, EMAIL_USER,
EMAIL_PASS, REDIS_MODE`. Code also reads `REDIS_HOST, REDIS_PORT,
REDIS_PASSWORD` (local-modified helper). Original ZIP `.env` contained
production DB/JWT values (presence only — rotate before any relaunch) and
lacked email keys. Frontend: `BusinessService` base URL per environment
file (now localhost in this copy).

Dependencies: backend NestJS 9 / @nestjs/jwt 10 / passport-jwt / mongoose
6.8 / ioredis 5 / multer 1.4.5-lts / nodemailer 6.9 / bcryptjs / uuid 9
(local copy adds mongodb-memory-server devDep + package-lock). Frontend
Angular 8.1.2 / Material 8.1.1 / Fuse template (@fuse vendored in src),
ngrx 8 (installed, unused by real features), ngx-translate (en only used),
jwt-decode 4, file-saver 2, ngx-charts 12 (dashboard), TS 3.4.5; needs
Node 12 to serve/build. Website: vendored Bootstrap 5 + jQuery libs, CDN
fonts/icons. No Docker/CI/deploy config in the old source; backend
`npm run start:prod` = `node dist/main`, port hardcoded 3000.

## 7. Bugs / security findings (old system)

Critical/high:
1. Commented-out guards: `GET user/getById/:id` (full customer record incl.
   NRIC/finance/trust fields to anyone who knows/guesses an id),
   `GET storage/getFilesByUser/:userId`, `GET storage/getFile/:fileId`
   (download any document), `GET storage/deleteFile/:fileId` (delete any
   document record) — all live-verified unauthenticated locally.
   `POST auth/getloginlog` never had a guard (all login history public).
2. Public signup creates active customer+appuser accounts; combined with
   `uploadFile` (appuser) anyone can register, upload files assigned to any
   customerId, and list own files. No email verification/captcha/rate limit.
3. Permission regex design (§5): query-string 403s, param routes unmatchable,
   unanchored matching, URL-as-regex. Missing map rows silently 403 guarded
   APIs; map is DB-only config with no admin tooling.
4. Secrets in original source: production `.env` (DB URI + JWT secret) and
   hardcoded Redis credentials in code (presence only). Treat ZIP as
   compromised; rotate all before relaunch. (This local copy replaced both.)
5. CORS `*` on an authenticated API; tokens in localStorage (XSS = full
   session + 13.9h refresh); no helmet/rate-limit/lockout; login error
   distinguishes inactive accounts; password minimum 6, no complexity.
6. Upload: no type/size/count limits, original filename unsanitised
   (path-traversal-shaped names reach diskStorage), arbitrary customerId
   assignment, download path built from DB fields, delete leaves disk file.
7. Email HTML injection via unescaped dto fields; mail sent to submitter
   address (open relay-ish spam vector for any admin-token holder, and
   contact data stored write-only); SMTP error text leaked in 500.

Medium/functional:
8. Activation chain broken end-to-end (§1.22); setPassword reusable until
   Redis TTL, doesn't activate, doesn't clear ActivationId in DB.
9. Refresh tokens: no rotation/revocation, reusable (live), survive logout
   and password change; roles frozen in stored payload.
10. Role precedence: admin+customer → customer nav/landing; customer-role
    check in `getFiles` also hides all-files view from admin+customer.
11. Pagination/search dead: size param 403s, keyword filter never applied,
    portal search/filter/star/select UI commented or unreachable; user list
    loads every customer at once.
12. Data integrity: no unique email index, duplicate-email race, update can
    duplicate emails / blank-out via lists, delete user orphans files,
    delete file orphans disk bytes, `Active || null` in getById turns
    false→null, finance column usually empty for UI-created users (signup
    never sets Finance/company/CBC), dashboard axis labels unassigned,
    timeline hardcodes start 2024-09-01 and ships all logs to browser.
13. Validation gaps: update DTO nearly unvalidated (types coerced by
    Mongoose only), sendMail email format unchecked, getloginlog dates
    ignored, unknown fields accepted, `GrantType` case-sensitive.
14. Portal: no route guards, stale display name, parallel-refresh race,
    `@animate` console errors in current serve, Angular 8/Node 12 EOL stack.
15. Website: contact page has no form (leads lost), template residue
    (LifeSure title/headings, example@gmail.com, 158 `href="#"`),
    missing webmanifest, inconsistent postal code, theme toggle state can
    desync from checkbox position (toggle.js derives state from
    localStorage, not the checkbox).

## 8. Dead / template / unused code (excluded from denominators)

- Website `service.html`: unmodified LifeSure template page (insurance
  services, lorem ipsum testimonials, language dropdown EN/Bangla/FR/ES/AR
  dead, search modal dead, broken about.html links, no Customer Login, no
  theme toggle). Not linked from any real page. Plus vendored Bootstrap
  SCSS, unused images (blog/team/testimonial/instagram sets), lightbox/
  counter/testimonial widgets on real pages.
- Portal Fuse demo: `main/sample` module (imported, **no route**), `@fuse`
  demo/theme-options/search-bar/shortcuts/countdown/material-color-picker
  components, layout variants vertical-2/3 + horizontal-1 (config selects
  vertical-1), quick-panel demo events/notes/settings, i18n tr locale,
  demo asset images (avatars/calendar/cards/ecommerce/file-manager/mail/
  profile/scrumboard), ngrx store/effects (no real feature uses them),
  contacts sidebar filters + selected-bar + star/frequent logic,
  `CoreService` callback stub, `BusinessCoreModule` (empty).
- Backend dead: `getTokenMetaData` private unused; DTOs `GetUsersDto`,
  `UserInfoDto`, auth `UpdateUserDto`, `QueryDtoBase`, storage
  `upload-file.dto.ts` (copy-pasted CreateUserDto) unused; `shared.module.ts`
  empty file; commented bootstrap/CORS variants in `main.ts`, commented
  getloginlog handler, commented unlink in deleteFile; only test is the
  Nest starter e2e `GET / → Hello World!`; frontend spec files are
  generated "should create" stubs.

## 9. Screenshots (this audit, local fake data, 1440×900)

In `~/workspace/cranfield-audit-2026-12-25/`:
`old-website-home.png`, `old-website-contact.png`, `old-portal-login.png`,
`old-admin-dashboard.png` (login stats 6/6/6 incl. temp logins),
`old-admin-users.png`, `old-admin-user-details.png`,
`old-admin-user-personal-form.png`, `old-admin-user-finance-form.png`,
`old-admin-user-documents.png` (temp file listed),
`old-documents-all.png`, `old-customer-dashboard.png`,
`old-customer-finance-view.png` (read-only dialog).
Temp admin/customer/file were created for these and deleted after;
counts before/after identical (§0). Servers were already running and were
left running (website :8080, portal :4200, backend :3000).

## 10. Not verified / blockers

- Production behaviour, production permission-map row values, and real
  uploaded files: not in this copy and deliberately not accessed; map rows
  above are the local seed (10 rows, matching the count reported from the
  original dump). Original hardcoded-Redis/.env presence is from the
  2026-12-24 ZIP analysis because this copy's files were already sanitised.
- `business/sendEmail` actual SMTP delivery not tested (would send mail);
  only guard+validation probed. `createCustomer`+setPassword full chain not
  live-run (would leave a 10-day Redis activation entry; behaviour is
  unambiguous from code). Anonymous-token issuance not live-run (same
  refresh-entry reason); its guarded-endpoint failure follows from code.
- Mobile/responsive rendering not screenshot-tested; finance/account list
  columns' visibility breakpoint noted from code + desktop screenshot only.
