import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const imei = searchParams.get("imei");
    const customerName = searchParams.get("customerName");
    const status = searchParams.get("status"); // active | expired

    const where: Record<string, unknown> = { shopId };
    if (imei?.trim()) {
      (where as { imei?: { contains: string; mode: string } }).imei = { contains: imei.trim(), mode: "insensitive" };
    }
    if (customerName?.trim()) {
      (where as { customer?: { name: { contains: string; mode: string } } }).customer = { name: { contains: customerName.trim(), mode: "insensitive" } };
    }
    if (status === "active") (where as { expiryDate?: { gte: Date } }).expiryDate = { gte: new Date() };
    if (status === "expired") (where as { expiryDate?: { lt: Date } }).expiryDate = { lt: new Date() };

    const warranties = await prisma.warranty.findMany({
      where,
      orderBy: { expiryDate: "asc" },
      take: 100,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
      },
    });

    const result = warranties.map((w) => ({
      ...w,
      status: w.expiryDate >= new Date() ? "ACTIVE" : "EXPIRED",
    }));
    return NextResponse.json(result);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Warranties GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
