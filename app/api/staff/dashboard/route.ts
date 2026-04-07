import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireValidShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import {
  resolveStaffFeaturePermissionsForUserId,
  STAFF_FEATURE_KEYS,
} from "@/lib/staff-feature-permissions";
import { getStaffSettings } from "@/lib/staff-settings";
import { buildStaffDashboardButtons } from "@/lib/staff-dashboard-actions";
import { findLockedStockAuditForStaff } from "@/lib/staff-forced-audit-query";
import { isStaff } from "@/lib/staff-mode";

export const dynamic = "force-dynamic";

/** JWT may store granular role (CASHIER, …) or umbrella STAFF from some login flows. */
const STAFF_DASHBOARD_ROLES = new Set(["STAFF", "MANAGER", "CASHIER", "TECHNICIAN", "SALES"]);

function permissionsToEnabledList(perms: Record<string, boolean>): string[] {
  return STAFF_FEATURE_KEYS.filter((k) => perms[k] === true);
}

function isStaffDashboardRole(role: string): boolean {
  return STAFF_DASHBOARD_ROLES.has(role);
}

/**
 * GET /api/staff/dashboard
 * Auth: JWT via httpOnly cookie (airasoft-token)
 * Body: name, role, permissions[], tasks[], audit, + legacy fields for web UI.
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized", code: "NO_TOKEN" }, { status: 401 });
    }

    if (!payload.shopId || payload.shopId <= 0) {
      return NextResponse.json({ error: "Invalid session: missing shop", code: "NO_SHOP" }, { status: 401 });
    }

    if (!isStaffDashboardRole(payload.role)) {
      return NextResponse.json(
        {
          error: "This dashboard is only for staff accounts.",
          code: "NOT_STAFF",
        },
        { status: 403 }
      );
    }

    const shopId = await requireValidShopId(request);

    const user = await prisma.user.findFirst({
      where: { id: payload.userId, shopId },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        staffFeaturePermissions: true,
      },
    });
    if (!user) {
      return NextResponse.json(
        { error: "User not found for this shop.", code: "USER_NOT_FOUND" },
        { status: 404 }
      );
    }

    const perms = await resolveStaffFeaturePermissionsForUserId(payload.userId, shopId);
    if (!perms) {
      return NextResponse.json({ error: "Could not resolve permissions.", code: "PERMS_ERROR" }, { status: 500 });
    }

    const settings = await getStaffSettings(shopId);

    const buttons = buildStaffDashboardButtons(perms, {
      role: user.role,
      allowStaffStockAudit: settings.allowStaffStockAudit,
      allowStaffTaskAccess: settings.allowStaffTaskAccess,
    });

    const permissionsList = permissionsToEnabledList(perms as Record<string, boolean>);

    const openTasks = await prisma.staffTask.findMany({
      where: {
        shopId,
        staffId: payload.userId,
        status: { in: ["PENDING", "IN_PROGRESS"] },
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      take: 30,
      select: {
        id: true,
        title: true,
        description: true,
        type: true,
        status: true,
        dueDate: true,
      },
    });

    const forcedAudit = await findLockedStockAuditForStaff(shopId, payload.userId);

    const [shopRow, openAudits] = await Promise.all([
      prisma.shop.findUnique({
        where: { id: shopId },
        select: { id: true, name: true },
      }),
      prisma.stockAuditTask.findMany({
        where: {
          shopId,
          staffId: payload.userId,
          status: { in: ["PENDING", "IN_PROGRESS", "PENDING_INVESTIGATION"] },
        },
        orderBy: [{ date: "desc" }, { id: "desc" }],
        take: 5,
        select: { id: true, auditType: true, status: true, date: true },
      }),
    ]);

    const isMgr = user.role === "MANAGER";
    const navShortcuts: { id: string; label: string; href: string }[] = [];
    if (perms.pos || perms.priceView || isMgr) {
      const historyHref = isStaff(user.role) ? "/staff/history" : "/sales";
      navShortcuts.push({ id: "history", label: "History", href: historyHref });
    }

    const spotlightTask = openTasks[0] ?? null;
    const displayName = (user.name?.trim() || user.username || "Staff").trim();
    const effectiveRole = user.role;

    const body = {
      name: displayName,
      role: effectiveRole,
      shopId,
      staffKind: "STAFF" as const,
      permissions: permissionsList,
      tasks: openTasks,
      audits: openAudits,
      audit: forcedAudit,
      shop: shopRow
        ? { id: shopRow.id, name: shopRow.name }
        : { id: shopId, name: "" },
      navShortcuts,
      pollIntervalMs: 12000,
      buttons,
      spotlightTask,
      forcedAudit,
      permissionsDetail: perms,
    };

    return NextResponse.json(body);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }
    console.error("[GET /api/staff/dashboard]", error);
    return NextResponse.json(
      { error: "Failed to load staff dashboard", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}
