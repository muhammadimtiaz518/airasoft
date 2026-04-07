import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { TokenPayload } from "@/lib/auth";

export const DEMO_SHOP_READONLY_MESSAGE =
  "Demo workspace is read-only for this action. Use a real shop for permanent changes.";

export async function shopIdIsDemo(shopId: number): Promise<boolean> {
  const row = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { isDemo: true },
  });
  return row?.isDemo === true;
}

export function demoShopWriteForbiddenResponse(): NextResponse {
  return NextResponse.json({ error: DEMO_SHOP_READONLY_MESSAGE }, { status: 403 });
}

/** True if JWT marks demo session or the tenant shop is demo (covers legacy tokens without isDemo claim). */
export async function isDemoWriteContext(
  shopId: number,
  payload: Pick<TokenPayload, "isDemo"> | null
): Promise<boolean> {
  if (payload?.isDemo === true) return true;
  return shopIdIsDemo(shopId);
}

/**
 * Blocks destructive actions for demo users (user.isDemo) or demo shops (shop.isDemo).
 * Pass the verified JWT payload from getPayloadFromRequest.
 */
export async function blockIfDemoWrites(
  shopId: number,
  payload: Pick<TokenPayload, "isDemo"> | null
): Promise<NextResponse | null> {
  if (await isDemoWriteContext(shopId, payload)) return demoShopWriteForbiddenResponse();
  return null;
}
