/**
 * Seed default subscription plans.
 * Run: npm run db:seed-plans (ensure .env has DATABASE_URL)
 */
import "dotenv/config";
import { prisma } from "../lib/prisma";

const PLANS = [
  { planName: "Basic", shopLimit: 1, price: 0, duration: "MONTHLY" },
  { planName: "Pro", shopLimit: 3, price: 2999, duration: "MONTHLY" },
  { planName: "Enterprise", shopLimit: -1, price: 9999, duration: "MONTHLY" },
];

async function main() {
  const existing = await prisma.subscriptionPlan.count();
  if (existing > 0) {
    console.log("Plans already exist, skipping seed");
    return;
  }
  await prisma.subscriptionPlan.createMany({ data: PLANS });
  console.log("Plans seeded:", PLANS.map((p) => p.planName).join(", "));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
