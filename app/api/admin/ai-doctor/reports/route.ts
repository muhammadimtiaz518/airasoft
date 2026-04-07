import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const severity = searchParams.get("severity");
    const limit = Math.min(Number(searchParams.get("limit")) || 50, 100);
    const where: { type?: string; severity?: string } = {};
    if (type) where.type = type;
    if (severity) where.severity = severity;
    const reports = await prisma.aISystemReport.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return NextResponse.json(reports);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    console.error("[AI Doctor Reports]", error);
    return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);
    const body = await request.json().catch(() => ({}));
    const type = (body as { type?: string }).type;
    const message = (body as { message?: string }).message;
    const severity = (body as { severity?: string }).severity;
    if (!type || !message || !severity) {
      return NextResponse.json({ error: "type, message, severity required" }, { status: 400 });
    }
    const report = await prisma.aISystemReport.create({
      data: { type, message, severity },
    });
    return NextResponse.json(report);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    console.error("[AI Doctor Reports POST]", error);
    return NextResponse.json({ error: "Failed to create report" }, { status: 500 });
  }
}
