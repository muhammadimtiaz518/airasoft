import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || searchParams.get("name")?.trim() || searchParams.get("phone")?.trim();
    if (!q) {
      return NextResponse.json({ error: "Query (q, name, or phone) is required" }, { status: 400 });
    }

    const digitsOnly = normalizePhone(q);
    const isPhoneSearch = digitsOnly.length >= 4;

    const customers = await prisma.customer.findMany({
      where: {
        shopId,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { shopName: { contains: q, mode: "insensitive" } },
          ...(isPhoneSearch && digitsOnly ? [{ phone: { contains: digitsOnly } }] : []),
        ],
      },
      orderBy: { name: "asc" },
      take: 20,
    });

    return NextResponse.json(customers);
  } catch (error) {
    console.error("[Customers Search GET]", error);
    return NextResponse.json({ error: "Failed to search customers" }, { status: 500 });
  }
}
