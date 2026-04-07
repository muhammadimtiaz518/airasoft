# Airasoft – Complete Project Analysis & Distribution Guide

This document answers: languages/frameworks, database, structure, how it works, build process, why the .exe fails on other PCs, dependencies, portable build, installer packaging, mobile-shop usage, improvements, and a step-by-step rebuild/distribution guide.

---

## 1. Programming language(s)

| Language | Where used |
|----------|------------|
| **TypeScript** | Main app: Next.js pages, API routes, components, lib, Prisma |
| **JavaScript** | Electron main process (`electron/main.js`), build scripts (`scripts/*.js`, `*.mjs`) |
| **Kotlin** | Android app (`app/src/main/java/...`, `app/build.gradle.kts`) – optional mobile target |

The primary codebase is **TypeScript/JavaScript** (Node.js + Next.js). Kotlin is only for the Capacitor Android build.

---

## 2. Frameworks and tools

| Category | Technology |
|----------|------------|
| **Web framework** | Next.js 15 (React 18) |
| **Desktop packaging** | Electron 35 + electron-builder |
| **Mobile (optional)** | Capacitor 8 (Android) |
| **Styling** | Tailwind CSS, PostCSS, Autoprefixer |
| **ORM / DB** | Prisma 7 (PostgreSQL adapter in use; SQLite schema exists for “local” mode) |
| **Auth** | JWT (jose), cookies, optional face-api.js |
| **Build** | Next.js standalone output, Node 20 embedded for Windows |

So: **Next.js (React)** for the app, **Electron** for the Windows .exe, **electron-builder** for the installer/portable build.

---

## 3. Database

| Mode | Database | How |
|------|----------|-----|
| **Cloud / default** | **PostgreSQL** | `DATABASE_URL` → `lib/prisma.ts` uses `@prisma/adapter-pg` |
| **Local (documented)** | **SQLite** | `prisma/schema-sqlite.prisma` + `DATABASE_URL="file:./data/local.db"` – schema exists but **runtime code currently uses only PostgreSQL** in `lib/prisma.ts` |
| **Offline POS (browser)** | **IndexedDB** | `lib/pos-offline.ts` – pending sales in browser only |

In the codebase as shipped:

- **Backend/API always uses PostgreSQL** via `lib/prisma.ts` (Prisma + `PrismaPg`).
- SQLite is prepared (schema + generate script) for a future “local Electron” mode; switching to it would require a different Prisma client (e.g. from `app/generated/prisma-sqlite`) and conditional logic in `lib/prisma.ts`.
- No MySQL, MongoDB, Excel, or JSON files as primary database.

---

## 4. Project structure and purpose of main files

```
airasoft/
├── app/                          # Next.js App Router
│   ├── layout.tsx                # Root layout, AppShell, SessionTimeout
│   ├── page.tsx                  # Root redirect
│   ├── globals.css               # Global styles
│   ├── login/page.tsx            # Login (credentials + optional face)
│   ├── dashboard/page.tsx        # Main dashboard (owner/admin)
│   ├── admin/                    # Super-admin (plans, shops, config)
│   ├── sales/, pos/              # Sales, POS UI
│   ├── api/                      # API routes (auth, sales, inventory, sync, etc.)
│   ├── contexts/                 # React context (e.g. AppState)
│   └── ...                       # Other feature pages (dealers, reports, etc.)
├── components/                   # Reusable React components
│   ├── AppShell.tsx              # Layout, sidebar, header
│   ├── sidebars/                 # ShopSidebar, AdminSidebar, StaffSidebar
│   ├── POS/                      # POS cart, scanner, exchange, etc.
│   └── ...
├── lib/                          # Shared logic
│   ├── prisma.ts                 # Prisma client (PostgreSQL)
│   ├── auth.ts                   # JWT sign/verify
│   ├── app-mode.ts               # local vs cloud
│   ├── sync/sync-service.ts      # Push/pull sync (local → cloud)
│   └── pos-offline.ts            # IndexedDB offline sales
├── prisma/
│   ├── schema.prisma             # PostgreSQL schema (main)
│   ├── schema-sqlite.prisma      # SQLite schema (local/Electron)
│   ├── migrations/               # Postgres migrations
│   ├── seed.ts, seed-*.ts        # DB seeding
│   └── prisma.config.ts          # Prisma config (DATABASE_URL)
├── electron/
│   └── main.js                   # Electron entry: start Node server, open BrowserWindow
├── scripts/
│   ├── prepare-standalone.js     # Copy .next/static, public → standalone
│   ├── download-node-win.js      # Download Node Windows x64 for embedding
│   └── ...
├── public/                       # Static assets
├── next.config.js                # output: "standalone", serverExternalPackages
├── package.json                  # Deps, scripts, electron-builder config
├── tailwind.config.ts
├── middleware.ts                 # Auth, rate limit, redirects
├── BUILD_EXE.md                  # How to build Windows exe
└── HYBRID_DEPLOYMENT.md          # Cloud vs local, sync, deploy
```

Important files for “how it runs”:

- **`electron/main.js`** – In packaged app: spawns the same Electron binary as Node (`ELECTRON_RUN_AS_NODE=1`) + `resources/app/server.js` (Next standalone), binds `0.0.0.0`, then opens `http://127.0.0.1:3000/` (default port; override with `AIRASOFT_PORT`).
- **`lib/prisma.ts`** – Single Prisma client; requires `DATABASE_URL` (Postgres).
- **`next.config.js`** – `output: "standalone"` so Electron can bundle the server.

---

## 5. How the software works (step by step)

### Development

1. **`npm run dev`** – Next.js dev server on port 3000.
2. **`npm run electron`** (optional) – Electron loads `http://127.0.0.1:3000` (login → dashboard).
3. User opens `/login`, submits credentials → `POST /api/auth/login` → JWT cookie → redirect to `/dashboard`, `/admin/dashboard`, or `/pos` by role.

### Packaged Windows .exe

1. User runs `Airasoft-Setup.exe` or `Airasoft-Portable.exe`.
2. Electron starts; `main.js` sees `app.isPackaged === true`.
3. It looks for `resources/app/server.js` (from `.next/standalone` via `electron-builder` `extraResources`).
4. It spawns: `Airasoft POS.exe` with `ELECTRON_RUN_AS_NODE=1` and `server.js` as argv (no separate Node install), `cwd = resources/app`, `env` includes `PORT=3000`, `HOSTNAME=0.0.0.0` for LAN access.
5. Next.js production server listens on all interfaces; desktop window uses `http://127.0.0.1:3000/`.
6. Electron creates a `BrowserWindow` and loads that URL (middleware redirects to `/login` if needed).
7. After login, user is redirected to dashboard/POS/admin by role; all API calls go to the same local server.

### API and database

- Every API route that needs the DB imports `prisma` from `lib/prisma.ts`.
- `lib/prisma.ts` reads `process.env.DATABASE_URL` and creates a PostgreSQL client. If `DATABASE_URL` is missing, it throws: **"DATABASE_URL is not set"**.
- The standalone server does **not** load a `.env` file by default; it only sees `process.env` passed by Electron (and system env).

So the .exe **depends entirely on environment variables** (especially `DATABASE_URL`) being present when the embedded server starts.

---

## 6. How the .exe is created and which build tool

- **Build tool:** **electron-builder** (with NSIS and portable targets).
- **Process:**
  1. **`npm run build`** – Next.js build → `.next/standalone` (and postbuild copies `public` and `.next/static` into it via `scripts/prepare-standalone.js`).
  2. **`node scripts/download-node-win.js`** – Downloads Node.js 20.10.0 Windows x64 to `.cache/node-win/node` for embedding.
  3. **`electron-builder --win`** (via `npm run desktop` or `npm run dist`):
     - Packs Electron + your `main` (electron folder, package.json).
     - Adds **extraResources**: `standalone` (Next.js) and `node` (Node Windows).
     - Builds **NSIS** installer → `dist/Airasoft-Setup.exe`.
     - Builds **portable** → `dist/Airasoft-Portable.exe`.

So: **Next.js (standalone) + Electron + electron-builder (NSIS + portable)**. No PyInstaller or .NET.

---

## 7. Why the .exe works on your laptop but not on another

Main reasons:

1. **Missing `DATABASE_URL`**  
   On your laptop you likely have a `.env` (or system env) with `DATABASE_URL`. The packaged app does **not** bundle or load `.env`; it only sees the environment of the process that starts the exe. On another PC that variable is usually absent → `lib/prisma.ts` throws **"DATABASE_URL is not set"** → server fails to start → window stays blank or app exits.

2. **Database not reachable**  
   If the other PC had `DATABASE_URL` set to something like `postgresql://localhost:5432/airasoft`, that DB is only on your machine. The other laptop cannot connect to your localhost, so the app would fail at runtime even if it started.

3. **No Node/standalone in package**  
   If `npm run build` or `download-node-win.js` was not run before `electron-builder`, `resources/standalone` or `resources/node` could be missing in the installer → “Standalone server or Node not found” and the same failure.

4. **Antivirus / permissions**  
   Some AVs block unsigned executables or prevent the child process (node.exe) from starting; or the app is installed in a path where the user has no write access, causing subtle failures.

5. **Architecture**  
   Build is x64 only. A 32-bit or ARM Windows PC would not run the same exe.

So the **primary** fix for “works here, not there” is: **ensure the other PC has a valid `DATABASE_URL` (and any other required env) when running the app**, and that the database is actually reachable from that PC (e.g. a shared PostgreSQL server or a local DB on that machine).

---

## 8. Dependencies and runtime requirements

### To build (your machine)

- **Node.js 20** (LTS)
- **npm** (from Node)
- **Windows** (recommended for building the Windows exe; or macOS/Linux with Wine for cross-compile)
- **Network** (to run `download-node-win.js` and npm install)

### To run the built .exe (end user, Windows)

- **Windows 10/11, 64-bit**
- **No separate Node.js install** (Node is embedded)
- **Environment variables** for the app process (see below). These are **not** auto-included in the installer today.

Required env (at least):

- **`DATABASE_URL`** – PostgreSQL connection string, e.g.  
  `postgresql://user:password@host:5432/airasoft`  
  If you later switch to SQLite for portable use: `file:./data/local.db` (and you must implement SQLite client in `lib/prisma.ts` and ship/create `data` folder.)

Optional (depending on features):

- `JWT_SECRET` – Auth; default exists but should be set in production.
- `APP_MODE` – `cloud` (default) or `local`.
- `CLOUD_API_URL` / `NEXT_PUBLIC_CLOUD_API_URL` – For sync when `APP_MODE=local`.

### npm dependencies (from package.json)

- **Production:** next, react, react-dom, @prisma/client, @prisma/adapter-pg, pg, bcryptjs, jose, dotenv, etc.
- **Dev (build):** electron, electron-builder, typescript, prisma, tailwindcss, etc.

End users do not need npm or Node installed; they only need the correct env when launching the exe (until you bundle env/config as below).

---

## 9. Step-by-step: portable version that runs on any Windows PC

Goal: one folder (or one portable exe) that runs on any Windows PC without installing Node or PostgreSQL on that PC. That implies either:

- **A)** Use a **shared PostgreSQL server** (same `DATABASE_URL` on every PC), and ship a way to set that URL, or  
- **B)** Use **SQLite** so each PC has its own local DB file (true portable). That requires code changes (see “Improvements” and “Rebuild” below).

Below: **minimal steps for (A)** – portable folder that works when `DATABASE_URL` points to a reachable Postgres (e.g. your server or cloud). For (B) you’d add SQLite support and then follow the same packaging steps.

### Option A – Portable folder with external Postgres

1. **Build on a Windows machine (recommended):**
   ```bash
   git clone <your-repo>
   cd airasoft
   npm install
   npm run build
   node scripts/download-node-win.js
   npm run desktop
   ```
2. **Create a portable folder:**
   - Copy the **contents** of the unpacked app from the NSIS install (or from `dist/win-unpacked/` if you have it) into a folder, e.g. `AirasoftPortable`.
   - In that folder you should see `Airasoft POS.exe`, `resources/` (with `standalone/`, `node/`), etc.
3. **Ship a launcher that sets env and starts the app:**
   - Create `AirasoftPortable/run.bat` (or a small .exe wrapper) that sets `DATABASE_URL` and starts the exe, e.g.:
     ```bat
     set DATABASE_URL=postgresql://user:pass@your-server:5432/airasoft
     start "" "Airasoft POS.exe"
     ```
   - Or use an **env file** and load it in Electron before spawning the server (see “Improvements”).
4. **Distribute:** Zip `AirasoftPortable` (including `run.bat` and a short README). User: unzip, run `run.bat` (or the exe after configuring env). No system-wide install of Node or Postgres needed on the client; only the DB must be reachable (e.g. your cloud or central server).

### Option B – True portable with SQLite (code changes required)

- Implement local DB path and SQLite client (see section 12 and “Rebuild” below).
- After that, set `DATABASE_URL=file:./data/local.db` and ensure the app creates `data/` and runs migrations for SQLite on first run; then package the same way (portable folder + launcher or bundled env).

---

## 10. Professional installer (Inno Setup vs NSIS)

You already use **NSIS** via electron-builder (`"target": "nsis"`). That is a professional installer.

- **NSIS (current):** Good for Windows, small, no extra install. Your config already has: allow directory change, desktop/Start menu shortcuts, `Airasoft-Setup.exe`.
- **Inno Setup:** Alternative; electron-builder can target it: add `"target": "portable"` and optionally another target for Inno if you add the Inno Setup target in electron-builder (some projects use `electron-builder` with `inno` or a custom script).

**Recommendation:** Keep **NSIS** as the main installer. To make it more “professional”:

- **Sign the exe** (code signing certificate) so Windows SmartScreen doesn’t warn.
- In the installer, **create a config file or set env** so `DATABASE_URL` is configured during or after install (see section 12).
- Optionally add a “Custom” step in NSIS to run a small config UI or write a `config.json` / `.env` next to the exe that your Electron main process reads and passes to the child (so the app works on any PC after install).

---

## 11. Installing and using the software in a mobile shop

- **Install:** Run `Airasoft-Setup.exe` on each Windows PC; choose directory; use shortcuts. Or use the portable folder + `run.bat` (with correct `DATABASE_URL`) for USB/copy deployment.
- **First-time setup:**  
  - Ensure PostgreSQL is available (one central server for the shop, or cloud).  
  - Set `DATABASE_URL` (and optionally `JWT_SECRET`) for the app (install dir env, `run.bat`, or bundled config).  
  - If you add SQLite support, first run can create `data/local.db` and run migrations.
- **Usage:** Open app → Login (owner/admin → dashboard; staff → POS). Use POS for sales, dashboard for reports, inventory, dealers, etc. If you enable sync (`APP_MODE=local`, `CLOUD_API_URL`), use “Sync now” when online to push/pull with cloud.
- **Multi-PC:** Same `DATABASE_URL` (central Postgres) so all tills see the same data. Or one PC as “server” running Postgres + optionally the cloud app, others point `DATABASE_URL` to that server.

---

## 12. Improvements for stability and professionalism

1. **Config / .env for packaged app**  
   - **Problem:** Packaged app doesn’t load `.env`; fails on other PCs.  
   - **Fix:** In `electron/main.js`, before spawning the server:
     - Read a config file from a fixed path (e.g. next to the exe or in `app.getPath('userData')`), e.g. `config.json` or `.env`.
     - Merge those values into `env` passed to the child: `env: { ...process.env, ...loadedEnv, PORT, NODE_ENV, HOSTNAME }`.
   - Optionally: first-run wizard or installer step that writes this file (e.g. `DATABASE_URL`, `JWT_SECRET`).

2. **Support true local (SQLite) for portable**  
   - Use `APP_MODE=local` and `DATABASE_URL=file:./data/local.db`.
   - In `lib/prisma.ts`, when `APP_MODE=local`, create Prisma client from the SQLite schema (e.g. `app/generated/prisma-sqlite`); otherwise use current Postgres client.
   - Ensure `data/` is under `app.getPath('userData')` or next to the exe (writable). On first run, run SQLite migrations and optionally seed.

3. **Error handling and feedback**  
   - If the embedded server fails to start (e.g. “DATABASE_URL is not set” or connection refused), show a small dialog or splash with the error and a hint (e.g. “Configure config.json or DATABASE_URL”) instead of exiting silently.

4. **Code signing**  
   - Sign `Airasoft-Setup.exe` and the main exe with a Windows code signing certificate to reduce SmartScreen warnings and look professional.

5. **Single portable exe**  
   - electron-builder’s “portable” is already one exe; ensure it reads config from a path next to the exe (e.g. `Airasoft-Portable.exe` and `config.json` in the same folder) so users can drop the exe anywhere and add a config file.

6. **Version and updates**  
   - You have `app/api/system/version/check`; use it from the Electron app to notify users of updates and optionally open a download link.

---

## Rebuild and distribute so it works on any Windows PC

### Step 1 – Make the app read config when packaged

- In `electron/main.js`, when `app.isPackaged`:
  - Define a config path, e.g. `path.join(path.dirname(process.execPath), 'config.json')` or `path.join(app.getPath('userData'), 'config.json')`.
  - If the file exists, read it and parse (e.g. `{ DATABASE_URL, JWT_SECRET }`).
  - When calling `spawn(nodeExe, ['server.js'], { cwd: standaloneDir, env: { ...process.env, ...config, PORT, NODE_ENV, HOSTNAME } })`, merge in `config`.
  - Optionally support a `.env` file in the same directory: read it line by line and set `env KEY=VALUE` for the child.

### Step 2 – (Optional) Add SQLite for portable use

- In `lib/prisma.ts`, if `process.env.APP_MODE === 'local'` and `DATABASE_URL` starts with `file:`, use the Prisma client generated from `schema-sqlite.prisma` (from `app/generated/prisma-sqlite` or similar) and ensure that client is generated in build (`npm run db:generate`).
- Ensure the path in `DATABASE_URL` is absolute and writable (e.g. `app.getPath('userData') + '/data/local.db'`); Electron main can pass this in the env it sets for the child.

### Step 3 – Build on Windows

```bash
cd airasoft
npm install
npm run build
node scripts/download-node-win.js
npm run desktop
```

Outputs: `dist/Airasoft-Setup.exe`, `dist/Airasoft-Portable.exe`.

### Step 4 – Distribute

- **Installer:** Give users `Airasoft-Setup.exe`. After install, they must place a `config.json` (or `.env`) in the **same folder as the installed exe** (or in the install directory). Sample: copy `config.json.example` to `config.json` and set at least:
  ```json
  { "DATABASE_URL": "postgresql://user:pass@host:5432/airasoft" }
  ```
  The Electron app now loads this automatically when packaged (see `electron/main.js`). If the server fails to start (e.g. missing DATABASE_URL), a dialog explains where to put the config file.
- **Portable:** Zip the portable exe + a sample `config.json` and a short README (e.g. “Edit config.json with your DATABASE_URL, then run the exe”). Or use `run.bat` that sets `set DATABASE_URL=...` and starts the exe.
- **Database:** Either host PostgreSQL (e.g. cloud or one shop server) and give that URL in config, or complete SQLite support so each PC can run with `file:./data/local.db` and no server.

### Step 5 – Test on a clean PC

- Use a Windows VM or a second laptop with no Node, no existing .env.
- Install (or unzip portable), add only the config file / env with a **reachable** `DATABASE_URL`.
- Run the app; confirm login and main flows work.

Implementing **Step 1 (config file in Electron)** is the minimum to make the same exe work on “any” Windows PC where you provide a valid `DATABASE_URL` (and optional other vars). Adding **Step 2 (SQLite)** allows a fully portable, no-server setup per PC.

---

*End of document. For build details see `BUILD_EXE.md`; for cloud vs local and sync see `HYBRID_DEPLOYMENT.md`.*
