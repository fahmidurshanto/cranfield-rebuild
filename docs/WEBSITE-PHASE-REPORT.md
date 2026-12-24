# Website Phase Report — Cranfield Commonwealth Trust

Date: 2026-12-25. Local only (home PC), production untouched, DB structure
unchanged, no secrets read/printed/committed, commits local (no push).

## Decision: same Next.js app (one deployable)

The public website was built **inside the existing portal frontend**
(`frontend/`, Next.js 16, port 3100) as an `app/(website)/` route group.
No route conflict existed: the only occupied root route was `/`, which
previously just redirected to `/dashboard`. Portal routes are untouched:
`/login`, `/dashboard`, `/users`, `/users/[id]`, `/documents`,
`/login-logs`, `/signup`, `/set-password`. One app = one deploy, one
domain, and the old "Customer Login" link now points to the same-app
`/login` instead of the old external app subdomain.

## Pages built vs old site

Old `website/` held 18 HTML files, but only **17 were real linked pages**.
`service.html` was an unlinked LifeSure template leftover (lorem ipsum,
fake testimonials) — its content was **not** reproduced; `/service.html`
redirects to `/services`.

20 public routes (17 old pages + 3 new group indexes):

| Old page | New route |
|---|---|
| index.html | `/` |
| overview.html | `/overview` |
| — (group index) | `/shared-ownership-models` |
| shared-ownership-models/fractional-ownership.html | `/shared-ownership-models/fractional-ownership` |
| shared-ownership-models/timeshare-resorts-clubs.html | `/shared-ownership-models/timeshare-resorts-clubs` |
| shared-ownership-models/points-clubs.html | `/shared-ownership-models/points-clubs` |
| shared-ownership-models/mixed-use-developments.html | `/shared-ownership-models/mixed-use-developments` |
| shared-ownership-models/condo-hotel.html | `/shared-ownership-models/condo-hotel` |
| shared-ownership-models/private-residence-clubs.html | `/shared-ownership-models/private-residence-clubs` |
| — (group index) | `/services` |
| services/flexible-legal-structures.html | `/services/flexible-legal-structures` |
| services/system-integration-software.html | `/services/system-integration-software` |
| services/secure-ecommerce-collection.html | `/services/secure-ecommerce-collection` |
| services/management-fee-collection.html | `/services/management-fee-collection` |
| services/resale-stakeholder-services.html | `/services/resale-stakeholder-services` |
| — (group index) | `/finance` |
| finance/escrow-services.html | `/finance/escrow-services` |
| finance/consumer-credit-administration.html | `/finance/consumer-credit-administration` |
| finance/consumer-finance.html | `/finance/consumer-finance` |
| contact.html | `/contact` |
| service.html (template leftover) | 308 redirect → `/services` |

Every old `*.html` URL redirects (308) to its clean replacement
(`next.config.ts`), so existing links/bookmarks keep working.

## Content and assets — old copy only, nothing invented

- All copy was transcribed from the old pages into structured data
  (`frontend/lib/website-content.ts`: title / nav label / lead / sections /
  bullets). No raw HTML dump, no `dangerouslySetInnerHTML`.
- No invented claims, statistics, testimonials or contact details. Figures
  shown (£2.5 billion assets, 25+ years, 300+ resorts, 750,000 consumers,
  $7.5 billion timeshare revenue, 6.2M families / 5,300 resorts, 70–75%
  condo-hotel funding) are exactly as printed on the old site.
- Contact details verbatim from old site: address "Yorkville, Bay & Bloor,
  1200 Bay Street, Suite 202, ON M5R 2A, Toronto Toronto M5R 2A5",
  `support@cranfieldcommonwealthtrustltd.com`, phone `(08) 9345 0828`
  (printed only on the old contact page).
- Only spelling typos corrected: "Cheif" → "Chief", "CARRIBEAN" →
  "Caribbean". Names kept as printed (incl. "Lily Donovon").
- Images reused from old `website/img/` into `frontend/public/website/`
  (1.7 MB total): old CCTL logo (white + dark variants), opera /
  opera-landscape / cityline (resized 2000→1600px) / europe / asia-city
  photos, Europe/Americas/Asia region maps, 7 team photos (resized to
  640px wide; originals up to 913 KB). No Fuse/template stock assets
  (blog/testimonial/instagram images) were copied. The 2.9 MB
  `casa_loma.png` was not used.

### Content gaps / client must confirm

1. **Address is garbled on the old site** (duplicated "Toronto", postal
   code appears as both "M5R 2A" and "M5R 2A5") — kept verbatim; client
   must supply the correct address.
2. **Experience figure inconsistent**: overview says "over 25 years",
   Flexible Legal Structures says "over 30 years" / "more than 300 resort
   developments". Both kept as printed; client to confirm current figure.
3. All statistics above are old-site claims — client to verify they are
   still accurate before go-live.
4. Team list (7 people, names/roles/photos) is from the old overview —
   confirm still current; no bios existed, none invented.
5. Phone `(08) 9345 0828` appeared only in the old contact footer (looks
   like an Australian-format number next to a Toronto address) — confirm.
6. Region cards on the old home were a selector with no destination
   pages; they are shown as regions served, linking nowhere invented.
7. Production domain assumed `cranfieldcommonwealthtrustltd.com` (from old
   Customer Login link + support email) for metadata/sitemap — confirm.

## Design

Modern professional, matching the portal brand: deep navy + gold, serif
display headings, light sections. Sticky header with the real old logo,
Home / Overview / Shared Ownership Models / Services / Finance dropdowns /
Contact / Customer Login CTA; mobile drawer with accordion groups. Home:
hero (old headline + incorporated line over old opera photo), About CCTL,
old-figure stat band, regions, card grids for all three groups,
capability/trust section from old overview copy, CTA band. Detail pages:
breadcrumb hero, structured sections/bullet cards, group sidebar, related
pages, CTA. Footer: old blurb, explore + services/finance links, old
address/email/phone verbatim, incorporated line. Subtle fade-up
animations with `prefers-reduced-motion` respected (existing global rule),
visible focus rings, skip-to-content link, per-page SEO metadata,
`sitemap.xml` + `robots.txt` (portal routes disallowed).
Old dark/light theme toggle (W8) intentionally not carried over.

Reusable components: `components/website/site-header.tsx`,
`site-footer.tsx`, `blocks.tsx` (Container/Eyebrow/PageHero/Sections/
PageCard/PageGrid/CtaBand/DetailPage/GroupIndexPage), `contact-form.tsx`.

## Contact flow (Phase 3 backend, unchanged)

Form → `POST /auth/token {GrantType:"authenticate_site"}` (scoped
anonymous token, 15 min, no refresh) → `POST /business/sendEmail` with
Name/Email/Phone/CompanyName/Subject/Message + hidden `Website`
honeypot. Backend validation, per-IP rate limit (20/15 min; 429 shown as
wait-and-retry), honeypot fake-success, exact old `Contact` record,
mail to configured recipient with submitter as Reply-To. Success and
error states in the UI.

Verified locally end-to-end (Playwright submit): success message shown,
`contacts` count **0 → 1**, saved record carried the exact old fields,
mail-preview JSON had the test subject, `to: contact-preview@localhost`,
`replyTo:` the submitter. Temp record and preview file then deleted:
count **1 → 0**, preview folder empty. (Repeated for each E2E run; final
state contacts = 0, no preview files.)

## QA evidence

- Frontend: `npm run lint` clean, `npm run typecheck` clean,
  `npm run build` clean — 32 routes prerendered (20 public + portal +
  sitemap/robots/icon).
- Backend: `npm test` **41/41 pass** (auth/users/documents/signup/
  activation/login-logs/refresh/pagination/FeatureEndpointMap unchanged).
- Playwright (Chromium, production build on :3100):
  - all 20 public pages HTTP 200 with correct titles/H1s;
  - **0 console errors, 0 page errors** (desktop + mobile);
  - desktop Services dropdown → Management Fee Collection navigation OK;
  - mobile 390px: **no horizontal overflow on any of the 20 pages**
    (one honeypot-caused overflow on /contact found and fixed);
  - mobile drawer opens, Finance accordion → Escrow Services OK;
  - contact submit through anonymous-token flow OK (above);
  - portal regression: admin demo login → `/dashboard` OK.
- Screenshots taken and visually inspected (desktop home, finance/escrow
  detail, overview, contact, contact success, mobile home, mobile nav
  open). Two visual defects found and fixed before final shots: mobile
  drawer positioning (backdrop-blur containing block) and duplicated
  hero/about lead on home; contact email wrapping tightened.

## Remaining go-live items (client/hosting owned)

Hosting + domain/DNS; rotate every exposed old credential; remove the
local demo-login hint from `/login`; production SMTP
(`SMTP_*`, `CONTACT_RECIPIENT_EMAIL`, `APP_BASE_URL`) so contact/activation
mail really sends; production Redis (`REDIS_URL`) for refresh/activation
stores; confirm production FeatureEndpointMap rows; confirm the content
items listed under "client must confirm" above. Nothing in this phase
touched production or the database structure.
