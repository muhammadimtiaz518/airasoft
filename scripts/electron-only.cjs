#!/usr/bin/env node
/**
 * Opens Electron without auto-starting server.ts (you run `tsx server.ts` yourself).
 */
const path = require("path");
const { spawn } = require("child_process");

process.env.ELECTRON_MANAGED_DEV_SERVER = "0";
const electronBin = require("electron");
const root = path.join(__dirname, "..");
const child = spawn(electronBin, [root], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
child.on("exit", (code) => process.exit(code ?? 0));
