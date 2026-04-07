import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const issues: { type: string; message: string; severity: string; suggestion?: string }[] = [];

    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbMs = Date.now() - dbStart;
    if (dbMs > 300) {
      issues.push({
        type: "ISSUE",
        message: "Database response slow",
        severity: dbMs > 1000 ? "ERROR" : "WARNING",
        suggestion: "Check database load, indexes, and connection pool.",
      });
    }

    const [auditCount, reportCount] = await Promise.all([
      prisma.auditLog.count(),
      prisma.aISystemReport.count(),
    ]);
    if (auditCount > 50000) {
      issues.push({
        type: "ISSUE",
        message: "Large audit log table",
        severity: auditCount > 200000 ? "ERROR" : "WARNING",
        suggestion: "Archive or prune old audit logs to improve performance.",
      });
    }
    if (reportCount > 5000) {
      issues.push({
        type: "ISSUE",
        message: "Large AI system reports table",
        severity: "WARNING",
        suggestion: "Archive or delete old AI system reports.",
      });
    }

    try {
      const productCount = await prisma.product.count();
      if (productCount > 5000) {
        issues.push({
          type: "FIX_SUGGESTION",
          message: "Slow product search (large product table)",
          severity: "WARNING",
          suggestion: "Create database index for product name (and search fields) to speed up search.",
        });
      }
    } catch {
      // Product model may not exist in all schemas
    }

    const created = [];
    for (const issue of issues) {
      const fullMessage = issue.suggestion
        ? `${issue.message} | Suggestion: ${issue.suggestion}`
        : issue.message;
      const report = await prisma.aISystemReport.create({
        data: { type: issue.type, message: fullMessage, severity: issue.severity },
      });
      created.push({ ...report, suggestion: issue.suggestion });
    }

    return NextResponse.json({ issues: created, count: created.length });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    console.error("[AI Doctor Scan]", error);
    return NextResponse.json({ error: "Scan failed" }, { status: 500 });
  }
}
