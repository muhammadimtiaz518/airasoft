/**
 * Seed default Plan (subscription plan features).
 * Run: npm run db:seed-plan-features (ensure .env has DATABASE_URL)
 */
import "dotenv/config";
import { prisma } from "../lib/prisma";

const DEFAULT_PLANS = [
  {
    name: "Free Plan",
    price: 0,
    staffLimit: 1,
    aiEnabled: false,
    luckyDraw: false,
    cloudBackup: false,
    isActive: true,
  },
  {
    name: "Business Plan",
    price: 29,
    staffLimit: 5,
    aiEnabled: false,
    luckyDraw: false,
    cloudBackup: false,
    isActive: true,
  },
  {
    name: "Pro Plan",
    price: 99,
    staffLimit: -1, // unlimited
    aiEnabled: true,
    luckyDraw: true,
    cloudBackup: true,
    isActive: true,
  },
];

async function main() {
  const existing = await prisma.plan.count();
  if (existing > 0) {
    console.log("Plans (Plan) already exist, skipping seed");
    return;
  }
  await prisma.plan.createMany({ data: DEFAULT_PLANS });
  console.log("Plans seeded:", DEFAULT_PLANS.map((p) => p.name).join(", "));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
