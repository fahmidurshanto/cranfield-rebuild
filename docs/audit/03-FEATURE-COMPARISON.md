# 03 — Cranfield Old vs New Feature Comparison

_Audit 2026-12-25. Denominator: 29 real old portal/backend use cases (dead Fuse/template code excluded) + 9 website use cases counted separately (website intentionally later)._

**Portal/backend: MATCH 15 + INTENTIONALLY-CHANGED 2 = 17/29 full-equivalent (58.6%), PARTIAL 8, MISSING 4. Weighted coverage (partial = ½): 72.4%.**

**Including website: 17/38 full-equivalent (44.7%), weighted 55.3%. Website alone 0/9 (by plan).**

| # | Use case | Old | New | Status | Evidence | Severity / next action |
|---|---|---|---|---|---|---|
| 1 | Admin/customer login + role landing | Login, admin→dashboard, customer→own hub; inactive blocked | Login, role-aware dashboard/nav; inactive blocked, generic error | MATCH | POST /auth/token both; live both | — |
| 2 | Access-token refresh on 401 | Interceptor refreshes + retries once; Redis refresh, reuse allowed | Refresh endpoint exists (in-memory, reuse) but frontend never calls it; expiry = re-login | PARTIAL | Old interceptor; new /auth/refresh probe | Medium — wire frontend refresh + rotation in Phase 3 |
| 3 | Logout | Client-only token clear, no revocation | Client-only token clear, no server revocation | MATCH | Live sign-out both | Low — add revocation later |
| 4 | Admin dashboard | Login-stats: 24h/1wk/6mo + daily timeline | Customer/document/storage stat cards + recent lists; no login stats | PARTIAL | old-admin-dashboard.png vs new-dashboard-admin.png | Medium — decide if login stats needed; add from userloginlogs |
| 5 | Admin lists customers | Customer-role list, no search/pagination (search commented out) | Table + server search + status/roles; 100-row cap, no pagination UI | MATCH | GET /user/get both; live search | Low — pagination UI before large data |
| 6 | Admin adds customer | Dialog → public signup, Active, admin-set password, personal fields | Create modal → admin createCustomer, Active checkbox, optional password, more fields | MATCH | Live create both (temp cleaned) | — |
| 7 | Customer detail hub | Personal/Financial/Entities/Service/Documents boxes | Profile hero + sectioned form + embedded tables + documents link | PARTIAL | old-admin-user-details.png vs new-user-detail.png | See rows 9–11 |
| 8 | Edit personal + password reset | Personal fields + optional password; DOB/company/finance no inputs | 10 core fields incl. DOB/NRIC/company + blank=keep password | MATCH | Live update; hash preserved | — |
| 9 | Edit Financial Summary rows | Dialog edits FieldName + USD amount, whole-payload save | Read-only table in UI; admin API can edit, save preserves | PARTIAL | Old finance form screenshot; new detail | HIGH — embedded list editor UI Phase 3 |
| 10 | Edit Entities rows (primary + 3rd-party) | Dialog edits name + IsActive | Read-only UI; API-editable, preserved | PARTIAL | Code + detail screenshot | HIGH — same editor |
| 11 | Edit Service Analysis rows | Dialog edits FieldName + value | Read-only UI; API-editable, preserved | PARTIAL | Code + detail screenshot | HIGH — same editor |
| 12 | Activate/deactivate customer | Row menu toggle, no confirm | Active checkbox in detail (admin), inactive login blocked | MATCH | Live Active=false → 401 | — |
| 13 | Delete customer | Confirm, hard delete, files orphaned | Confirm, hard delete, self-delete blocked, files still orphaned | MATCH | Live temp delete both | Low — decide file cascade policy |
| 14 | Customer views own profile | Read-only hub + view dialogs | My profile, core editable, trust fields disabled, embedded read-only | MATCH | Live customer both | — |
| 15 | Customer lists/downloads own documents | Own list/download; upload/delete buttons also shown | Own list/download/upload/delete, ownership enforced | MATCH | Live customer documents | — |
| 16 | Per-customer document list | /users/:id/document list, empty state | Documents filtered by customer + detail link | MATCH | Live both | — |
| 17 | Upload document for customer | Any type/size, single file, GUID folder | 10MB + type/MIME allowlist, GUID folder, customer forced-self | INTENTIONALLY-CHANGED | Upload probes: .exe/fake MIME 400, >10MB 413 | Confirm allowed types with client |
| 18 | Download document | Blob download; endpoint UNGUARDED in old | Attachment + nosniff; owner/admin only, cross-user 404 | MATCH | Bytes identical live both | Security improved |
| 19 | Delete document | No confirm; UNGUARDED; DB record only, disk file remains | Confirm; auth+ownership; disk+metadata+folder removed | INTENTIONALLY-CHANGED | Old disk residue verified; new cleanup verified | Security improved |
| 20 | All-documents page | URL-only /documents, admin all / customer own, download only | Nav Documents page, admin all/filter, customer own, full actions | MATCH | old-documents-all.png vs new-documents.png | — |
| 21 | Public self-signup (API) | Unauthenticated signup, Active customer, dup 409; no portal UI | No signup endpoint/page | MISSING | Old live signup→login; new 404 probe | Decide: needed? If yes Phase 3 with abuse controls |
| 22 | createCustomer activation + setPassword | Inactive + ActivationId, but broken: id never returned/emailed, setPassword doesn't activate | createCustomer sets ActivationId+expiry; no setPassword/activation flow; blank-password account stuck | PARTIAL | Code both; old chain not live-run (broken by design) | HIGH if admin creates without password — build activation email flow or require password |
| 23 | Get user by email (API) | Admin endpoint, no portal caller | Admin endpoint preserved | MATCH | API probes both | — |
| 24 | Full trust/finance record fields | getById/update carry 15+ trust scalars; portal subset | API full record; UI shows/edits all 15 trust fields (admin) | MATCH | Detail screenshot; field mapping doc | — |
| 25 | Anonymous site token | authenticate_site → Roles:[annonymous]; guarded APIs then 401 | No anonymous token | MISSING | Old code; new absent | Low unless website needs it — confirm with client |
| 26 | sendEmail + contact record | SMTP mail to submitted email + write-only Contact; no caller, contacts unreadable | No email/contact endpoint (404) | MISSING | Old code (mail not sent in audit); new probe 404 | Medium — Phase 3 email (activation/contact) with own SMTP |
| 27 | Login audit log | Written on login; getloginlog returns all, UNGUARDED, date params ignored | Written on login; no viewing endpoint/UI | PARTIAL | Counts: old logs preserved; new +11 audit logins | Medium — admin login-log view (guarded) if dashboard stats wanted |
| 28 | FeatureEndpointMap permission gating | DB map gates guarded APIs (regex on URL; query-string bug breaks pagination) | Collection preserved (10 rows) but NOT enforced; role guards instead | MISSING | Old live 403 proofs; new code | Decide: role guards are safer; document deviation or implement map correctly |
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
Core portal workflows (login, customers CRUD, documents with ownership) match on the existing database structure. Gaps concentrate in: embedded-list editing UI, activation/setPassword, email/contact, signup/anonymous token, FeatureEndpointMap enforcement, login-stats/log viewing, and the whole public website (planned later). Security is intentionally stricter: old unguarded getById/getFilesByUser/download/delete/getloginlog are all authenticated + ownership-checked in new.
