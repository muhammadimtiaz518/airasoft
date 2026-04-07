import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPlanFeatures } from "@/lib/shop-plan";
import { isFeatureEnabled } from "@/lib/shop-features";

export const dynamic = "force-dynamic";

/**
 * GET /api/cloud/status
 * Check cloud sync connectivity. Returns: online | offline
 * Modes: LOCAL_ONLY (no sync), LOCAL_CLOUD_BACKUP (sync enabled)
 * Cloud enabled is inherited from plan (cloudBackup) when not set in settings.
 * When CLOUD_BACKUP feature is disabled, returns 200 with status "offline" and reason "feature_disabled" (no 403).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const cloudFeatureEnabled = await isFeatureEnabled(shopId, "CLOUD_BACKUP");
    if (!cloudFeatureEnabled) {
      return NextResponse.json({ status: "offline", reason: "feature_disabled", mode: "LOCAL_ONLY" });
    }

    const [features, backup, planFeatures] = await Promise.all([
      prisma.systemSettings.findUnique({
        where: { shopId_key: { shopId, key: "features" } },
      }),
      prisma.systemSettings.findUnique({
        where: { shopId_key: { shopId, key: "backup" } },
      }),
      getPlanFeatures(shopId),
    ]);
    const f = (features?.value as { cloudSync?: boolean }) ?? {};
    const b = (backup?.value as { cloudSyncMode?: string; cloudBackupEnable?: boolean }) ?? {};
    const cloudEnabled = f.cloudSync ?? b.cloudBackupEnable ?? planFeatures.cloudBackup ?? false;
    const mode = b.cloudSyncMode ?? "LOCAL_ONLY";

    if (!cloudEnabled || mode === "LOCAL_ONLY") {
      return NextResponse.json({ status: "offline", reason: "local_only", mode: "LOCAL_ONLY" });
    }

    const cloudUrl = process.env.CLOUD_SYNC_URL;
    if (!cloudUrl) {
      return NextResponse.json({ status: "offline", reason: "not_configured" });
    }

    const healthUrl = `${cloudUrl.replace(/\/$/, "")}/api/cloud/health`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(healthUrl, {
        method: "GET",
        signal: controller.signal,
      });
      clearTimeout(timeout);
      return NextResponse.json({
        status: res.ok ? "online" : "offline",
        reason: res.ok ? undefined : `http_${res.status}`,
      });
    } catch {
      clearTimeout(timeout);
      return NextResponse.json({ status: "offline", reason: "unreachable" });
    }
  } catch {
    return NextResponse.json({ status: "offline", reason: "unauthorized" });
  }
}
