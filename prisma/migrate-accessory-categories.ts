/**
 * Migration: Unify AccessoryCategory into Category
 * Usage: npx tsx prisma/migrate-accessory-categories.ts
 * Then: npx prisma db push
 */
import "dotenv/config";
import { prisma } from "../lib/prisma";

async function main() {
  let acList: { id: number; shopId: number; name: string }[];
  try {
    acList = await prisma.$queryRaw`
      SELECT id, "shopId", name FROM accessory_categories
    `;
  } catch {
    console.log("accessory_categories table does not exist - nothing to migrate.");
    return;
  }

  if (acList.length === 0) {
    console.log("No accessory categories to migrate.");
    await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS accessory_categories CASCADE`);
    return;
  }

  const idMap = new Map<number, number>();

  for (const ac of acList) {
    let category = await prisma.category.findFirst({
      where: { shopId: ac.shopId, name: ac.name },
      select: { id: true },
    });
    if (!category) {
      category = await prisma.category.create({
        data: { shopId: ac.shopId, name: ac.name },
        select: { id: true },
      });
    }
    idMap.set(ac.id, category.id);
  }

  const products = await prisma.$queryRaw<{ id: number; categoryId: number }[]>`
    SELECT id, "categoryId" FROM accessory_products
  `;

  for (const p of products) {
    const newCategoryId = idMap.get(p.categoryId);
    if (newCategoryId !== undefined && newCategoryId !== p.categoryId) {
      await prisma.accessoryProduct.update({
        where: { id: p.id },
        data: { categoryId: newCategoryId },
      });
    }
  }

  await prisma.$executeRawUnsafe(
    `ALTER TABLE accessory_products DROP CONSTRAINT IF EXISTS accessory_products_category_id_fkey`
  );
  await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS accessory_categories CASCADE`);
  console.log("Migration complete. Run: npx prisma db push");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
