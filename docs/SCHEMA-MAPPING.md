# Cranfield Rebuild — Schema Mapping (Phase 1)

Rule from Fahmidur (2026-12-24): **existing database and data structure must not be
hampered.** Development happens on a local copy only; production DB/Redis/SMTP are
never connected from this rebuild. No migration, rename, drop, or index change.
New Mongoose models use `strict: false` (unknown/existing fields are preserved on
save) and `autoIndex: false` (the app never creates/changes indexes).

Source of truth read for this mapping: old safe copy
`cranfield/backend/src/shared/schemas/*`, controllers/services, and the Angular
portal routes. Secret values were not read.

## Collections (exact names, unchanged)

Mongoose model names in the old NestJS app pluralize/lowercase to:

| Old model | Collection | Timestamps |
|---|---|---|
| `User` | `users` | createdAt/updatedAt |
| `FileInfo` | `fileinfos` | createdAt/updatedAt |
| `Contact` | `contacts` | createdAt/updatedAt |
| `UserLoginLog` | `userloginlogs` | createdAt/updatedAt |
| `FeatureEndpointMap` | `featureendpointmaps` | createdAt/updatedAt |

All `_id` values are **strings** (GUID-style), not ObjectIds. New code keeps that.

## RootSchema fields (on User, FileInfo, Contact, UserLoginLog)

`_id: string`, `RolesAllowedToRead: string[]`, `RolesAllowedToWrite: string[]`,
`RolesAllowedToUpdate: string[]`, `RolesAllowedToDelete: string[]`,
`IdsAllowedToRead: string[]`, `IdsAllowedToWrite: string[]`,
`IdsAllowedToUpdate: string[]`, `IdsAllowedToDelete: string[]`.
(FeatureEndpointMap does not extend RootSchema in code, but has its own `_id`.)

## User (`users`)

Strings: `FirstName`, `LastName`, `DisplayName`, `Email`, `Phone`, `Password`
(bcrypt hash), `ActivationId`, `NRIC`, `NameOfCompany`, `CBC`, `OrientalTravel`,
`VivaLeConciergeClub`, `Nixdax`, `CapitalGainTax`, `Cessation`, `StampFees`,
`AntiMoneyLaundering`, `Abritration` (spelling as-is), `SecurityDeposit`,
`OffStoreFees`, `ReleaseForm`, `Address`, `Nationality`, `ConveyanceFee`,
`AuditingReport`.
Other types: `ActivationIdExpiry: Date`, `Active: boolean`, `Roles: string[]`,
`DateOfBirth: Date`, `Finance: number`.
Embedded arrays of Property subdocuments (default `[]`):
`FinancialSummaryList`, `ServiceAnalysisList`, `PrimaryEntityList`,
`ThirdPartyEntityList`.
Property subdocument: `FieldName: string`, `FieldAmount: string`,
`IsActive: boolean` (subdocument `_id` kept as Mongoose default).
Roles in use: `annonymous` (spelling as-is), `customer`, `appuser`, `admin`.

## FileInfo (`fileinfos`)

Root fields + `FileName: string`, `FileLocation: string`, `FileSize: number`.

## Contact (`contacts`)

Root fields + `Name`, `Email`, `Phone`, `Subject`, `Message`, `CompanyName`
(all strings).

## UserLoginLog (`userloginlogs`)

Root fields + `UserId: string`, `DisplayName: string`, `LoginTime: Date`.
Old login writes one row per successful login; new backend keeps that behavior.

## FeatureEndpointMap (`featureendpointmaps`)

`_id: string`, `FeatureId: string`, `FeatureName: string`,
`APIToAccess: string`, `RoleName: string`, timestamps.
Old JWT strategy checked, per request, that one of the token roles has a row whose
`APIToAccess` matches a regex built from the full URL (query string broke
matching; `:param` rows never matched). Phase 3C enforces the map as an
extra layer over role/ownership guards with fixed matching (canonical
route key, case-insensitive, trailing `/:param` in stored value ignored),
map rows authoritative + three documented supplements
(`user/getbyid`, `user/update`, `business/sendemail`), code fallback
table for routes with no row, fail-closed unknown routes, and
`FEATURE_MAP_ENFORCE` toggle (default on). Collection is read-only;
confirm the client's production rows before enabling there — they may
differ from the local 10-row seed.

## Auth flow (old -> new)

- Old: `POST /auth/token` with `{ Email, Password, GrantType: "password" }`,
  `bcrypt.compare` against `users.Password` (bcryptjs, cost 10 on hash).
  New backend keeps the same path/body and bcryptjs compare, so existing password
  hashes keep working. `POST /auth/login` is added as an alias.
- JWT claims (old): `{ UserId, UserName, Roles }` (+ iat/exp). Expiry came from
  env `JWT_EXPIRES` (value not read). New backend signs the same claims; expiry
  from env `JWT_EXPIRES`, default `7d` — confirm the production value before deploy
  if session length must match exactly. Secret from env `JWT_SECRET` (new secret =
  old tokens stop verifying; user data/passwords unaffected).
- Refresh: old stored an opaque refresh token in Redis with 50,000s expiry,
  value = token metadata JSON; `POST /auth/refresh { RefreshToken }` exchanged it.
  New backend Phase 1: same contract, in-memory store locally (dev fallback).
  Production Redis wiring is a later phase; refresh tokens do not survive restart
  in local mode.
- Activation: old `POST /auth/setPassword` resolved `ActivationId` via Redis,
  then bcrypt-hashed the new password into `users.Password` (but never sent
  the email and never set `Active=true` — broken chain). Phase 3B: admin
  create without password = `Password: null`, `Active: false` (old shape),
  random token stored **hashed** in the activation store (memory locally,
  Redis via `REDIS_URL` in production; no new Mongo collection/field, legacy
  `ActivationId`/`ActivationIdExpiry` untouched on old rows and cleared on
  setPassword), activation email via SMTP env or local `.mail-preview/`
  files, setPassword consumes the token once, sets bcrypt hash +
  `Active=true`. Resend invalidates the previous token.
- Anonymous token: old `POST /auth/token {GrantType:"authenticate_site"}`
  minted `{Roles:["annonymous"]}` + a refresh token, but guarded endpoints
  then 401'd (user lookup on missing UserId). Phase 3C reproduces the
  payload/path scoped: 15-minute expiry, no refresh token, accepted only
  on `POST /business/sendEmail`, 403 on `/auth/me`, `/user/*`, `/storage/*`.
  Still confirm with the client whether the public website uses it.
- Inactive customer: old login rejected `customer` role users with `Active=false`.
  New backend keeps the rejection but returns the same generic
  `Incorrect email or password` message for unknown email / wrong password /
  inactive, to avoid account enumeration.
- Guards: old code had `@UseGuards(AuthGuard())` commented out on
  `user/getById/:id`, `storage/getFilesByUser/:userId`, `storage/getFile/:fileId`,
  `storage/deleteFile/:fileId`, `auth/refresh`. New backend guards every
  non-public route from the start.

## Endpoints: old -> new plan

| Old (NestJS) | New (Express) | Phase |
|---|---|---|
| `GET /` | `GET /health` (+ `GET /`) | 1 done |
| `POST /auth/token` | same + `POST /auth/login` alias | 1 done |
| `POST /auth/refresh` | same (in-memory locally) | 1 done |
| — | `GET /auth/me` (guarded, current user) | 1 done |
| `POST /auth/signup` | same path/body, `200 true`; Active customer, Roles `[annonymous, customer, appuser]`, escalation fields ignored, min password 8, duplicate 409, rate limit + honeypot; `/signup` page | 3C done |
| `POST /auth/setPassword` | same path/body (`token` alias), rate-limited, generic errors | 3B done |
| — | `POST /user/resendActivation` (+ `/:id/` alias), admin, pending only | 3B done |
| `POST /auth/getloginlog` | same path planned, guarded | later |
| `GET /user/get`, `GET /user/getById/:id`, `POST /user/getByEmail`, `POST /user/createCustomer`, `POST /user/update`, `POST /user/delete` | same paths (+ PUT/PATCH update, DELETE /user/:id aliases), all guarded; admin full, customer self-only, no role/permission escalation, password hash never returned | 2 done |
| `POST /storage/uploadFile`, `GET /storage/getFiles`, `GET /storage/getFilesByUser/:userId`, `GET /storage/getFile/:fileId`, `GET /storage/deleteFile/:fileId` | same paths (+ DELETE alias), all guarded; ownership via existing `IdsAllowedToRead`, customer own files only | 2 done |
| `POST /business/sendEmail` | same path, authenticated (old: admin-only map; now any valid token incl. the 3C anonymous website token, unauthenticated still 401), exact old `Contact` fields saved first, mail to `CONTACT_RECIPIENT_EMAIL` (old mailed the submitter — fixed), Reply-To = submitter, validation/rate-limit/honeypot, contacts write-only as before | 3B done |

## Upload layout (old, preserved in Phase 2)

Multer disk storage under env `SRORAGE_LOCATION` (variable name spelling as-is in
old code) + `<uuid>/` subfolder, original filename kept. `FileInfo.FileLocation`
stores that folder path, `FileName` the original name, download joins them.
Existing uploaded files were not in the ZIP, so disk contents must come from the
client/hosting before go-live; metadata rows alone are not the files.

## Local data used in Phase 1

Old local fake DB (`cranfield/data/mongo`, db `cranfield_local`, port 27017) was
copied collection-by-collection into the rebuild's own local Mongo
(`cranfield-rebuild/data/mongo`, port 27018, same db name) with
`backend/scripts/copy-local-db.mjs`, preserving `_id`s. Counts before/after are
printed by the script and recorded in the Phase 1 report. The old folder and any
production system were not modified.

## Unknowns / client-side blockers

- Where the original production dump/hosting actually is; production connection
  details and uploaded-files folder must come from the client.
- Production `JWT_EXPIRES` value and whether old sessions must survive cutover.
- Whether anonymous tokens are used by the public website.
- Redis in production (refresh/activation) — new backend needs its own config;
  old hard-coded Redis credentials must be rotated, never reused.
- SMTP credentials for `business/sendEmail` (rotate; do not reuse ZIP values).

Phase 2 upload rules: 10 MB max; PDF, image (png/jpg/jpeg/webp/gif), Office
(doc/docx/xls/xlsx), txt and csv only; original filename kept after stripping
any client-supplied path; downloads are attachments with `nosniff`; stored
paths must resolve inside the configured storage root. Local default root is
`backend/uploads` (git-ignored); `SRORAGE_LOCATION`/`UPLOAD_DIR` override it.
Deleting a document removes metadata + disk file + its empty guid folder.
Deleting a user does not cascade-delete documents (old behaviour).
