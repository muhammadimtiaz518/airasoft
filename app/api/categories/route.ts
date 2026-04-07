import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId, requireValidShopId } from "@/lib/shop-context";
import { api500 } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const categories = await prisma.category.findMany({
      where: { shopId },
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json(categories);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return api500(error, "Something went wrong. Please try again.");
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

    const category = await prisma.category.create({
      data: { shopId, name },
    });
    return NextResponse.json(category);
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
    return api500(error, "Something went wrong. Please try again.");
  }
}
