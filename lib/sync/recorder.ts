/**
 * In LOCAL mode, record entity changes so they can be pushed to the cloud.
 * Call this after create/update/delete in API routes when isLocal().
 */
import type { Prisma } from "@prisma/client";
import { isLocal } from "@/lib/app-mode";
import { prisma } from "@/lib/prisma";

export type SyncAction = "CREATE" | "UPDATE" | "DELETE";

export async function recordSync(
  shopId: number,
  entityType: string,
  entityId: string,
  action: SyncAction,
  payload: Record<string, unknown>
): Promise<void> {
  if (!isLocal()) return;
  try {
    await prisma.syncQueue.create({
      data: {
        shopId,
        entityType,
        entityId,
        action,
        payload: payload as Prisma.InputJsonValue,
      },
    });
  } catch (e) {
    console.error("[sync recorder]", e);
  }
}
