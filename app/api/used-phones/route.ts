import { NextRequest, NextResponse } from "next/server";
import { Prisma, UsedPhoneStatus } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { recordIMEIHistory } from "@/lib/imei-history";
import { getStaffSettings } from "@/lib/staff-settings";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwner } from "@/lib/staff-security";
import { checkImeiDuplicate } from "@/lib/imei-duplicate-check";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const status = searchParams.get("status")?.trim();
    const imei = searchParams.get("imei")?.trim();

    const where: Prisma.UsedPhoneWhereInput = {
      shopId,
    };

    if (status) {
      where.status = status as UsedPhoneStatus;
    }

    if (imei) {
      where.imei1 = imei;
    }

    if (q) {
      where.OR = [
        { imei1: { contains: q } },
        { imei2: { contains: q } },
        { brand: { contains: q, mode: "insensitive" } },
        { model: { contains: q, mode: "insensitive" } },
        { seller: { name: { contains: q, mode: "insensitive" } } },
        { customer: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const phones = await prisma.usedPhone.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        seller: { select: { id: true, name: true, phone: true, cnic: true } },
        customer: { select: { id: true, name: true } },
        technician: { select: { id: true, username: true } },
      },
    });

    return NextResponse.json(phones);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phones GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch used phones" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const body = await request.json();

    const {
      brand,
      model,
      storage,
      color,
      imei1,
      imei2,
      batteryHealth,
      condition,
      purchasePrice,
      expectedSalePrice,
      purchaseType = "DIRECT_PURCHASE",
      notes,
      supplierCustomerId,
      seller,
      customerName,
      staffPurchase,
    } = body;

    const staffSettings = await getStaffSettings(shopId);
    if (payload && !isOwner(payload.role) && !staffSettings.allowStaffUsedPhonePurchase) {
      return NextResponse.json(
        { error: "Staff are not allowed to create used phone purchases. Enable in Settings → Staff Permissions." },
        { status: 403 }
      );
    }
    let purchasedById: number | null = null;
    if (staffPurchase && staffSettings.allowStaffUsedPhonePurchase && payload?.userId) {
      purchasedById = payload.userId;
    }

    if (!brand || !model || !imei1 || !condition || purchasePrice == null || expectedSalePrice == null) {
      return NextResponse.json(
        {
          error:
            "brand, model, imei1, condition, purchasePrice, expectedSalePrice are required",
        },
        { status: 400 }
      );
    }

    const price = Number(purchasePrice) || 0;
    const expected = Number(expectedSalePrice) || 0;
    if (price <= 0 || expected <= 0) {
      return NextResponse.json(
        { error: "purchasePrice and expectedSalePrice must be positive" },
        { status: 400 }
      );
    }

    let sellerId: number | null = null;

    if (seller && typeof seller === "object") {
      const s = seller as {
        name: string;
        fatherName?: string;
        phone: string;
        cnic: string;
        address?: string;
        city?: string;
      };
      if (s.name && s.phone && s.cnic) {
        const created = await prisma.usedPhoneSeller.create({
          data: {
            shopId,
            name: String(s.name).trim(),
            fatherName: s.fatherName ? String(s.fatherName).trim() : null,
            phone: String(s.phone).trim(),
            cnic: String(s.cnic).trim(),
            address: s.address ? String(s.address).trim() : null,
            city: s.city ? String(s.city).trim() : null,
          },
        });
        sellerId = created.id;
      }
    }

    const imeiTrimmed = String(imei1).trim();

    const imeiErr = await checkImeiDuplicate(prisma, imeiTrimmed, shopId);
    if (imeiErr) {
      return NextResponse.json({ error: imeiErr }, { status: 400 });
    }
    const existingUsed = await prisma.usedPhone.findFirst({
      where: { shopId, imei1: imeiTrimmed },
      select: { id: true },
    });
    if (existingUsed) {
      return NextResponse.json({ error: "Duplicate IMEI detected." }, { status: 400 });
    }

    const phone = await prisma.usedPhone.create({
      data: {
        shopId,
        brand: String(brand).trim(),
        model: String(model).trim(),
        storage: storage ? String(storage).trim() : null,
        color: color ? String(color).trim() : null,
        imei1: imeiTrimmed,
        imei2: imei2 ? String(imei2).trim() : null,
        batteryHealth: batteryHealth ? String(batteryHealth).trim() : null,
        condition: String(condition).trim(),
        purchasePrice: price,
        expectedSalePrice: expected,
        purchasedById,
        status: "PENDING_TEST",
        purchaseType: (purchaseType as "DIRECT_PURCHASE" | "EXCHANGE" | "CONSIGNMENT") || "DIRECT_PURCHASE",
        notes: notes ? String(notes).trim() : null,
        sellerId,
        supplierCustomerId: supplierCustomerId != null ? Number(supplierCustomerId) : null,
      },
      include: {
        seller: { select: { id: true, name: true, phone: true, cnic: true } },
      },
    });

    await recordIMEIHistory(prisma, {
      imei: imeiTrimmed,
      event: "PURCHASED",
      referenceType: "USED_PHONE",
      referenceId: String(phone.id),
      shopId,
    });

    return NextResponse.json(phone);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phones POST]", error);
    return NextResponse.json(
      { error: "Failed to create used phone" },
      { status: 500 }
    );
  }
}
