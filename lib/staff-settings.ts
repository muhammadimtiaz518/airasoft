import { prisma } from "@/lib/prisma";

export type StaffSettings = {
  allowStaffPosSale: boolean;
  allowStaffUsedPhonePurchase: boolean;
  allowStaffViewSalePrice: boolean;
  allowStaffCommission: boolean;
  allowStaffDailyAllowance: boolean;
  allowStaffCashDrawer: boolean;
  allowStaffTaskAssignment: boolean;
  /** Staff can see / complete assigned tasks (mobile). */
  allowStaffTaskAccess: boolean;
  allowStaffLeaveRequests: boolean;
  allowStaffStockAudit: boolean;
};

const DEFAULTS: StaffSettings = {
  allowStaffPosSale: false,
  allowStaffUsedPhonePurchase: false,
  allowStaffViewSalePrice: false,
  allowStaffCommission: false,
  allowStaffDailyAllowance: false,
  allowStaffCashDrawer: false,
  allowStaffTaskAssignment: false,
  allowStaffTaskAccess: false,
  allowStaffLeaveRequests: false,
  allowStaffStockAudit: false,
};

export async function getStaffSettings(shopId: number): Promise<StaffSettings> {
  try {
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "staffPermissions" } },
    });
    if (row?.value && typeof row.value === "object") {
      return { ...DEFAULTS, ...(row.value as Partial<StaffSettings>) };
    }
  } catch {
    // ignore
  }
  return DEFAULTS;
}
