import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const start = Date.now();

    let dbStatus: "OK" | "WARNING" | "ERROR" = "OK";
    let dbMs = 0;
    try {
      const dbStart = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      dbMs = Date.now() - dbStart;
      if (dbMs > 500) dbStatus = "WARNING";
      if (dbMs > 2000) dbStatus = "ERROR";
    } catch {
      dbStatus = "ERROR";
    }

    const apiMs = Date.now() - start;
    let apiStatus: "Good" | "Warning" | "Error" = "Good";
    if (apiMs > 300) apiStatus = "Warning";
    if (apiMs > 1000) apiStatus = "Error";

    let logsStatus: "OK" | "Warning" | "Error" = "OK";
    try {
      const reportCount = await prisma.aISystemReport.count({
        where: {
          severity: "ERROR",
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      });
      const auditCount = await prisma.auditLog.count({
        where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      });
      if (reportCount > 50 || auditCount > 10000) logsStatus = "Warning";
      if (reportCount > 200) logsStatus = "Error";
    } catch {
      logsStatus = "Error";
    }

    let storageStatus: "OK" | "Warning" | "Error" = "OK";
    try {
      const [shops, users, sales] = await Promise.all([
        prisma.shop.count(),
        prisma.user.count(),
        prisma.sale.count(),
      ]);
      const total = shops + users + sales;
      if (total > 500000) storageStatus = "Warning";
      if (total > 2000000) storageStatus = "Error";
    } catch {
      storageStatus = "Error";
    }

    return NextResponse.json({
      database: { status: dbStatus, responseTimeMs: dbMs },
      api: { status: apiStatus, responseTimeMs: apiMs },
      logs: { status: logsStatus },
      storage: { status: storageStatus },
      lastChecked: new Date().toISOString(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    console.error("[AI Doctor Health]", error);
    return NextResponse.json({ error: "Health check failed" }, { status: 500 });
  }
}
