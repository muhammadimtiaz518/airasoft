import { prisma } from "@/lib/prisma";

export type ShopPushControl = {
  posEnabled: boolean;
  scannerEnabled: boolean;
  salesEnabled: boolean;
  updatedAt: string;
};

const KEY = "adminPushControl";

const DEFAULT_CONTROL: ShopPushControl = {
  posEnabled: true,
  scannerEnabled: true,
  salesEnabled: true,
  updatedAt: new Date(0).toISOString(),
};

function normalizeControl(value: unknown): ShopPushControl {
  if (!value || typeof value !== "object") return DEFAULT_CONTROL;
  const raw = value as Record<string, unknown>;
  return {
    posEnabled: raw.posEnabled !== false,
    scannerEnabled: raw.scannerEnabled !== false,
    salesEnabled: raw.salesEnabled !== false,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

export async function getShopPushControl(shopId: number): Promise<ShopPushControl> {
  const row = await prisma.systemSettings.findUnique({
    where: { shopId_key: { shopId, key: KEY } },
    select: { value: true },
  });
  return normalizeControl(row?.value);
}

export async function setShopPushControl(shopId: number, control: Partial<ShopPushControl>) {
  const current = await getShopPushControl(shopId);
  const next: ShopPushControl = {
    posEnabled: typeof control.posEnabled === "boolean" ? control.posEnabled : current.posEnabled,
    scannerEnabled:
      typeof control.scannerEnabled === "boolean" ? control.scannerEnabled : current.scannerEnabled,
    salesEnabled: typeof control.salesEnabled === "boolean" ? control.salesEnabled : current.salesEnabled,
    updatedAt: new Date().toISOString(),
  };
  await prisma.systemSettings.upsert({
    where: { shopId_key: { shopId, key: KEY } },
    update: { value: next as unknown as object },
    create: { shopId, key: KEY, value: next as unknown as object },
  });
  return next;
}
