import { NextResponse } from "next/server";

// Must match package.json version
const APP_VERSION = "0.1.0";

/**
 * GET /api/system/version
 * Returns current app version. Optionally check against latest (e.g. from package registry).
 */
export async function GET() {
  return NextResponse.json({
    version: APP_VERSION,
    build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    env: process.env.NODE_ENV ?? "development",
  });
}
