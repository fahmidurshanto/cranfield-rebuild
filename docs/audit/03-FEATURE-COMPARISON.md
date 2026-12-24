# 03 — Cranfield Old vs New Feature Comparison

> **Post-Phase-3 re-comparison (2026-12-25):** statuses below re-verified fresh (backend 41/41, frontend lint/typecheck/build clean, live unauth/cross-user/anonymous probes). Classification: 23 EQUIVALENT + 6 INTENTIONALLY DIFFERENT = 29/29 portal/backend; identical screens 0/29 (contract identical: DB/bcrypt/endpoints/envelope); website 0/9 missing by plan; combined 29/38 = 76.3%. Full verdict: 04-POST-PHASE3-COMPARISON.md + Cranfield-Post-Phase3-Comparison-Bangla.pdf.

_Audit 2026-12-25; statuses updated after Phase 3 (3A embedded editor, 3B activation/email, 3C signup/anonymous/FeatureEndpointMap, 3D refresh/pagination/login-logs + final QA). Denominator unchanged: 29 real old portal/backend use cases (dead Fuse/template code excluded) + 9 website use cases counted separately (website intentionally later)._

**Portal/backend: MATCH 23 + INTENTIONALLY-CHANGED 6 = 29/29 full-equivalent (100%), PARTIAL 0, MISSING 0. Weighted coverage (partial = ½): 100%.** (At audit time it was 17/29, 58.6%, weighted 72.4%; Phase 3 closed the 8 partials and 4 missing rows — see `docs/PHASE3-REPORT.md`.)

**Including website: 29/38 full-equivalent (76.3%), weighted 76.3%. Website alone 0/9 (by plan — the remaining work, with go-live configuration).**

| # | Use case | Old | New | Status | Evidence | Severity / next action |
|---|---|---|---|---|---|---|
| 1 | Admin/customer login + role landing | Login, admin→dashboard, customer→own hub; inactive blocked | Login, role-aware dashboard/nav; inactive blocked, generic error | MATCH | POST /auth/token both; live both | — |
| 2 | Access-token refresh on 401 | Interceptor refreshes + retries once; Redis refresh, reuse allowed | API client refreshes once (single-flight) + retries; refresh token ROTATES, reuse revokes the session family; memory dev / Redis prod store | MATCH | Phase 3D tests (rotation/reuse/logout) + E2E expired-token reload, exactly 1 refresh for concurrent 401s | Stronger than old; shorten JWT_EXPIRES in production now refresh works |
| 3 | Logout | Client-only token clear, no revocation | Sign-out revokes the refresh-token family server-side (POST /auth/logout) + clears locally | MATCH | Phase 3D test: refresh after logout 401 | — |
| 4 | Admin dashboard | Login-stats: 24h/1wk/6mo + daily timeline | Customer/document/storage cards with EXACT totals (no 100 cap) + login-activity card (today/7d/6mo/all-time + 14-day daily bars) linking to /login-logs | MATCH | Live dashboard; stats from userloginlogs (successful sign-ins only — no success/IP fields exist) | — |
| 5 | Admin lists customers | Customer-role list, no search/pagination (search commented out) | Table + server search + server pagination (page/limit, pager UI, exact TotalCount/ActiveCount) | MATCH | Phase 3D tests: 115 temp customers, pages/search/clamps; E2E pager | — |
| 6 | Admin adds customer | Dialog → public signup, Active, admin-set password, personal fields | Create modal → admin createCustomer, Active checkbox, optional password, more fields | MATCH | Live create both (temp cleaned) | — |
| 7 | Customer detail hub | Personal/Financial/Entities/Service/Documents boxes | Profile hero + sectioned form + four embedded list editors + documents link | MATCH | Phase 3A live + E2E embedded edit smoke | — |
| 8 | Edit personal + password reset | Personal fields + optional password; DOB/company/finance no inputs | 10 core fields incl. DOB/NRIC/company + blank=keep password | MATCH | Live update; hash preserved | — |
| 9 | Edit Financial Summary rows | Dialog edits FieldName + USD amount, whole-payload save | Inline editor: add/edit/remove rows, USD validation, per-list save, unknown row keys preserved | MATCH | Phase 3A tests + E2E save/reload | — |
| 10 | Edit Entities rows (primary + 3rd-party) | Dialog edits name + IsActive | Inline editor: name + active toggle, per-list save, preserved unknown keys | MATCH | Phase 3A tests | — |
| 11 | Edit Service Analysis rows | Dialog edits FieldName + value | Inline editor: name + value, per-list save | MATCH | Phase 3A tests | — |
| 12 | Activate/deactivate customer | Row menu toggle, no confirm | Active checkbox in detail (admin), inactive login blocked | MATCH | Live Active=false → 401 | — |
| 13 | Delete customer | Confirm, hard delete, files orphaned | Confirm, hard delete, self-delete blocked, files still orphaned | MATCH | Live temp delete both | Low — decide file cascade policy |
| 14 | Customer views own profile | Read-only hub + view dialogs | My profile, core editable, trust fields disabled, embedded read-only | MATCH | Live customer both | — |
| 15 | Customer lists/downloads own documents | Own list/download; upload/delete buttons also shown | Own list/download/upload/delete, ownership enforced | MATCH | Live customer documents | — |
| 16 | Per-customer document list | /users/:id/document list, empty state | Documents filtered by customer + detail link | MATCH | Live both | — |
| 17 | Upload document for customer | Any type/size, single file, GUID folder | 10MB + type/MIME allowlist, GUID folder, customer forced-self | INTENTIONALLY-CHANGED | Upload probes: .exe/fake MIME 400, >10MB 413 | Confirm allowed types with client |
| 18 | Download document | Blob download; endpoint UNGUARDED in old | Attachment + nosniff; owner/admin only, cross-user 404 | MATCH | Bytes identical live both | Security improved |
| 19 | Delete document | No confirm; UNGUARDED; DB record only, disk file remains | Confirm; auth+ownership; disk+metadata+folder removed | INTENTIONALLY-CHANGED | Old disk residue verified; new cleanup verified | Security improved |
| 20 | All-documents page | URL-only /documents, admin all / customer own, download only | Nav Documents page, admin all/filter, customer own, full actions | MATCH | old-documents-all.png vs new-documents.png | — |
| 21 | Public self-signup (API) | Unauthenticated signup, Active customer, dup 409; no portal UI | /signup page + POST /auth/signup, exact old record/roles, Active immediately, dup 409, rate limit + honeypot, escalation fields ignored | MATCH | Phase 3C tests + E2E signup→login | Duplicate-409 reveals registered email (old contract, documented) |
| 22 | createCustomer activation + setPassword | Inactive + ActivationId, but broken: id never returned/emailed, setPassword doesn't activate | Create without password → pending + activation email (preview locally, SMTP prod), single-use hashed token (memory/Redis, 10d), /set-password sets password AND Active=true; resend invalidates old link | INTENTIONALLY-CHANGED | Phase 3B tests + E2E create→preview→set-password→login | Old chain was broken; this is the fixed version. Needs client SMTP at go-live |
| 23 | Get user by email (API) | Admin endpoint, no portal caller | Admin endpoint preserved | MATCH | API probes both | — |
| 24 | Full trust/finance record fields | getById/update carry 15+ trust scalars; portal subset | API full record; UI shows/edits all 15 trust fields (admin) | MATCH | Detail screenshot; field mapping doc | — |
| 25 | Anonymous site token | authenticate_site → Roles:[annonymous]; guarded APIs then 401; refreshable like a session | Same path/payload, 15-min expiry, NO refresh token, scoped to POST /business/sendEmail only; account routes 403, refresh 401 | INTENTIONALLY-CHANGED | Phase 3C/3D tests (anonymous cannot refresh) | Website contact form is the intended caller |
| 26 | sendEmail + contact record | SMTP mail to submitted email + write-only Contact; no caller, contacts unreadable | POST /business/sendEmail saves exact old Contact, mails configured recipient with submitter as Reply-To (old open-relay fixed), validation + rate limit + honeypot; preview mode locally | INTENTIONALLY-CHANGED | Phase 3B tests (preview file, exact fields) | Needs client SMTP + CONTACT_RECIPIENT_EMAIL at go-live |
| 27 | Login audit log | Written on login; getloginlog returns all, UNGUARDED, date params ignored | Written on login (unchanged fields); admin-only /login-logs page + GET /auth/login-logs & /auth/login-stats (old POST /auth/getloginlog kept as guarded alias), paginated, searchable, date-filtered; stats total/today/24h/7d/6mo/unique/daily-14d | MATCH | Phase 3D tests (admin ok, customer/anonymous 403, exact stats) + E2E page | No success/IP data exists to show — successful sign-ins only |
| 28 | FeatureEndpointMap permission gating | DB map gates guarded APIs (regex on URL; query-string bug breaks pagination) | Map enforced as an extra layer over role/ownership guards, read-only; canonical route keys (query strings/params cannot break matching), documented supplements + fallback table, FEATURE_MAP_ENFORCE toggle | INTENTIONALLY-CHANGED | Phase 3C tests incl. temp-row deny proof | Confirm client's real map rows before production |
| 29 | Role-filtered document list | customer=own via IdsAllowedToRead, admin=all | Same ownership model preserved | MATCH | Cross-user probes denied | — |
| W1 | Website home (hero/about/regions) | 17-page static site | Not built — website intentionally later | MISSING | old-website-home.png | Phase: website rebuild |
| W2 | Overview + team page | Present | Not built | MISSING | Old inventory | Website phase |
| W3 | 6 Shared Ownership Model pages | Present | Not built | MISSING | Old inventory | Website phase |
| W4 | 5 Services pages | Present | Not built | MISSING | Old inventory | Website phase |
| W5 | 3 Finance pages | Present | Not built | MISSING | Old inventory | Website phase |
| W6 | Contact page | Address/email blocks; zero forms site-wide, no API | Not built | MISSING | old-website-contact.png | Website phase; add real form→email |
| W7 | Customer Login link to portal | On all 17 pages | Portal exists, no website to link from | MISSING | Old inventory | Website phase |
| W8 | Dark/light theme toggle | Stylesheet+logo swap, persisted | Portal light theme only | MISSING | Old code | Website phase / optional portal dark |
| W9 | Nav dropdowns/mobile menu/sticky/WOW/footer | Present | Portal has own responsive nav; website absent | MISSING | Old inventory | Website phase |

## Extra in new (not in denominator)
- Phase 3: embedded-list editors, activation email flow, public signup page, scoped anonymous token, contact sendEmail, FeatureEndpointMap enforcement, rotating refresh + logout revocation, server pagination with exact totals, admin login-log view/stats, dashboard login-activity card
- Server search on customers (old search was commented out)
- Modern responsive UI + mobile drawer (old portal desktop Fuse)
- Reusable component design system, skeleton/toast/confirm dialogs
- Generic login error (anti-enumeration), hash/ActivationId never in responses
- Mass-assignment allow-list; role/Active escalation 403
- Upload type/size/path-traversal hardening; download nosniff
- CORS allowlist (old CORS *)
- Dashboard customer/document/storage stats + recent lists
- Customer self-service document upload/delete with ownership
- Duplicate-email 409 + validation on create/update

## Verdict
Phase 3 closed every portal/backend gap found by the audit: embedded-list editing, activation/setPassword, email/contact, signup/anonymous token, FeatureEndpointMap enforcement, token refresh, pagination and login-stats/log viewing are all implemented and tested on the existing database structure (29/29 full-equivalent). What remains is the whole public website (0/9, planned later) and go-live configuration owned by the client/hosting: remove the local demo-login hint, rotate every exposed credential, provide SMTP + Redis + hosting/domain, and confirm the production FeatureEndpointMap rows. Security is intentionally stricter than old: unguarded getById/getFilesByUser/download/delete/getloginlog are all authenticated + ownership-checked, refresh tokens rotate with reuse revocation, and activation tokens are hashed and single-use.
