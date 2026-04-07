import { prisma } from "@/lib/prisma";

let loggedForcedAuditDegraded = false;

/**
 * Stock audit assigned with lockDashboard — staff mobile must complete before other navigation.
 * Tolerates DB/Prisma without `lock_dashboard` column (returns null + one-time warn).
 */
export async function findLockedStockAuditForStaff(shopId: number, staffId: number) {
  try {
    return await prisma.stockAuditTask.findFirst({
      where: {
        shopId,
        staffId,
        lockDashboard: true,
        status: { in: ["PENDING", "IN_PROGRESS", "PENDING_INVESTIGATION"] },
      },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      select: {
        id: true,
        auditType: true,
        date: true,
        status: true,
        lockDashboard: true,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (
      msg.includes("lockDashboard") ||
      msg.includes("lock_dashboard") ||
      msg.includes("Unknown argument") ||
      msg.includes("Unknown field") ||
      msg.includes("does not exist") ||
      msg.includes("P2022")
    ) {
      if (!loggedForcedAuditDegraded) {
        loggedForcedAuditDegraded = true;
        console.warn(
          "[staff-forced-audit] lock_dashboard unavailable until DB + Prisma match (migrate stock_audit lock field)."
        );
      }
      return null;
    }
    throw e;
  }
}
