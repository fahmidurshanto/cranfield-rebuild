# Business-logic reverts 1+2 (2026-12-25), 3 (2026-12-26), item 1 restored (2026-12-27)

Fahmidur decision: Cranfield is a long-established business; maintain its
business logic. Two extra features added during the rebuild were reverted.
Items 4/5 (sendEmail recipient, FeatureEndpointMap enforcement) are
still NOT changed; they remain pending client decision. Item 3 was
reverted on 2026-12-26 (below).

## 1. Customer document upload/delete — administrator-only

Original evidence:
- Old customer navigation had one item (Dashboard -> /users/dashboard);
  the customer dashboard Documents box opened users/:id/document.
- That shared ContactDocumentComponent rendered upload + download + delete
  buttons with no role check, and old storage download/delete/by-user
  guards were commented out. Literally, the old UI/API therefore exposed
  upload/delete to a customer reaching that screen.
- Per Fahmidur business decision this is treated as an old exposure, not
  the intended business process: administrators manage customer documents;
  customers view/download only their own (IdsAllowedToRead ownership).

Revert:
- Backend POST /storage/uploadFile and GET|DELETE /storage/deleteFile/:id
  require admin role (403 for customer/anonymous) before multer/file work.
- Feature-map fallback for storage/uploadfile and storage/deletefile is
  admin-only; seeded map rows were not mutated.
- Customer UI: no upload card, no delete button/confirm; own list +
  download unchanged. Admin UI/flow unchanged.

## 2. Public signup — disabled; admin account creation only

Original evidence:
- Old POST /auth/signup was technically unguarded and created an Active
  customer with Roles [annonymous, customer, appuser].
- Its only old-portal caller was ContactsService.addUser (admin contacts
  flow). The login template linked to /pages/auth/register-2, but no such
  route was registered in app routes; the public website had no signup
  link/form. Intended process: administrators create customer accounts.

Revert:
- Public /signup page and login Create-an-account link removed; login now
  states customer accounts are created by Cranfield administrators.
- POST /auth/signup kept for admin compatibility (old path/record/response)
  but requires a signed-in admin: unauthenticated 401, customer/anonymous
  403. Admin createCustomer + activation email flow unchanged.
- Anonymous token unchanged: sendEmail contact flow only.

## Verification

Backend tests, frontend lint/typecheck/build, Playwright customer/admin
documents + signup-route checks, DB counts/structure unchanged, temp data
cleaned. See commit message / delivery report for counts.

## 3. Activation email — removed; admin sets password directly (2026-12-26)

Live evidence (read-only walk of the live portal, 2026-12-26): the Add
User dialog has a Password field and the administrator sets the
customer's password directly. There is no invitation/activation flow,
no resend, and no set-password page. Fahmidur directed: this is their
business logic, fix it.

Revert:
- Admin Add User form: Password is required (min 8, existing policy),
  masked, `autocomplete="new-password"` and the form/email field use
  `autocomplete="off"` so the admin's own saved credentials are not
  autofilled into the customer form (observed on live). The customer
  can sign in immediately; Active defaults to true.
- Backend POST /user/createCustomer requires the password, bcrypt-hashes
  it server-side, and sends no email. Duplicate email still 409,
  admin-only still enforced. Personal edit keeps the live behaviour:
  blank password keeps the current hash, a filled password (min 8)
  replaces it; the hash is never returned.
- Activation surface removed cleanly: POST /user/resendActivation,
  POST /auth/setPassword, the /set-password page, the activation token
  store (`lib/activation.ts`), the activation mail template, the
  "Pending activation" badges/resend card, and the API-only
  ActivationPending/ActivationEmailSent fields. No DB structure change:
  the legacy ActivationId/ActivationIdExpiry fields stay in the schema
  (exact-structure rule) but nothing reads or writes them now.
- Items 4 (sendEmail recipient) and 5 (FeatureEndpointMap enforcement)
  remain pending client decision, untouched by this revert.

Verification: backend tests (create without/short password rejected,
create with password signs in immediately, no mail written, duplicate
409, customer create 403, activation endpoints 404, blank-vs-filled
password edit), frontend lint/typecheck/build. See commit message for
counts.

## 4. Customer document upload/delete — restored (2026-12-27)

Supersedes section 1 above. Fahmidur re-examined the old Angular portal
directly: the customer dashboard Documents card opens the same
ContactDocumentComponent as admin, with upload (+) and delete buttons
and no role check. His decision: do it the old way ("taile tai kor").

Restored, with the guards the old system lacked:
- Backend POST /storage/uploadFile: admin uploads for a customer; a
  customer uploads only for themselves (another customerId is 403,
  temp file cleaned up). Auth required; file type/size/path safety
  unchanged.
- Backend GET|DELETE /storage/deleteFile/:id: admin any document;
  customer only their own (IdsAllowedToRead contains their id),
  otherwise 404. The old commented-out delete guard is NOT restored —
  unauthenticated upload/delete are 401.
- FeatureEndpointMap: seeded rows untouched (storage/uploadFile ->
  appuser, no deleteFile row). Fallback roles for upload/delete now
  include customer/appuser, plus documented supplements so the
  approved own-document behaviour holds even if production rows
  differ; ownership is still enforced in the handler. Item 5
  (confirm production map rows) remains pending client decision.
- Customer UI: upload card + delete button/confirm on My documents;
  dashboard "Upload document" button is now valid. Admin UI unchanged.

Verification: backend tests (customer own upload/list/download/delete
pass, other-customer upload 403, other-customer delete 404,
unauthenticated upload/delete 401, feature-map supplement/fallback),
frontend lint/typecheck/build, live proof test with a temporary
customer cleaned up afterwards (counts back to 143/3/175).
