import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Legacy one-click demo entry removed — use POST /api/shop/login with:
 * - Shop ID DEMO001 + password, or
 * - Username demo + password (owner of the demo shop).
 */
export function POST() {
  return NextResponse.json(
    {
      error:
        "Demo button login is retired. Sign in with Shop ID DEMO001 or username demo and your account password.",
    },
    { status: 410 }
  );
}
