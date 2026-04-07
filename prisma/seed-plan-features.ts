/**
 * Plan seeding removed. Licensing is now per-shop (license duration on shop creation).
 * Run: npm run db:seed-plan-features (no-op)
 */
import "dotenv/config";
import { prisma } from "../lib/prisma";

async function main() {
  console.log("Plan seeding is no longer used. Create shops with license duration from Admin → Shops.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
