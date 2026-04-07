import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCloud } from "@/lib/app-mode";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!isCloud()) {
      return NextResponse.json({ mode: "local", sync: "disabled" });
    }
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      mode: "cloud",
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { mode: "cloud", status: "error", database: "disconnected" },
      { status: 503 }
    );
  }
}
