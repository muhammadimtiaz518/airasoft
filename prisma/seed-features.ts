/**
 * Seed global Feature definitions.
 * Run: npm run db:seed-features (ensure .env has DATABASE_URL)
 */
import "dotenv/config";
import { prisma } from "../lib/prisma";

const FEATURES = [
  { code: "POS", name: "POS" },
  { code: "ACCESSORIES", name: "Accessories" },
  { code: "USED_MOBILES", name: "Used Mobiles" },
  { code: "LUCKY_DRAW", name: "Lucky Draw" },
  { code: "AI_PRICE_SUGGESTION", name: "AI Price Suggestion" },
  { code: "CLOUD_BACKUP", name: "Cloud Backup" },
  { code: "STAFF_MANAGEMENT", name: "Staff Management" },
  { code: "ADVANCED_REPORTS", name: "Advanced Reports" },
];

async function main() {
  const existing = await prisma.feature.count();
  if (existing > 0) {
    console.log("Features already exist, skipping seed");
    return;
  }
  await prisma.feature.createMany({ data: FEATURES });
  console.log("Features seeded:", FEATURES.map((f) => f.name).join(", "));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
