import { prisma } from "@/lib/prisma";

export type StaffControls = {
  enableBreakMode: boolean;
  enableDeviceLock: boolean;
  enableNotifications: boolean;
  enableStaffChat: boolean;
  enablePenaltySystem: boolean;
};

const DEFAULTS: StaffControls = {
  enableBreakMode: false,
  enableDeviceLock: false,
  enableNotifications: false,
  enableStaffChat: false,
  enablePenaltySystem: false,
};

export async function getStaffControls(shopId: number): Promise<StaffControls> {
  const row = await prisma.systemSettings.findUnique({
    where: { shopId_key: { shopId, key: "staffControls" } },
  });
  return { ...DEFAULTS, ...(row?.value as Partial<StaffControls>) };
}
