import { prisma } from "@/lib/prisma";

export type ApprovalSettings = {
  requireDiscountApproval: boolean;
  requirePriceEditApproval: boolean;
};

const KEY = "approvalSettings" as const;

export async function getApprovalSettings(shopId: number): Promise<ApprovalSettings> {
  try {
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: KEY } },
    });
    const v = (row?.value as Record<string, unknown>) ?? {};
    return {
      requireDiscountApproval: v.requireDiscountApproval === true,
      requirePriceEditApproval: v.requirePriceEditApproval === true,
    };
  } catch {
    return { requireDiscountApproval: false, requirePriceEditApproval: false };
  }
}
