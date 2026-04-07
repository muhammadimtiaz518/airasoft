#!/usr/bin/env node
/**
 * Builds the Android release APK.
 * Run after: npm run build && npx cap sync android
 */
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");

const root = path.join(__dirname, "..");
const androidDir = path.join(root, "android");

if (!fs.existsSync(androidDir)) {
  console.error("Android project not found. Run first: npx cap add android");
  process.exit(1);
}

const isWin = process.platform === "win32";
const gradlew = path.join(androidDir, isWin ? "gradlew.bat" : "gradlew");
if (!fs.existsSync(gradlew)) {
  console.error("Gradle wrapper not found in android/");
  process.exit(1);
}

console.log("Building Android release APK...");
execSync(isWin ? "gradlew.bat assembleRelease" : "./gradlew assembleRelease", {
  cwd: androidDir,
  stdio: "inherit",
});
console.log("APK output: android/app/build/outputs/apk/release/app-release.apk");
