import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId, requireValidShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const DEFAULT_ACCESSORY_CATEGORIES = ["Charger", "Cable", "Handsfree", "Power Bank", "Mobile Cover", "Screen Guard", "Case", "Other"];

/**
 * GET /api/accessories/categories
 * Returns same Category list as /api/categories (unified model for mobile + accessories).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireValidShopId(request);

    let categories = await prisma.category.findMany({
      where: { shopId },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });

    if (categories.length === 0) {
      for (const name of DEFAULT_ACCESSORY_CATEGORIES) {
        await prisma.category.upsert({
          where: { shopId_name: { shopId, name } },
          create: { shopId, name },
          update: {},
        });
      }
      categories = await prisma.category.findMany({
        where: { shopId },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      });
    }
    return NextResponse.json(categories);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Accessory Categories GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireValidShopId(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const name = body && typeof body === "object" && "name" in body
      ? String((body as { name?: unknown }).name ?? "").trim()
      : "";
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const cat = await prisma.category.create({
      data: { shopId, name },
    });
    return NextResponse.json(cat);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const err = error as { code?: string };
    if (err.code === "P2002") {
      return NextResponse.json({ error: "Category name already exists" }, { status: 400 });
    }
    if (err.code === "P2003") {
      return NextResponse.json(
        { error: "Selected shop is invalid. Please refresh the page or switch to a valid shop." },
        { status: 400 }
      );
    }
    console.error("[Accessory Categories POST]", error);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
