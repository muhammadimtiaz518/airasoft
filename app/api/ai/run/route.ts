import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runAIBrain } from "@/lib/ai-brain";

export const dynamic = "force-dynamic";

/**
 * AI Brain Cron - Run every 6 hours
 * Call with: GET /api/ai/run?secret=YOUR_CRON_SECRET
 * Or use Vercel Cron: vercel.json crons with path /api/ai/run and schedule "0 0,6,12,18 * * *"
 */
export async function GET(request: NextRequest) {
  try {
    const secret = request.nextUrl.searchParams.get("secret");
    const cronSecret = process.env.CRON_SECRET ?? process.env.AI_CRON_SECRET;
    if (cronSecret && secret !== cronSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const shops = await prisma.shop.findMany({
      where: { isActive: true },
      select: { id: true },
    });

    const results: { shopId: number; status: string; draftPurchases?: number; remindersSent?: number }[] = [];

    for (const shop of shops) {
      try {
        const brainResult = await runAIBrain(prisma, shop.id);

        let draftPurchases = 0;
        let remindersSent = 0;

        for (const reorder of brainResult.reorderSuggestions) {
          if (reorder.currentStock <= 1 && reorder.suggestedReorder > 0) {
            const created = await createAIDraftPurchase(prisma, shop.id, reorder);
            if (created) draftPurchases++;
          }
        }

        for (const dealer of brainResult.dealerReminderCandidates) {
          const sent = await sendDealerReminder(prisma, shop.id, dealer);
          if (sent) remindersSent++;
        }

        results.push({
          shopId: shop.id,
          status: "ok",
          draftPurchases,
          remindersSent,
        });
      } catch (err) {
        console.error(`[AI Run] Shop ${shop.id}:`, err);
        results.push({ shopId: shop.id, status: "error" });
      }
    }

    return NextResponse.json({
      success: true,
      shopsProcessed: shops.length,
      results,
    });
  } catch (error) {
    console.error("[AI Run]", error);
    return NextResponse.json(
      { error: "AI run failed" },
      { status: 500 }
    );
  }
}

async function createAIDraftPurchase(
  prisma: typeof import("@/lib/prisma").prisma,
  shopId: number,
  reorder: { variantId: number; variantName: string; suggestedReorder: number; productId: number; estimatedCost: number }
): Promise<boolean> {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const existingDraft = await prisma.purchase.findFirst({
    where: {
      shopId,
      status: "DRAFT",
      invoiceNumber: { startsWith: "AI-DRAFT-" },
      createdAt: { gte: dayAgo },
      items: { some: { variantId: reorder.variantId } },
    },
  });
  if (existingDraft) return false;

  const supplier = await prisma.supplier.findFirst({
    where: { shopId },
    select: { id: true },
  });
  if (!supplier) return false;

  const variant = await prisma.productVariant.findUnique({
    where: { id: reorder.variantId },
    select: { defaultPurchasePrice: true },
  });
  if (!variant) return false;

  const invoiceNumber = `AI-DRAFT-${Date.now()}`;
  const totalAmount = variant.defaultPurchasePrice * reorder.suggestedReorder;

  await prisma.purchase.create({
    data: {
      shopId,
      supplierId: supplier.id,
      invoiceNumber,
      date: new Date().toISOString().split("T")[0],
      status: "DRAFT",
      totalAmount,
      paidAmount: 0,
      dueAmount: totalAmount,
      paymentMethod: "Cash",
    },
  });

  const purchase = await prisma.purchase.findFirst({
    where: { shopId, invoiceNumber },
  });
  if (!purchase) return false;

  await prisma.purchaseItem.create({
    data: {
      purchaseId: purchase.id,
      variantId: reorder.variantId,
      purchasePrice: variant.defaultPurchasePrice,
      quantity: reorder.suggestedReorder,
      condition: "New",
      warrantyDays: 0,
      boxStatus: false,
    },
  });

  return true;
}

async function sendDealerReminder(
  prisma: typeof import("@/lib/prisma").prisma,
  shopId: number,
  dealer: { dealerId: number; dealerName: string; shopName: string | null; phone: string | null; outstandingAmount: number }
): Promise<boolean> {
  const lastReminder = await prisma.dealerReminder.findFirst({
    where: { shopId, dealerId: dealer.dealerId },
    orderBy: { createdAt: "desc" },
  });
  if (lastReminder) {
    const hoursSince = (Date.now() - lastReminder.createdAt.getTime()) / (60 * 60 * 1000);
    if (hoursSince < 24) return false;
  }

  const message = `Dear ${dealer.dealerName}, your outstanding balance of ${dealer.outstandingAmount.toFixed(0)} is pending. Please clear payment.`;
  await prisma.dealerReminder.create({
    data: {
      shopId,
      dealerId: dealer.dealerId,
      amount: dealer.outstandingAmount,
      message,
      channel: "WHATSAPP",
      status: "SENT",
    },
  });

  return true;
}
