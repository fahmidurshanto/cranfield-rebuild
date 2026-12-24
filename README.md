# Cranfield Rebuild

Portal-first rebuild of the Cranfield Commonwealth Trust system.
Public website comes later. **Existing database/data structure is preserved
exactly** — see `docs/SCHEMA-MAPPING.md`.

- `frontend/` — Next.js portal (port 3100)
- `backend/` — Express + TypeScript API (port 4100)
- `data/` — local MongoDB copy for development only (git-ignored)

## Run locally (Node 24)

Terminal 1 — local Mongo copy (port 27018):

```bash
mkdir -p data/mongo
~/.cache/mongodb-binaries/mongod-x64-pop-6.0.14 --port 27018 \
  --dbpath data/mongo --bind_ip 127.0.0.1 --fork --logpath data/mongod.log
```

Terminal 2 — backend:

```bash
cd backend
cp .env.example .env   # set a local JWT_SECRET
npm install
npm run copy-local-db  # one-time: copy old local fake DB, counts printed
npm run dev
```

Terminal 3 — frontend:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3100 — local demo logins (fake local accounts only):

- Admin: `admin@local.test` / `Admin@12345`
- Customer: `customer@local.test` / `Customer@12345`

Phase 2 portal: admin Users list/search/create, customer detail/edit,
Documents upload/list/download/delete with per-customer ownership.
Customer sees My profile + own documents only.

Phase 3A: admin edits the four embedded Property lists on the customer
detail page (Financial summary = name + USD amount, Service analysis =
name + value, Primary / 3rd-party entities = name + active toggle), each
list saving separately; add/edit/remove rows, empty lists allowed.
Customer sees their own lists read-only and the API rejects customer
list edits (403). Unknown keys inside a row and lists untouched by a
profile save are preserved exactly.

Tests (backend + local Mongo running): `cd backend && npm test`
Frontend checks: `cd frontend && npm run lint && npm run typecheck && npm run build`
