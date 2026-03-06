import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../app/generated/prisma/client";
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

  // Default shop for demo
  let shop = await prisma.shop.findFirst({ where: { name: "Default Shop" } });
  if (!shop) {
    shop = await prisma.shop.create({
      data: { name: "Default Shop", city: null, isActive: true },
    });
    console.log("Created shop:", shop.name);
  }

  let demoUser = await prisma.user.findFirst({ where: { username: "demo", shopId: shop.id } });
  if (!demoUser) {
    const hashedPassword = await bcrypt.hash("admin123", 10);
    demoUser = await prisma.user.create({
      data: {
        username: "demo",
        password: hashedPassword,
        role: "OWNER",
        shopId: shop.id,
      },
    });
    console.log("Created demo admin: demo / admin123");
  }
  // Set shop owner if not set
  if (!shop.ownerId && demoUser) {
    await prisma.shop.update({
      where: { id: shop.id },
      data: { ownerId: demoUser.id },
    });
  }

  const supplierCount = await prisma.supplier.count({ where: { shopId: shop.id } });
  if (supplierCount === 0) {
    await prisma.supplier.createMany({
      data: [
        { id: "1", shopId: shop.id, name: "ABC Traders" },
        { id: "2", shopId: shop.id, name: "Mobile World" },
        { id: "3", shopId: shop.id, name: "Tech Distributors" },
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

  // Exchange Resale product (for reselling exchanged phones)
  const exchangeBrand = await prisma.brand.findFirst({ where: { shopId: shop.id } });
  const exchangeCategory = await prisma.category.findFirst({ where: { shopId: shop.id } });
  if (exchangeBrand && exchangeCategory) {
    const exchangeProduct = await prisma.product.findFirst({
      where: { shopId: shop.id, name: "Exchange Resale" },
      include: { variants: true },
    });
    if (!exchangeProduct) {
      const prod = await prisma.product.create({
        data: {
          shopId: shop.id,
          name: "Exchange Resale",
          brandId: exchangeBrand.id,
          categoryId: exchangeCategory.id,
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
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
