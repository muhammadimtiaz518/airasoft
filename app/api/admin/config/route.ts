import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

/** GET - Get admin config (maxShopsPerOwner, etc.) */
export async function GET(request: NextRequest) {
  try {
    const payload = await requireSuperAdmin(request);
    const shopId = payload?.shopId ?? 1;
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "admin" } },
    });
    const value = (row?.value as Record<string, unknown>) ?? {};
    return NextResponse.json({
      maxShopsPerOwner: (value.maxShopsPerOwner as number) ?? 10,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

/** POST - Update admin config */
export async function POST(request: NextRequest) {
  try {
    const payload = await requireSuperAdmin(request);
    const shopId = payload?.shopId ?? 1;
    const body = await request.json();
    const maxShopsPerOwner = body.maxShopsPerOwner != null ? Number(body.maxShopsPerOwner) : undefined;
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "admin" } },
    });
    const current = (row?.value as Record<string, unknown>) ?? {};
    const updated = {
      ...current,
      ...(maxShopsPerOwner != null && !isNaN(maxShopsPerOwner) && maxShopsPerOwner >= 1
        ? { maxShopsPerOwner }
        : {}),
    };
    await prisma.systemSettings.upsert({
      where: { shopId_key: { shopId, key: "admin" } },
      create: { shopId, key: "admin", value: updated },
      update: { value: updated },
    });
    return NextResponse.json({ maxShopsPerOwner: updated.maxShopsPerOwner ?? 10 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
