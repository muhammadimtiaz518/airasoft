import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

async function ensureSystemShop() {
  let shop = await prisma.shop.findFirst({ where: { name: "System" } });
  if (!shop) {
    shop = await prisma.shop.create({
      data: { name: "System", city: null, isActive: true },
    });
  }
  return shop;
}

/**
 * Ensures at least one SUPER_ADMIN exists (default admin / admin123 on System shop).
 * Safe to call on every server start and on each admin login attempt.
 */
export async function ensureSuperAdminUser(): Promise<void> {
  const existing = await prisma.user.findFirst({
    where: { role: "SUPER_ADMIN" },
  });
  if (existing) return;

  const systemShop = await ensureSystemShop();
  const hashed = await bcrypt.hash("admin123", 10);

  const adminByUsername = await prisma.user.findUnique({
    where: { username: "admin" },
  });

  if (adminByUsername) {
    await prisma.user.update({
      where: { id: adminByUsername.id },
      data: {
        role: "SUPER_ADMIN",
        shopId: systemShop.id,
        password: hashed,
      },
    });
    try {
      await prisma.user.update({
        where: { id: adminByUsername.id },
        data: { plainPassword: "admin123" },
      });
    } catch {
      /* plainPassword column optional in some DBs */
    }
    return;
  }

  try {
    await prisma.user.create({
      data: {
        username: "admin",
        password: hashed,
        role: "SUPER_ADMIN",
        shopId: systemShop.id,
      },
    });
  } catch {
    const nowExists = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN" } });
    if (nowExists) return;
    throw new Error("ensureSuperAdminUser: failed to create default admin");
  }
  try {
    await prisma.user.update({
      where: { username: "admin" },
      data: { plainPassword: "admin123" },
    });
  } catch {
    /* optional */
  }
}
