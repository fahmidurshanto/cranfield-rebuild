# 04 — Cranfield Original vs New: Post-Phase-3 Re-Comparison

_Re-verified 2026-12-25 ~01:55 Asia/Dhaka, after Phase 3 (commits `14e2845`, `3685c32`, `324f8a1`, `8a9b7fa`, docs `a91578a`). Sources: `01-OLD-CRANFIELD-ANALYSIS.md`, `02-NEW-CRANFIELD-ANALYSIS.md`, `03-FEATURE-COMPARISON.md`, `docs/PHASE3-REPORT.md`, current code on the home PC, fresh test/probe runs below. Local copies only; production untouched; no code changed for this re-comparison._

## Direct answer: "pura same hoise kina?"

**Use-case coverage: yes for portal/backend — 29/29. Literally identical: no.**

- **Portal/backend: 29/29 old real use cases covered (100%)** — 23 EQUIVALENT (same use case, new implementation/UI) + 6 INTENTIONALLY DIFFERENT (security/contract fixes, matrix rows 17, 19, 22, 25, 26, 28). PARTIAL 0, MISSING 0.
- **Identical screens/flows: 0/29.** Every screen is rebuilt (Next.js vs Angular 8/Fuse); several behaviours are deliberately stricter (see security list). What *is* identical is the contract underneath: database collections/fields, bcrypt password hashes, main endpoint paths, response envelope, embedded-list field names, ownership model.
- **Website: 0/9 — missing by plan** (old site = 18 HTML pages; new frontend routes are portal-only: `/login /signup /set-password /dashboard /users /users/[id] /documents /login-logs`).
- **Combined old surface: 29/38 = 76.3%.** The missing 23.7% is exactly the public website.
- **Not yet go-live:** production Redis/SMTP never live-tested, demo-login hint/demo accounts still present locally, exposed old credentials not yet rotated, hosting/domain/DNS and production FeatureEndpointMap rows still client-side.

## Fresh evidence (2026-12-25 re-run)

- Backend `npm test`: **41/41 pass**. Frontend `lint` clean, `typecheck` clean, `build` succeeds (11 routes).
- Live local API probes (`:4100`): health 200; unauthenticated `/user/get`, `/storage/getFiles`, `/auth/login-logs` → **401**; wrong password → 401 generic "Incorrect email or password"; admin login 200 (access+refresh), admin users total 2 customers; customer login 200, customer `/user/get` → **403**, customer `/auth/login-logs` → **403**, customer own documents 200; anonymous `authenticate_site` token issued **without refresh**, anonymous `/user/get` and `/storage/getFiles` → **403**, anonymous refresh → **401**.
- Prior evidence still standing: Phase 3 Playwright E2E **29/29** (2026-12-25, Phase 3 report) and visible-monitor tour **9/9** twice (2026-12-25 ~01:47–01:53 Dhaka; login, dashboard, customers search, embedded lists, documents, login logs, customer flow, signup; no console page errors).
- Git: HEAD `a91578a`, working tree clean before this doc.

## Database structure verdict: preserved

- Local Mongo (`127.0.0.1:27018/cranfield_local`) collections exactly: `contacts, featureendpointmaps, fileinfos, userloginlogs, users` — no new collection.
- Counts at re-check: users 3, fileinfos 0, contacts 0, featureendpointmaps 10, userloginlogs 90 (grows only by normal successful logins, including probe/tour sign-ins; Phase 3 QA baseline was 80).
- Models (`backend/src/models/index.ts`): exact collection names, exact field names including original misspellings (`Abritration`, embedded `FinancialSummaryList / ServiceAnalysisList / PrimaryEntityList / ThirdPartyEntityList` with `FieldName/FieldAmount/IsActive`), `strict:false` (unknown legacy fields survive saves), `autoIndex:false` (no index creation/changes), no migration/rename/drop, no new stored field. Activation/refresh tokens live in memory/Redis stores, not Mongo.
- Existing bcrypt hashes verify in the new backend — old passwords keep working; signup record shape/roles (incl. `annonymous`) match the old contract.

## Classification

### IDENTICAL (contract level, not screens)
Database collections/fields/embedded structures; bcrypt hash compatibility; main endpoint paths (`/auth/token`, `/user/*`, `/storage/*`, `/business/sendEmail`, old `/auth/getloginlog` alias); `{IsSuccess, Data, TotalCount}` envelope (pagination fields added, none removed); `IdsAllowedToRead` ownership model; Contact record fields; GUID-folder upload layout + FileInfo metadata.

### EQUIVALENT — 23 use cases
Login/role landing, refresh-on-401, logout, admin dashboard, customer list/add/detail/edit/activate/delete, embedded Financial/Entities/Service editors, customer own profile/documents, per-customer and all-documents lists, download, public signup, get-by-email, full trust/finance fields, login audit log, role-filtered documents. Same job done; UI, framework and several internals are new. (Matrix rows 1–16, 18, 20, 21, 23, 24, 27, 29 in `03-FEATURE-COMPARISON.md`.)

### INTENTIONALLY DIFFERENT — security/contract fixes
Matrix rows 17, 19, 22, 25, 26, 28, plus stricter behaviour inside some EQUIVALENT rows — 10 concrete differences:
1. Old unguarded endpoints now authenticated + ownership-checked (old code still shows commented `//@UseGuards(AuthGuard())` in user/storage/auth controllers: getById, getFilesByUser, download, delete, getloginlog).
2. Generic login error (old distinguished unknown user vs wrong password).
3. Refresh rotation + reuse-revokes-family + server-side logout revocation (old: reusable refresh, client-only logout).
4. Anonymous token scoped to `sendEmail` only, 15-min, no refresh (old: refreshable, broader).
5. Activation chain fixed: hashed single-use token, email link, setPassword also activates (old chain was broken — id never emailed, setPassword did not activate).
6. `sendEmail` mails configured recipient with submitter as Reply-To + validation/honeypot/rate limit (old mailed the submitter = open relay).
7. Upload 10MB + type/MIME allowlist + path-traversal safety; delete removes disk file + metadata + folder (old: any type/size, delete left disk residue).
8. FeatureEndpointMap enforced with canonical route keys + supplements/fallback + `FEATURE_MAP_ENFORCE` toggle (old regex-on-URL broke with query strings).
9. Mass-assignment allow-list, role/Active escalation denied, password hash/ActivationId never in responses.
10. CORS allowlist (old `cors: true` / any origin).

### MISSING
- **Website 9/9 use cases** (home, overview/team, 6 shared-ownership pages, 5 services, 3 finance, contact page, portal login link, theme toggle, nav/footer) — planned separate phase; contact backend (`sendEmail` + anonymous token) is ready for it.
- **Production-only items (not old-feature gaps):** live Redis activation/refresh test, live SMTP delivery, demo hint/account removal, rotation of every credential exposed in the old ZIP, hosting/domain/DNS, production FeatureEndpointMap confirmation, shorter `JWT_EXPIRES`, real `FRONTEND_ORIGIN`/storage path + backups.
- **Same-as-old limits (not regressions):** contacts write-only (no inbox UI in either), login stats cover successful sign-ins only (no success/IP fields exist), deleting a customer still orphans their files (both), duplicate-email 409 still reveals a registered email (old contract kept).

### EXTRA in new (beyond old, not in denominator)
Modern responsive navy/gold UI + mobile drawer; reusable component design system; skeleton/toast/confirm dialogs; server search + pagination with exact totals (old search commented out, no pagination); login-log page/stats + dashboard login-activity card; public signup page (old API-only); activation email flow; scoped anonymous token; customer self-service upload/delete with ownership; dashboard customer/document/storage stats; validation + duplicate handling; upload/download hardening above.

## Ranked remaining differences
1. **Public website absent (0/9)** — biggest visible gap; next phase.
2. **Go-live blockers are client/config, not features** — credentials rotation, SMTP/Redis/hosting/domain, demo removal, production map confirmation.
3. **Security behaviour intentionally stricter** — anyone expecting old unguarded access/open-relay/refresh-reuse will see different (correct) answers: 401/403.
4. **UI/UX completely different** — same jobs, new screens; staff/customer re-familiarisation, mobile now works.
5. **Local-only caveats** — in-memory activation/refresh stores reset on backend restart until production Redis; mail is preview-only until SMTP is configured.

## Bottom line
Portal/backend is a **full functional replacement** of the original on the **same database structure**, with deliberately stricter security and a new UI — not a byte-for-byte clone. The **public website is the only missing feature surface**, and go-live depends on client-side hosting/credentials, not on more portal features.
