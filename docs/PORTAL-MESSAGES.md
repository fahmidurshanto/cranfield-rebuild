# Portal messages (client feature, 2026-12-30)

An administrator can send an email-like message (subject + plain-text
body) to one customer from that customer's detail page
(**Portal messages → Send message**). No real email is sent.

## Behaviour

- The message is stored in MongoDB in the new additive
  `portalmessages` collection. Existing collections/fields are
  untouched, and the record is part of normal database backups.
- If the customer is in the portal, a popup appears within one poll
  (the customer portal checks every 5 seconds while the tab is visible,
  and immediately on focus/route change). If they are offline, the
  popup appears at their next sign-in. Multiple messages queue oldest
  first, one popup at a time.
- Closing the popup only records `PopupDismissedAt`. The message stays
  highlighted in the customer portal — bell badge in the top bar and a
  banner on the dashboard — including after reload/sign-in.
- When the administrator deletes the message (e.g. after payment is
  confirmed outside the system), it disappears from the customer portal
  within one poll. Delete is a **soft delete**: the record remains in
  the admin history on the customer's page with who sent it, when the
  popup was closed, and who deleted it and when.
- There is no edit: delete and send a new message instead. There is no
  payment integration; payment happens outside the system as before.

## API (all behind `requireUserAuth`; anonymous token denied)

| Endpoint | Who | Purpose |
| --- | --- | --- |
| `POST /portal-message/create` | admin | `{UserId, Subject, Message}` — customer target only, subject ≤ 200 / message ≤ 5000 chars, plain text |
| `GET /portal-message/mine` | customer | own active (not deleted) messages, oldest first |
| `POST /portal-message/:id/dismiss` | owner | record popup closed; message stays highlighted |
| `GET /portal-message/by-user/:userId` | admin | full history for one customer, including deleted (latest 100) |
| `DELETE /portal-message/:id` | admin | soft delete; idempotent |

FeatureEndpointMap: fallback roles are in code
(`backend/src/lib/featureMap.ts`); no rows are inserted into the
client's `featureendpointmaps` collection.

## Deploy note

Create the lookup index once per environment (the app never creates
indexes itself):

```bash
cd backend && npm run portal-message-index   # uses MONGODB_URI
```

## Tests

`backend/src/phase4.test.ts` (in `npm test`) covers create/audit
fields, customer visibility, role/validation guards, dismiss-keeps-
highlight, anonymous denial, admin history, and soft delete. Run it
only against an isolated local backend + test database seeded with the
fake demo accounts (`TEST_API_URL` / `MONGODB_URI`), never real client
data. Verified 2026-12-30: backend 5/5, frontend lint/typecheck/build,
and a two-browser end-to-end run (popup → dismiss → highlight →
reload → admin delete → highlight removed; admin compose/history/UI
delete; mobile width no overflow).
