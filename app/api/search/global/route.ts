import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const LIMIT_PER_CATEGORY = 8;
const IMEI_REGEX = /^[0-9]{15}$/;

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    if (!q) {
      return NextResponse.json({
        imei: [],
        usedPhones: [],
        invoices: [],
        customers: [],
        dealers: [],
        products: [],
        suppliers: [],
        exactMatch: null,
      });
    }

    const isImei = IMEI_REGEX.test(q);
    const minChars = isImei ? 15 : 2;
    if (q.length < minChars) {
      return NextResponse.json({
        imei: [],
        usedPhones: [],
        invoices: [],
        customers: [],
        dealers: [],
        products: [],
        suppliers: [],
        exactMatch: null,
      });
    }

    const [imeiResults, usedPhoneResults, invoiceResults, customerResults, dealerResults, productResults, supplierResults] =
      await Promise.all([
        searchIMEI(shopId, q, isImei),
        isImei ? searchUsedPhoneIMEI(shopId, q) : Promise.resolve([]),
        searchInvoices(shopId, q),
        searchCustomers(shopId, q),
        searchDealers(shopId, q),
        searchProducts(shopId, q),
        searchSuppliers(shopId, q),
      ]);

    let exactMatch: {
      type: string;
      href: string;
      imei?: string;
      invoiceId?: number;
      variantId?: number;
      productId?: number;
      brand?: string;
      model?: string;
    } | null = null;
    if (isImei && imeiResults.length === 1) {
      const r = imeiResults[0];
      exactMatch = {
        type: "imei",
        href: `/inventory?imei=${encodeURIComponent(r.imei ?? "")}`,
        imei: r.imei ?? undefined,
        variantId: r.variantId,
        productId: r.productId,
      };
    } else if (imeiResults.length === 0 && usedPhoneResults.length === 1) {
      const r = usedPhoneResults[0];
      exactMatch = {
        type: "used_imei",
        href: `/used-phones?imei=${encodeURIComponent(q)}`,
        imei: q,
        brand: r.brand,
        model: r.model,
      };
    } else if (invoiceResults.length === 1 && invoiceResults[0].invoiceNo.toUpperCase() === q.toUpperCase()) {
      exactMatch = {
        type: "invoice",
        href: `/sales/${invoiceResults[0].id}`,
        invoiceId: invoiceResults[0].id,
      };
    }

    return NextResponse.json({
      imei: imeiResults,
      usedPhones: usedPhoneResults,
      invoices: invoiceResults,
      customers: customerResults,
      dealers: dealerResults,
      products: productResults,
      suppliers: supplierResults,
      exactMatch,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Global Search]", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}

async function searchIMEI(shopId: number, q: string, exactOnly?: boolean) {
  const items = await prisma.inventoryItem.findMany({
    where: exactOnly
      ? { shopId, imei: q }
      : {
          shopId,
          imei: { contains: q, mode: "insensitive" },
        },
    take: exactOnly ? 1 : LIMIT_PER_CATEGORY,
    include: {
      variant: {
        select: {
          id: true,
          sku: true,
          product: { select: { id: true, name: true } },
        },
      },
    },
  });
  return items.map((i) => ({
    id: i.id,
    imei: i.imei,
    variantId: i.variant?.id,
    productId: i.variant?.product?.id,
    product: i.variant ? `${i.variant.product.name} — ${i.variant.sku}` : "",
    status: i.status,
    purchasePrice: i.purchasePrice,
    salePrice: i.salePrice,
  }));
}

async function searchUsedPhoneIMEI(shopId: number, q: string) {
  const phones = await prisma.usedPhone.findMany({
    where: {
      shopId,
      status: { not: "SOLD" },
      OR: [{ imei1: q }, { imei2: q }],
    },
    take: 1,
    select: { id: true, imei1: true, brand: true, model: true },
  });
  return phones.map((p) => ({
    id: p.id,
    imei: p.imei1,
    brand: p.brand,
    model: p.model,
    product: `${p.brand} ${p.model}`.trim(),
    status: "USED",
  }));
}

async function searchInvoices(shopId: number, q: string) {
  const sales = await prisma.sale.findMany({
    where: {
      shopId,
      OR: [
        { invoiceNo: { contains: q, mode: "insensitive" } },
        { customer: { name: { contains: q, mode: "insensitive" } } },
        { customer: { phone: { contains: q } } },
      ],
    },
    take: LIMIT_PER_CATEGORY,
    include: { customer: { select: { name: true } } },
    orderBy: { date: "desc" },
  });
  return sales.map((s) => ({
    id: s.id,
    invoiceNo: s.invoiceNo,
    customer: s.customer.name,
    amount: s.totalAmount,
    date: s.date,
  }));
}

async function searchCustomers(shopId: number, q: string) {
  const customers = await prisma.customer.findMany({
    where: {
      shopId,
      type: { in: ["WALK_IN", "REGULAR"] },
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ],
    },
    take: LIMIT_PER_CATEGORY,
    orderBy: { name: "asc" },
  });
  return customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    balance: c.balance,
  }));
}

async function searchDealers(shopId: number, q: string) {
  const dealers = await prisma.customer.findMany({
    where: {
      shopId,
      type: "DEALER",
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { shopName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ],
    },
    take: LIMIT_PER_CATEGORY,
    orderBy: { name: "asc" },
  });
  return dealers.map((d) => ({
    id: d.id,
    name: d.name,
    shopName: d.shopName,
    phone: d.phone,
    balance: d.balance,
  }));
}

async function searchProducts(shopId: number, q: string) {
  const variants = await prisma.productVariant.findMany({
    where: {
      product: { shopId },
      OR: [
        { product: { name: { contains: q, mode: "insensitive" } } },
        { sku: { contains: q, mode: "insensitive" } },
        { ram: { contains: q, mode: "insensitive" } },
        { storage: { contains: q, mode: "insensitive" } },
        { color: { contains: q, mode: "insensitive" } },
      ],
    },
    take: LIMIT_PER_CATEGORY,
    include: {
      product: { select: { id: true, name: true } },
    },
  });

  const results = await Promise.all(
    variants.map(async (v) => {
      const invItems = await prisma.inventoryItem.findMany({
        where: { variantId: v.id, shopId, status: "IN_STOCK" },
        select: { purchasePrice: true },
      });
      const stock = invItems.length;
      const avgCost =
        invItems.length > 0
          ? invItems.reduce((s, i) => s + i.purchasePrice, 0) / invItems.length
          : v.defaultPurchasePrice;
      return {
        id: v.product.id,
        variantId: v.id,
        name: `${v.product.name} — ${v.sku}`,
        stock,
        avgCost,
      };
    })
  );

  return results;
}

async function searchSuppliers(shopId: number, q: string) {
  const suppliers = await prisma.supplier.findMany({
    where: {
      shopId,
      name: { contains: q, mode: "insensitive" },
    },
    take: LIMIT_PER_CATEGORY,
    orderBy: { name: "asc" },
  });
  return suppliers.map((s) => ({
    id: s.id,
    name: s.name,
  }));
}
