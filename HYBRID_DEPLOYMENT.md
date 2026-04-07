# Airasoft Hybrid POS – Deployment & Sync

## Architecture

- **LOCAL (Electron)**: Offline-first POS. Uses SQLite. When online, syncs to the cloud (push local changes, pull cloud updates).
- **CLOUD**: Next.js app + PostgreSQL. Web dashboard and sync API. Receives push from POS devices and serves pull.

## Environment

| Variable | Where | Description |
|----------|--------|-------------|
| `APP_MODE` | Both | `local` (Electron) or `cloud` (server) |
| `DATABASE_URL` | Both | Postgres URL (cloud) or `file:./data/local.db` (local) |
| `CLOUD_API_URL` | Local only | Base URL of cloud app (e.g. `https://airasoft.vercel.app`) |
| `NEXT_PUBLIC_CLOUD_API_URL` | Local only | Same as `CLOUD_API_URL` (used by browser for sync) |

## Database

- **Cloud**: PostgreSQL (or Supabase Postgres). Use `prisma/schema.prisma` and `npx prisma migrate deploy`.
- **Local**: SQLite. Use `prisma/schema-sqlite.prisma`. Generate client with:
  ```bash
  npm run db:generate
  ```
  This generates both Postgres and SQLite clients. For Electron, set `APP_MODE=local` and `DATABASE_URL="file:./data/local.db"`. Create the DB and run migrations:
  ```bash
  npx prisma migrate deploy --schema=prisma/schema-sqlite.prisma
  ```
  (You may need to run `npx prisma db push --schema=prisma/schema-sqlite.prisma` first if no migrations exist for SQLite.)

## Sync API (cloud)

- `POST /api/sync/push` – Accepts `{ shopId, items: [{ entityType, entityId, action, payload }] }`. Writes to cloud DB.
- `GET /api/sync/pull?shopId=&since=` – Returns sales, customers, inventoryItems updated since `since`.
- `GET /api/sync/status` – Health check for sync.

## Sync flow (local)

1. Frontend calls `runSync(shopId)` from `@/lib/sync/sync-service`.
2. Service fetches pending queue from `GET /api/sync/queue`, pushes to `CLOUD_API_URL/api/sync/push`, then acks queue via `POST /api/sync/queue` with `{ ids }`.
3. Service pulls from `CLOUD_API_URL/api/sync/pull?shopId=&since=`, then applies data via `POST /api/sync/apply`.

Trigger sync when the app detects online (e.g. `navigator.onLine` or a periodic check).

---

## Deploying the cloud app

### 1. Vercel

1. Connect the repo to Vercel.
2. Add env vars: `DATABASE_URL` (Postgres), `APP_MODE=cloud`.
3. Build command: `npm run build` (or `npx prisma generate && next build` if you use Prisma in build).
4. Install Vercel Postgres or use an external Postgres (e.g. Supabase, Neon). Set `DATABASE_URL`.
5. Run migrations (e.g. from a one-off script or CI): `npx prisma migrate deploy`.

Note: Vercel is serverless. Ensure your Postgres provider allows serverless connections (connection pooling). For heavy sync, consider a Node server (Render/VPS) instead.

### 2. Render

1. New → Web Service. Connect repo.
2. Build: `npm install && npm run db:generate && npm run build`.
3. Start: `npm run start` (or `npx next start`).
4. Env: `DATABASE_URL` (Render Postgres or external), `APP_MODE=cloud`.
5. Add a Render Postgres database (or external). Run migrations in a pre-deploy or one-off shell: `npx prisma migrate deploy`.

### 3. VPS (Ubuntu / Node)

1. Install Node 20+, PM2, and Postgres (or use a remote Postgres).
2. Clone repo, `npm install`, `npm run db:generate`, `npm run build`.
3. Env file: `DATABASE_URL=postgresql://...`, `APP_MODE=cloud`.
4. Run migrations: `npx prisma migrate deploy`.
5. Start: `pm2 start npm --name airasoft -- start` (or `pm2 start npx --name airasoft -- next start`).
6. Put Nginx/Caddy in front with HTTPS and proxy to the Node port.

---

## Electron (local) setup

1. Set in `.env` or in the packaged app env:
   - `APP_MODE=local`
   - `DATABASE_URL="file:./data/local.db"` (path relative to app resources or user data).
   - `CLOUD_API_URL=https://your-cloud-url.com`
   - `NEXT_PUBLIC_CLOUD_API_URL=https://your-cloud-url.com`
2. Run `npm run db:generate` so the SQLite client is generated.
3. Ensure the SQLite DB file exists and schema is applied (`npx prisma db push --schema=prisma/schema-sqlite.prisma` or migrations).
4. Build the installer: `npm run desktop` → `dist/Airasoft-Setup.exe`.

The POS runs fully offline; when the user is online, call `runSync(shopId)` (e.g. from a “Sync now” button or when `navigator.onLine` becomes true) to push and pull.

---

## Production folder structure (summary)

```
# Cloud (e.g. Vercel/Render)
.env                    APP_MODE=cloud, DATABASE_URL=postgresql://...
prisma/schema.prisma   Postgres
app/api/sync/*         push, pull, status

# Electron (local)
.env                    APP_MODE=local, DATABASE_URL=file:./data/local.db, CLOUD_API_URL=...
prisma/schema-sqlite.prisma   SQLite
lib/sync/sync-service.ts      runSync(shopId)
app/api/sync/queue, apply     local-only endpoints
```

## Supabase as cloud database

1. Create a Supabase project and get the connection string (Settings → Database).
2. Use “Transaction” pooler for serverless (e.g. Vercel) or “Session” for a long-lived Node server.
3. Set `DATABASE_URL` to that string.
4. Run migrations: `npx prisma migrate deploy` (Supabase is Postgres).
5. No schema change required; the existing `schema.prisma` (Postgres) is used for cloud.
