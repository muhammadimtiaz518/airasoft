#!/usr/bin/env node
/**
 * Add export const dynamic = "force-dynamic" to every app/api route.ts that does not have it.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiDir = path.join(__dirname, "..", "app", "api");
const LINE = 'export const dynamic = "force-dynamic";';

function walk(dir, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, files);
    else if (e.name === "route.ts") files.push(full);
  }
  return files;
}

const routes = walk(apiDir);
let added = 0;
for (const file of routes) {
  let content = fs.readFileSync(file, "utf8");
  if (content.includes("dynamic") && content.includes("force-dynamic")) continue;
  // Insert after first line (often an import or "use server"). Prefer after first block of imports.
  const lines = content.split("\n");
  let insertAt = 0;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith("import ") || trimmed.startsWith("import{") || trimmed === "" || trimmed.startsWith("//")) {
      insertAt = i + 1;
    } else {
      break;
    }
  }
  lines.splice(insertAt, 0, LINE, "");
  fs.writeFileSync(file, lines.join("\n"));
  added++;
  console.log("Added to:", path.relative(apiDir, file));
}
console.log("Done. Added force-dynamic to", added, "route(s).");
