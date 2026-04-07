#!/usr/bin/env node
/**
 * Downloads Node.js Windows x64 binary for embedding in the Electron Windows build.
 * Run before: npm run desktop (electron-builder --win)
 */
const fs = require("fs");
const path = require("path");
const https = require("https");
const { execSync } = require("child_process");

const NODE_VERSION = "20.10.0";
const OUT_DIR = path.join(__dirname, "..", ".cache", "node-win");
const NODE_DIR = path.join(OUT_DIR, "node");
const ZIP_URL = `https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-win-x64.zip`;
const ZIP_PATH = path.join(OUT_DIR, "node.zip");
const isWin = require("os").platform() === "win32";

if (fs.existsSync(path.join(NODE_DIR, "node.exe"))) {
  console.log("Node Windows binary already present at", NODE_DIR);
  process.exit(0);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

function download(url) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(ZIP_PATH);
    https.get(url, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        return download(res.headers.location).then(resolve).catch(reject);
      }
      res.pipe(file);
      file.on("finish", () => {
        file.close();
        resolve();
      });
    }).on("error", (err) => {
      fs.unlink(ZIP_PATH, () => {});
      reject(err);
    });
  });
}

function extract() {
  const extracted = path.join(OUT_DIR, `node-v${NODE_VERSION}-win-x64`);
  if (fs.existsSync(NODE_DIR)) fs.rmSync(NODE_DIR, { recursive: true });
  if (isWin) {
    execSync(`powershell -Command "Expand-Archive -Path '${ZIP_PATH}' -DestinationPath '${OUT_DIR}' -Force"`, { stdio: "inherit" });
  } else {
    execSync(`unzip -o "${ZIP_PATH}" -d "${OUT_DIR}"`, { stdio: "inherit" });
  }
  fs.renameSync(extracted, NODE_DIR);
  fs.unlinkSync(ZIP_PATH);
}

console.log("Downloading Node.js", NODE_VERSION, "for Windows...");
download(ZIP_URL)
  .then(() => {
    console.log("Extracting...");
    extract();
    console.log("Node Windows binary ready at", NODE_DIR);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
