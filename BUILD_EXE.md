# Building the Airasoft Windows Desktop App

This guide covers building the **Windows desktop app** with Electron: either a **portable .exe** or an **installer (NSIS)** that creates Desktop and Start Menu shortcuts. The app uses **SQLite** locally—no PostgreSQL or internet required after installation.

## Prerequisites

- **Node.js 20** (LTS) installed
- **Windows** (recommended for building the Windows exe; cross-compilation on macOS/Linux is possible with Wine)

## Build steps

### 1. Install dependencies

```bash
npm install
```

### 2a. Build the installer (recommended)

```bash
npm run desktop
```

(`desktop` and `pack` both run: Prisma generate, SQLite init SQL, `next build` → `postbuild` copies assets into `.next/standalone`, then `electron-builder --win`.)

This produces **`dist/Airasoft Setup.exe`** — an NSIS installer that:

- Lets the user choose the installation directory (not one-click)
- Creates a **Desktop shortcut** and **Start Menu shortcut**
- Installs the app for offline use with SQLite, local POS server, and license activation

### 2b. Build the portable exe only

```bash
npm run desktop
```

With the default `package.json` build target set to `nsis`, use the `pack` script for the installer. To produce a portable exe instead, temporarily set `"win": { "target": "portable" }` and run `electron-builder --win`; artifact will be `dist/Airasoft-Portable.exe`.

### 3. Desktop icon (optional)

To use a custom app icon:

1. Add **`public/icon.ico`** (e.g. convert `public/airasoft-icon.svg` to ICO using an online tool or ImageMagick).
2. In `package.json` under `build`, set:
   - `"win": { "target": "nsis", "icon": "public/icon.ico" }`
   - Under `nsis`: `"installerIcon": "public/icon.ico"`, `"uninstallerIcon": "public/icon.ico"`

If `icon.ico` is missing, the build still succeeds and Electron’s default icon is used.

## What the app does

1. **Start** – Launches the **production** Next.js standalone server (no `npm run dev`) on **port 3000** by default, bound to **0.0.0.0** so phones on the same Wi‑Fi can open `http://<PC-LAN-IP>:3000`. The splash screen shows that URL when detected.
2. **Folders** – On first run the app creates **`database`**, **`backups`**, and **`config`** next to the exe (or in the installation directory). The SQLite file is **`database/database.db`** (or legacy **`database.db`** in the same folder as the exe).
3. **Window** – Opens an Electron window to the app (login page).
4. **First launch** – Initializes the database, applies the schema, and creates default shop “My Shop” and user **admin** / **admin123** (OWNER). No setup wizard; the POS starts automatically.
5. **After login** – Redirects to the main dashboard (or POS for staff, admin dashboard for super admin).

No `DATABASE_URL` or config file is required; everything is stored locally. **Offline ready**: SQLite, local POS server, and license activation work without internet after installation.

## Distribution

- **Installer:** Give users **`Airasoft Setup.exe`**. They run it, choose install location, and get Desktop and Start Menu shortcuts.
- **Portable:** Alternatively build a portable exe and distribute that; users can place it in any folder (e.g. Desktop or USB). On first run, `database` and `database.db` are created there.
- No Node.js, PostgreSQL, or other runtime is required. The app runs fully **offline**.

## Development (run without building exe)

- **Web (PostgreSQL):** Use `npm run dev` and set `DATABASE_URL` in `.env` for your Postgres database.
- **Electron (dev):** Run `npm run dev` in one terminal and `npm run electron` in another; the window loads the dev server (still uses your `.env` / Postgres unless you set `AIRASOFT_DESKTOP=1` and `DATABASE_URL=file:./database.db` for local SQLite testing).

## Troubleshooting

- **“Server did not start” / missing `server.js`** – Run `npm run build` and confirm `postbuild` ran (`scripts/prepare-standalone.js`). The installer bundles `resources/app` from `.next/standalone`. The server process uses **Electron itself** as Node (`ELECTRON_RUN_AS_NODE=1`), so users do **not** need Node installed.
- **Server logs** – Packaged runs are silent by default. Set `AIRASOFT_DEBUG_SERVER=1` in the environment (or system env for the shortcut) to surface Next logs.
- **Blank window** – The window retries loading every second if the page fails. Ensure `.next/standalone` contains `server.js`, `init-sqlite.sql`, and `app/generated/prisma-sqlite` after `npm run build`.
- **Database errors** – Ensure the exe folder is writable (e.g. not Program Files without admin). The app creates `database.db` in the same directory as the exe.
