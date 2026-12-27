# Old flow restore (2026-12-28)

Client direction: the old flow runs exactly as before; they only
experience the new navy/gold design. Extra UI added during the rebuild
was removed:

- Login logs page and menu item removed. Admin menu is Dashboard +
  Users, as live. Customer menu is Dashboard; the five old cards
  (Personal, Financial Summary, Entities, Service Analysis, Documents)
  lead into their own record.
- Global Documents page and menu item removed. Documents are per-user
  only at `/users/[id]/document` (old live URL shape), reached from the
  user detail Documents card / customer dashboard Documents card.
  Customer own-document upload/delete (old Angular behaviour) is kept.
- Admin dashboard shows only the three login stat cards (24 hours /
  1 week / 6 months) and the user login timeline chart, as live.
  Customer/document KPI cards, donut, recent lists removed.
- Users page lists every customer on one page; search and pagination
  removed.

Backend endpoints were left in place (UI removal only, safer): the
login-logs list endpoint and global file listing still exist and stay
admin/owner-guarded, but no portal page links to them. The dashboard
still uses the admin login-stats endpoint for the three cards/timeline.
