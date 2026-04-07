import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId, requireValidShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { assertStaffFeaturePermission } from "@/lib/staff-feature-permissions";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const customers = await prisma.customer.findMany({
      where: { shopId },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { sales: true } },
      },
    });
    return NextResponse.json(customers);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Customers GET]", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireValidShopId(request);
    const permErr = await assertStaffFeaturePermission(request, shopId, "customerCreate");
    if (permErr) return permErr;
    const payload = await getPayloadFromRequest(request);
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const phoneRaw = body.phone ? String(body.phone).trim() || null : null;
    const phone = phoneRaw ? phoneRaw.replace(/\D/g, "") || null : null;
    const address = body.address ? String(body.address).trim() || null : null;
    const shopName = body.shopName ? String(body.shopName).trim() || null : null;
    const whatsapp = body.whatsapp ? String(body.whatsapp).trim() || null : null;
    const city = body.city ? String(body.city).trim() || null : null;
    const creditLimit = body.creditLimit != null ? Number(body.creditLimit) : null;
    const openingBalance = body.openingBalance != null ? Number(body.openingBalance) : 0;
    const notes = body.notes ? String(body.notes).trim() || null : null;
    const status = ["ACTIVE", "BLOCKED"].includes(String(body.status || "").toUpperCase())
      ? (String(body.status).toUpperCase() as "ACTIVE" | "BLOCKED")
      : "ACTIVE";
    const type = ["WALK_IN", "REGULAR", "DEALER"].includes(String(body.type || "").toUpperCase())
      ? (String(body.type).toUpperCase() as "WALK_IN" | "REGULAR" | "DEALER")
      : "WALK_IN";
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    if (phone && phone.length >= 4) {
      const existing = await prisma.customer.findMany({
        where: { shopId, phone: { not: null } },
        select: { id: true, phone: true },
      });
      const match = existing.find((c) => c.phone && c.phone.replace(/\D/g, "") === phone);
      if (match) {
        return NextResponse.json(
          await prisma.customer.findUnique({ where: { id: match.id } })
        );
      }
    }

    const opening = !isNaN(openingBalance) ? openingBalance : 0;
    const isDealer = type === "DEALER";

    const customer = await prisma.$transaction(async (tx) => {
      const c = await tx.customer.create({
        data: {
          shopId,
          name,
          shopName,
          phone: phoneRaw || null,
          whatsapp,
          address,
          city,
          creditLimit: creditLimit != null && !isNaN(creditLimit) ? creditLimit : null,
          openingBalance: opening,
          balance: opening,
          status,
          type,
          notes,
        },
      });

      if (isDealer && opening > 0) {
        await tx.ledgerEntry.create({
          data: {
            shopId,
            partyType: "DEALER",
            partyId: String(c.id),
            type: "ADJUSTMENT",
            description: "Opening balance",
            debit: opening,
            credit: 0,
            balance: opening,
          },
        });
      }

      return c;
    });

    if (payload?.userId) {
      logActivity({
        userId: payload.userId,
        shopId,
        action: "USER_CREATED",
        module: "Settings",
        details: `Customer created: ${customer.name}`,
      }).catch(() => {});
    }

    return NextResponse.json(customer);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const err = error as { code?: string };
    if (err.code === "P2003") {
      return NextResponse.json(
        { error: "Selected shop is invalid. Please refresh the page or switch to a valid shop." },
        { status: 400 }
      );
    }
    console.error("[Customers POST]", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
