import type { PrismaClient } from "@/app/generated/prisma/client";

export type IMEIEvent = "PURCHASED" | "TESTED" | "REPAIRED" | "SOLD";

export async function recordIMEIHistory(
  tx: PrismaClient,
  params: {
    imei: string;
    event: IMEIEvent;
    referenceType?: string;
    referenceId?: string;
    shopId: number;
  }
) {
  await tx.iMEIHistory.create({
    data: {
      imei: params.imei,
      event: params.event,
      referenceType: params.referenceType ?? "USED_PHONE",
      referenceId: params.referenceId != null ? String(params.referenceId) : null,
      shopId: params.shopId,
    },
  });
}
