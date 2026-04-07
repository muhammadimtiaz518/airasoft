import { prisma } from "@/lib/prisma";

/** Whether LAN staff access is enabled for this shop (from system settings). */
export async function getLanStaffAccessForShop(shopId: number): Promise<boolean> {
  const row = await prisma.systemSettings.findUnique({
    where: { shopId_key: { shopId, key: "system" } },
  });
  const v = row?.value as Record<string, unknown> | undefined;
  return v?.lanStaffAccess === true;
}

/** Whether any shop has LAN enabled (for internal / middleware). */
export async function getAnyLanStaffAccessEnabled(): Promise<boolean> {
  const rows = await prisma.systemSettings.findMany({ where: { key: "system" } });
  return rows.some((r) => {
    const v = r.value as Record<string, unknown> | null;
    return v?.lanStaffAccess === true;
  });
}
