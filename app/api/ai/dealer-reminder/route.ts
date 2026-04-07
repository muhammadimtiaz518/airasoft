import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * Send dealer reminder and log activity
 * POST /api/ai/dealer-reminder
 * Body: { dealerId: number }
 */
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const dealerId = Number(body.dealerId);
    if (!dealerId) {
      return NextResponse.json({ error: "dealerId required" }, { status: 400 });
    }

    const dealer = await prisma.customer.findFirst({
      where: { id: dealerId, shopId, type: "DEALER" },
      select: { id: true, name: true, shopName: true, phone: true, balance: true },
    });
    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    const lastLedger = await prisma.dealerLedger.findFirst({
      where: { dealerId, shopId },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      select: { balance: true },
    });
    const outstandingAmount = lastLedger?.balance ?? dealer.balance ?? 0;

    if (outstandingAmount <= 0) {
      return NextResponse.json({ message: "No outstanding balance" });
    }

    const message = `Dear ${dealer.name}, your outstanding balance of ${outstandingAmount.toFixed(0)} is pending. Please clear payment.`;

    await prisma.dealerReminder.create({
      data: {
        shopId,
        dealerId: dealer.id,
        amount: outstandingAmount,
        message,
        channel: "WHATSAPP",
        status: "SENT",
      },
    });

    const whatsappNumber = dealer.phone?.replace(/\D/g, "") || "";
    const whatsappUrl = whatsappNumber
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
      : null;

    return NextResponse.json({
      success: true,
      message: "Reminder logged",
      whatsappUrl,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Dealer Reminder]", error);
    return NextResponse.json(
      { error: "Failed to send reminder" },
      { status: 500 }
    );
  }
}
