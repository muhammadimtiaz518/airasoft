import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const DEFAULT_COA = [
  { code: "1000", name: "Cash", type: "ASSET" as const },
  { code: "1010", name: "Bank", type: "ASSET" as const },
  { code: "1100", name: "Inventory", type: "ASSET" as const },
  { code: "1200", name: "Accounts Receivable", type: "ASSET" as const },
  { code: "2000", name: "Accounts Payable", type: "LIABILITY" as const },
  { code: "3000", name: "Owner Capital", type: "EQUITY" as const },
  { code: "3100", name: "Retained Earnings", type: "EQUITY" as const },
  { code: "4000", name: "Sales Revenue", type: "INCOME" as const },
  { code: "5000", name: "Purchase Expense", type: "EXPENSE" as const },
];

async function main() {
  // System shop for platform admins
  let systemShop = await prisma.shop.findFirst({ where: { name: "System" } });
  if (!systemShop) {
    systemShop = await prisma.shop.create({
      data: { name: "System", city: null, isActive: true },
    });
    console.log("Created system shop");
  }

  let adminUser = await prisma.user.findUnique({ where: { username: "admin" } });
  if (!adminUser) {
    const hashedPassword = await bcrypt.hash("admin123", 10);
    adminUser = await prisma.user.create({
      data: {
        username: "admin",
        password: hashedPassword,
        role: "SUPER_ADMIN",
        shopId: systemShop.id,
      },
    });
    console.log("Created admin user: admin / admin123");
  }

  // Demo shop (DEMO001, isDemo) — sign in via POST /api/shop/login: Shop ID DEMO001 or username demo + password
  let shop = await prisma.shop.findFirst({
    where: { OR: [{ name: "DEMO001" }, { name: "Demo Shop" }] },
  });
  if (!shop) {
    shop = await prisma.shop.create({
      data: {
        name: "DEMO001",
        city: null,
        isActive: true,
        isDemo: true,
        subscriptionEndDate: null,
        subscriptionStatus: "ACTIVE",
      },
    });
    console.log("Created demo shop:", shop.name);
  } else if (shop.name === "Demo Shop") {
    shop = await prisma.shop.update({
      where: { id: shop.id },
      data: {
        name: "DEMO001",
        isDemo: true,
        subscriptionEndDate: null,
        subscriptionStatus: "ACTIVE",
      },
    });
    console.log("Renamed demo shop to:", shop.name);
  }

  shop = await prisma.shop.update({
    where: { id: shop.id },
    data: {
      isDemo: true,
      subscriptionEndDate: null,
      subscriptionStatus: "ACTIVE",
    },
  });

  const demoLicenseKey = "AIR-DEMO-LIFETIME-DEMO001";
  await prisma.license.upsert({
    where: { licenseKey: demoLicenseKey },
    create: {
      licenseKey: demoLicenseKey,
      shopId: shop.id,
      status: "ACTIVE",
      activated: true,
      expiryDate: null,
      activationDate: new Date(),
    },
    update: {
      shopId: shop.id,
      status: "ACTIVE",
      activated: true,
      expiryDate: null,
    },
  });
  console.log("Demo license (LIFETIME) ensured for DEMO001");

  const demoPasswordPlain = "demo123";
  const demoPasswordHash = await bcrypt.hash(demoPasswordPlain, 10);
  let demoUser = await prisma.user.findUnique({ where: { username: "demo" } });
  if (!demoUser) {
    demoUser = await prisma.user.create({
      data: {
        username: "demo",
        password: demoPasswordHash,
        role: "OWNER",
        shopId: shop.id,
        isDemo: true,
      },
    });
    console.log("Created demo user: demo / demo123 (isDemo shop DEMO001)");
  } else {
    await prisma.user.update({
      where: { id: demoUser.id },
      data: {
        password: demoPasswordHash,
        shopId: shop.id,
        role: "OWNER",
        isDemo: true,
      },
    });
    console.log("Updated demo user: demo / demo123 (isDemo)");
  }
  if (!shop.ownerId && demoUser) {
    await prisma.shop.update({
      where: { id: shop.id },
      data: { ownerId: demoUser.id },
    });
  }

  // Brand and category for products
  let brand = await prisma.brand.findFirst({ where: { shopId: shop.id } });
  if (!brand) {
    brand = await prisma.brand.create({ data: { shopId: shop.id, name: "Demo Brand" } });
    console.log("Created demo brand");
  }
  let category = await prisma.category.findFirst({ where: { shopId: shop.id } });
  if (!category) {
    category = await prisma.category.create({ data: { shopId: shop.id, name: "Phones" } });
    console.log("Created demo category");
  }

  const supplierCount = await prisma.supplier.count({ where: { shopId: shop.id } });
  if (supplierCount === 0) {
    await prisma.supplier.createMany({
      data: [
        { id: "seed-1", shopId: shop.id, name: "ABC Traders" },
        { id: "seed-2", shopId: shop.id, name: "Mobile World" },
        { id: "seed-3", shopId: shop.id, name: "Tech Distributors" },
      ],
    });
    console.log("Seeded suppliers");
  }

  const customerCount = await prisma.customer.count({ where: { shopId: shop.id } });
  if (customerCount === 0) {
    await prisma.customer.createMany({
      data: [
        { shopId: shop.id, name: "Walk-in Customer" },
        { shopId: shop.id, name: "John Doe" },
        { shopId: shop.id, name: "Jane Smith" },
      ],
    });
    console.log("Seeded customers");
  }

  for (const acc of DEFAULT_COA) {
    await prisma.chartOfAccount.upsert({
      where: { shopId_code: { shopId: shop.id, code: acc.code } },
      create: { shopId: shop.id, ...acc },
      update: { name: acc.name, type: acc.type },
    });
  }
  console.log("Seeded chart of accounts");

  const exchangeProduct = await prisma.product.findFirst({
    where: { shopId: shop.id, name: "Exchange Resale" },
    include: { variants: true },
  });
  if (!exchangeProduct && brand && category) {
    const prod = await prisma.product.create({
      data: {
        shopId: shop.id,
        name: "Exchange Resale",
        brandId: brand.id,
        categoryId: category.id,
        trackIMEI: false,
      },
    });
    await prisma.productVariant.create({
      data: {
        productId: prod.id,
        sku: "EX-RESALE",
        defaultPurchasePrice: 0,
        defaultSalePrice: 0,
      },
    });
    console.log("Created Exchange Resale product");
  }

  console.log("Seed completed.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
