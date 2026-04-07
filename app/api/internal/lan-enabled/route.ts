import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Public read for middleware: whether any shop has LAN staff access enabled.
 * Does not expose secrets.
 */
export async function GET() {
  try {
    const rows = await prisma.systemSettings.findMany({ where: { key: "system" } });
    const enabled = rows.some((r) => {
      const v = r.value as Record<string, unknown> | null;
      return v?.lanStaffAccess === true;
    });
    return NextResponse.json({ enabled });
  } catch {
    return NextResponse.json({ enabled: false });
  }
}
