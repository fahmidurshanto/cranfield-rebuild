# Business-logic revert 1+2 (2026-12-25)

Fahmidur decision: Cranfield is a long-established business; maintain its
business logic. Two extra features added during the rebuild were reverted.
Items 3/4/5 (activation flow, sendEmail recipient, FeatureEndpointMap
enforcement) were NOT changed in this revert.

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
