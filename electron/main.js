const { app, BrowserWindow, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const http = require("http");
const dns = require("dns").promises;
const { spawn } = require("child_process");

const { getDeviceId, readAndVerifyLicense } = require("./license-check");

/** Production Next.js server port (matches typical `next start` / docs). Binds 0.0.0.0 for staff phones on LAN. */
const PORT = 3000;
/** Fixed app URL in all modes */
const BASE_URL = "http://localhost:3000";
const START_PATH = "/";
const MAIN_START_URL = `${BASE_URL}${START_PATH}`;

/** Wait for HTTP: 40 × 500ms = 20s max before giving up. */
const SERVER_WAIT_RETRIES = 40;
const SERVER_WAIT_MS = 500;

const LICENSE_ERROR_MESSAGES = {
  missing: "License file not found. Please activate with your license key.",
  invalid: "License verification failed on this device.",
  tampered: "License file is invalid or has been modified. Please contact administrator.",
  device_mismatch: "This license is activated on another device.",
  expired: "Your subscription has expired. Please contact administrator.",
  clock_rollback: "System time appears to have been set back. Please correct the date and time.",
};

let serverProcess = null;
let mainWindow = null;
let syncTimer = null;

/** First usable LAN IPv4 for staff mobile (skips link-local). */
function getPrimaryLANIPv4() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family !== "IPv4" && net.family !== 4 && String(net.family) !== "4") continue;
      if (net.internal) continue;
      const a = net.address;
      if (!a || a.startsWith("169.254.")) continue;
      candidates.push(a);
    }
  }
  const preferred = candidates.find((a) => a.startsWith("192.168."));
  return preferred || candidates[0] || null;
}

function killServerProcess(child) {
  if (!child || child.killed) {
    serverProcess = null;
    return;
  }
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/f", "/t"], {
        stdio: "ignore",
        windowsHide: true,
        detached: true,
      });
    } else {
      child.kill("SIGTERM");
    }
  } catch (_) {
    try {
      child.kill("SIGKILL");
    } catch (_) {}
  }
  serverProcess = null;
}

function getAppDir() {
  if (app.isPackaged) {
    return path.dirname(process.execPath);
  }
  return path.join(__dirname, "..");
}

function ensureAppDirs() {
  const appDir = getAppDir();
  const dirs = ["database", "backups", "config"];
  for (const name of dirs) {
    const dirPath = path.join(appDir, name);
    if (!fs.existsSync(dirPath)) {
      try {
        fs.mkdirSync(dirPath, { recursive: true });
      } catch (e) {
        /* ignore */
      }
    }
  }
}

function loadPackagedEnv() {
  const appDir = getAppDir();
  const env = { ...process.env };

  const configPath = path.join(appDir, "config.json");
  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
      Object.entries(config).forEach(([key, value]) => {
        if (key && value != null) env[key] = String(value);
      });
    } catch (_) {}
  }

  const envPath = path.join(appDir, ".env");
  if (fs.existsSync(envPath)) {
    try {
      const content = fs.readFileSync(envPath, "utf8");
      content.split("\n").forEach((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith("#")) {
          const eq = trimmed.indexOf("=");
          if (eq > 0) {
            const key = trimmed.slice(0, eq).trim();
            const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
            if (key) env[key] = value;
          }
        }
      });
    } catch (_) {}
  }

  return env;
}

function getLicenseFilePath() {
  return path.join(getAppDir(), "license.dat");
}

function resolveServerEntry() {
  const appRootFromDirname = path.resolve(__dirname, "..");
  const unpackedRootFromDirname = path.resolve(__dirname, "..", "..", "app.asar.unpacked");

  const candidates = app.isPackaged
    ? [
        path.join(appRootFromDirname, "dist-server", "server.js"),
        path.join(unpackedRootFromDirname, "dist-server", "server.js"),
        path.join(process.resourcesPath, "dist-server", "server.js"),
        path.join(process.resourcesPath, "app", "dist-server", "server.js"),
      ]
    : [path.join(appRootFromDirname, "dist-server", "server.js"), path.join(process.cwd(), "dist-server", "server.js")];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return candidates[0];
}

function resolveServerCwd(serverPath) {
  if (!serverPath) return getAppDir();
  const distDir = path.dirname(serverPath);
  return path.resolve(distDir, "..");
}

/**
 * Run Next standalone with the same runtime as Electron (no separate Node install).
 * ELECTRON_RUN_AS_NODE prevents a second GUI process when using process.execPath.
 */
function buildServerEnv(licenseData) {
  const packagedEnv = loadPackagedEnv();
  ensureAppDirs();
  const appDir = getAppDir();
  const databaseDir = path.join(appDir, "database");
  const dbPathNew = path.join(databaseDir, "database.db");
  const dbPathLegacy = path.join(appDir, "database.db");
  const dbPath = fs.existsSync(dbPathLegacy) && !fs.existsSync(dbPathNew) ? dbPathLegacy : dbPathNew;
  const dbUrl = "file:" + dbPath.split(path.sep).join("/");
  const serverEnv = {
    ...packagedEnv,
    ELECTRON_RUN_AS_NODE: "1",
    PORT: String(PORT),
    NODE_ENV: "production",
    HOSTNAME: "0.0.0.0",
    HOST: "0.0.0.0",
    /** Allow staff phones / tablets on Wi‑Fi to hit Socket.IO + Next */
    SOCKET_IO_CORS_ORIGIN: packagedEnv.SOCKET_IO_CORS_ORIGIN || "*",
    IS_DESKTOP: "true",
    ENABLE_SYNC: "true",
    AIRASOFT_DESKTOP: "1",
    AIRASOFT_APP_DIR: appDir,
    DATABASE_URL: dbUrl,
    DEVICE_ID: getDeviceId(),
    LICENSE_FILE: getLicenseFilePath(),
    NEXT_TELEMETRY_DISABLED: "1",
    DEBUG: "",
    NODE_NO_WARNINGS: "1",
  };
  if (licenseData && licenseData.databaseEncryptionKey) {
    serverEnv.DB_KEY = licenseData.databaseEncryptionKey;
  }
  return serverEnv;
}

async function hasInternet() {
  try {
    await dns.lookup("example.com");
    return true;
  } catch (_) {
    return false;
  }
}

async function callLocalSync(pathname, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(`http://127.0.0.1:${PORT}${pathname}`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: "{}",
    });
  } catch (err) {
    console.warn(`[sync] ${pathname} skipped:`, err?.message || String(err));
  } finally {
    clearTimeout(timeout);
  }
}

async function runBackgroundSyncTick() {
  if (process.env.ENABLE_SYNC === "0" || process.env.ENABLE_SYNC === "false") return;
  const online = await hasInternet();
  if (!online) return;
  await callLocalSync("/api/sync/push");
  await callLocalSync("/api/sync/pull");
}

function startBackgroundSyncLoop() {
  if (syncTimer) return;
  void runBackgroundSyncTick();
  syncTimer = setInterval(() => {
    void runBackgroundSyncTick();
  }, 60_000);
}

function stopBackgroundSyncLoop() {
  if (!syncTimer) return;
  clearInterval(syncTimer);
  syncTimer = null;
}

function startServer(serverPath, licenseData) {
  console.log("Starting custom server from:", serverPath);

  if (!fs.existsSync(serverPath)) {
    throw new Error(`Missing custom server at ${serverPath}. Run: npm run build:server`);
  }

  const serverEnv = buildServerEnv(licenseData);
  const cwd = resolveServerCwd(serverPath);
  const silent = false;
  const server = spawn(process.execPath, [serverPath], {
    cwd,
    env: serverEnv,
    stdio: silent ? "ignore" : "pipe",
    windowsHide: true,
  });

  if (!silent) {
    server.stdout.on("data", (data) => console.log("[custom-server]", data.toString().trimEnd()));
    server.stderr.on("data", (data) => console.error("[custom-server:error]", data.toString().trimEnd()));
  }
  server.on("error", (err) => console.error("Custom server spawn error:", err));
  server.on("exit", (code, signal) => {
    if (!app.isQuitting) {
      console.error(`Custom server exited unexpectedly (code=${code}, signal=${signal})`);
    }
  });

  serverProcess = server;
  return server;
}

/** After HTTP ready: show LAN hint on splash, wait 3–5s, then main window. */
async function splashThenMainWindow(splash) {
  const lan = getPrimaryLANIPv4();
  if (splash && !splash.isDestroyed()) {
    const staffLine = lan ? `Staff on Wi‑Fi: http://${lan}:${PORT}` : `Listening on port ${PORT} (all interfaces)`;
    try {
      await splash.webContents.executeJavaScript(
        `document.getElementById('lan').textContent = ${JSON.stringify(staffLine)};`
      );
    } catch (_) {}
  }
  const splashMs = parseInt(process.env.AIRASOFT_SPLASH_MS || "4000", 10) || 4000;
  await new Promise((r) => setTimeout(r, Math.min(Math.max(splashMs, 3000), 5000)));
  if (splash && !splash.isDestroyed()) {
    splash.close();
  }
  createMainWindow();
}

function waitForServer(port) {
  const url = `http://127.0.0.1:${port}`;
  return new Promise((resolve, reject) => {
    let retries = SERVER_WAIT_RETRIES;
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        retries -= 1;
        if (retries <= 0) {
          reject(new Error("Server failed"));
          return;
        }
        setTimeout(check, SERVER_WAIT_MS);
      });
    };
    check();
  });
}

function createSplashWindow() {
  const win = new BrowserWindow({
    width: 400,
    height: 260,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    show: false,
    center: true,
    skipTaskbar: true,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    backgroundColor: "#0f172a",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: "Airasoft POS",
  });
  win.loadFile(path.join(__dirname, "splash.html"));
  win.once("ready-to-show", () => win.show());
  return win;
}

const preloadPath = path.join(__dirname, "preload.js");

function loadUrlWithRetry(win, url, options = {}) {
  const maxAttempts = options.maxAttempts ?? 12;
  let attempt = 0;
  let failListener = null;

  const cleanup = () => {
    if (failListener && win && !win.isDestroyed()) {
      try {
        win.webContents.removeListener("did-fail-load", failListener);
      } catch (_) {}
      failListener = null;
    }
  };

  const tryLoad = () => {
    attempt++;
    win.loadURL(url).catch(() => {});
  };

  failListener = (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    if (errorCode === -3) return;
    if (attempt >= maxAttempts) return;
    setTimeout(tryLoad, 400);
  };

  win.webContents.once("did-finish-load", () => {
    cleanup();
  });

  win.webContents.on("did-fail-load", failListener);
  tryLoad();
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: preloadPath,
    },
    title: "Airasoft POS",
    show: false,
    autoHideMenuBar: true,
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.removeMenu();
  mainWindow.once("ready-to-show", () => mainWindow.show());
  loadUrlWithRetry(mainWindow, MAIN_START_URL);

  mainWindow.on("closed", () => {
    mainWindow = null;
    if (serverProcess) killServerProcess(serverProcess);
  });
}

function showStartupFailureDialog(detail) {
  dialog.showMessageBoxSync({
    type: "error",
    title: "Airasoft POS",
    message: "Failed to start system. Please restart the app.",
    detail: detail || "",
  });
}

async function runPackagedStartup(licenseData) {
  const serverPath = resolveServerEntry();
  let splash = null;
  try {
    splash = createSplashWindow();
    startServer(serverPath, licenseData);
    await waitForServer(PORT);
    startBackgroundSyncLoop();
    await splashThenMainWindow(splash);
    splash = null;
  } catch (_err) {
    if (splash && !splash.isDestroyed()) {
      splash.close();
    }
    if (serverProcess) killServerProcess(serverProcess);
    dialog.showErrorBox(
      "Startup Failed",
      "Server did not start. Please reinstall the app."
    );
    app.quit();
  }
}

async function runDevStandaloneStartup(licenseData) {
  const serverPath = resolveServerEntry();
  if (!fs.existsSync(serverPath)) {
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 900,
      minHeight: 600,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: preloadPath,
      },
      title: "Airasoft POS",
      show: false,
      autoHideMenuBar: true,
    });
    mainWindow.setMenuBarVisibility(false);
    mainWindow.removeMenu();
    mainWindow.once("ready-to-show", () => mainWindow.show());
    loadUrlWithRetry(mainWindow, MAIN_START_URL);
    return;
  }

  let splash = null;
  try {
    splash = createSplashWindow();
    startServer(serverPath, licenseData);
    await waitForServer(PORT);
    startBackgroundSyncLoop();
    await splashThenMainWindow(splash);
    splash = null;
  } catch (err) {
    if (splash && !splash.isDestroyed()) {
      splash.close();
    }
    if (serverProcess) killServerProcess(serverProcess);
    showStartupFailureDialog(err.message || String(err));
    app.quit();
  }
}

app.whenReady().then(() => {
  ensureAppDirs();

  if (app.isPackaged) {
    const licensePath = getLicenseFilePath();
    let licenseData = null;
    if (fs.existsSync(licensePath)) {
      const licenseResult = readAndVerifyLicense(licensePath);
      if (!licenseResult.ok) {
        const msg = LICENSE_ERROR_MESSAGES[licenseResult.error] || "License verification failed on this device.";
        dialog.showMessageBoxSync({
          type: "error",
          title: "Airasoft POS – License",
          message: "Access denied",
          detail: msg,
        });
        app.quit();
        return;
      }
      licenseData = licenseResult.data;
    }

    runPackagedStartup(licenseData);
    return;
  }

  const licensePath = getLicenseFilePath();
  let licenseData = null;
  if (fs.existsSync(licensePath)) {
    const licenseResult = readAndVerifyLicense(licensePath);
    if (!licenseResult.ok) {
      const msg = LICENSE_ERROR_MESSAGES[licenseResult.error] || "License verification failed on this device.";
      dialog.showMessageBoxSync({
        type: "error",
        title: "Airasoft POS – License",
        message: "Access denied",
        detail: msg,
      });
      app.quit();
      return;
    }
    licenseData = licenseResult.data;
  }

  const useStandalone =
    process.env.ELECTRON_DEV_STANDALONE === "1" || process.env.ELECTRON_USE_STANDALONE === "1";
  if (useStandalone) {
    runDevStandaloneStartup(licenseData);
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: preloadPath,
    },
    title: "Airasoft POS",
    show: false,
    autoHideMenuBar: true,
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.removeMenu();
  mainWindow.once("ready-to-show", () => mainWindow.show());
  loadUrlWithRetry(mainWindow, MAIN_START_URL);
});

app.on("before-quit", () => {
  app.isQuitting = true;
  stopBackgroundSyncLoop();
  if (serverProcess) killServerProcess(serverProcess);
});

app.on("window-all-closed", () => {
  stopBackgroundSyncLoop();
  if (serverProcess) killServerProcess(serverProcess);
  app.quit();
});
