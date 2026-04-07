import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import bcrypt from "bcryptjs";
import { generateLicenseKey } from "@/lib/license-key";
import { getDaysForDurationType } from "@/lib/subscription";
import { generateRandomPassword } from "@/lib/admin-password";

type TransactionClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export const dynamic = "force-dynamic";

/** Generate a unique license key (AIR-XXXX-XXXX-XXXX) using the transaction client to avoid duplicates. */
async function generateUniqueLicenseKey(tx: TransactionClient): Promise<string> {
  const maxAttempts = 50;
  for (let i = 0; i < maxAttempts; i++) {
    const key = generateLicenseKey();
    const exists = await tx.license.findUnique({ where: { licenseKey: key } });
    if (!exists) return key;
  }
  throw new Error("Could not generate unique license key");
}

/** Calculate license expiry from duration: 1 Month → +30 days, 3 Months → +90, 1 Year → +365, Lifetime → null. */
function calculateExpiry(duration: string): Date | null {
  const days = getDaysForDurationType(duration);
  if (days < 0) return null; // LIFETIME
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() + days);
  return end;
}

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

const VALID_DURATIONS = ["MONTH_1", "MONTHS_3", "MONTHS_6", "YEAR_1", "YEARS_2", "LIFETIME"] as const;

function baseUsernameFromOwner(ownerName: string): string {
  const first = ownerName.trim().split(/\s+/)[0] || "owner";
  const normalized = first.toLowerCase().replace(/[^a-z0-9]/g, "");
  return normalized.length >= 2 ? normalized : "owner";
}

async function generateNextOwnerUsername(tx: TransactionClient, ownerName: string): Promise<string> {
  const base = baseUsernameFromOwner(ownerName);
  const matches = await tx.user.findMany({
    where: { username: { startsWith: base } },
    select: { username: true },
  });
  let max = 0;
  for (const m of matches) {
    const u = m.username.toLowerCase();
    const hit = u.match(new RegExp(`^${base}(\\d+)$`));
    if (!hit) continue;
    const n = Number(hit[1]);
    if (Number.isFinite(n)) max = Math.max(max, n);
  }
  const next = String(max + 1).padStart(2, "0");
  return `${base}${next}`;
}

// GET /api/admin/shops - list all shops (admin only)
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    let shops;
    try {
      shops = await prisma.shop.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { users: true } },
          owner: { select: { username: true, plainPassword: true } },
          users: {
            where: { role: { in: ["OWNER", "SHOP_ADMIN"] } },
            take: 1,
            orderBy: { id: "asc" },
            select: { username: true, plainPassword: true },
          },
          licenses: {
            take: 1,
            orderBy: { createdAt: "desc" },
            select: { id: true, expiryDate: true, status: true },
          },
        },
      });
    } catch (queryError) {
      const message = queryError instanceof Error ? queryError.message : String(queryError);
      const missingPlainPasswordColumn =
        /plain_password|plainPassword|column.*does not exist|Unknown column|Unknown field/i.test(
          message
        );
      if (!missingPlainPasswordColumn) throw queryError;

      // Backward-compatible fallback for DBs that have not run the plain_password migration yet.
      shops = await prisma.shop.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { users: true } },
          owner: { select: { username: true } },
          users: {
            where: { role: { in: ["OWNER", "SHOP_ADMIN"] } },
            take: 1,
            orderBy: { id: "asc" },
            select: { username: true },
          },
          licenses: {
            take: 1,
            orderBy: { createdAt: "desc" },
            select: { id: true, expiryDate: true, status: true },
          },
        },
      });
    }

    return NextResponse.json(shops);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Shops GET]", error);
    const errMessage = error instanceof Error ? error.message : String(error);
    const isDbColumnError = /column.*does not exist|Unknown column/i.test(errMessage);
    return NextResponse.json(
      {
        error: isDbColumnError
          ? "Database schema is out of date. Run: npx prisma migrate deploy"
          : "Failed to fetch shops",
        detail: process.env.NODE_ENV === "development" ? errMessage : undefined,
      },
      { status: 500 }
    );
  }
}

// POST /api/admin/shops - create shop + owner user + license (admin only)
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json();
    const { name, ownerName, email, password, licenseDuration, generatePassword: genFlag } = body;
    const generatePassword = genFlag === true;

    if (!name?.trim() || !ownerName?.trim()) {
      return NextResponse.json(
        { error: "Shop name and owner name are required" },
        { status: 400 }
      );
    }

    const passwordFinal = generatePassword
      ? generateRandomPassword(14)
      : String(password ?? "").trim();

    if (!generatePassword && !passwordFinal) {
      return NextResponse.json(
        { error: "Set a password (min 8 characters) or enable generate password" },
        { status: 400 }
      );
    }
    if (!generatePassword && passwordFinal.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const shopName = String(name).trim();
    const existingShops = await prisma.shop.findMany({
      where: { isActive: true },
      select: { name: true },
    });
    if (existingShops.some((s) => s.name.trim().toLowerCase() === shopName.toLowerCase())) {
      return NextResponse.json({ error: "A shop with this name already exists" }, { status: 400 });
    }

    const duration = licenseDuration && VALID_DURATIONS.includes(licenseDuration) ? licenseDuration : "YEAR_1";

    const emailVal = email != null && String(email).trim() !== "" ? String(email).trim().toLowerCase() : null;
    if (emailVal?.includes("@")) {
      const existingEmail = await prisma.user.findFirst({
        where: { email: emailVal },
      });
      if (existingEmail) {
        return NextResponse.json(
          { error: "A user with this email already exists" },
          { status: 400 }
        );
      }
    }

    const expiryDate = calculateExpiry(duration);
    const subscriptionEnd = expiryDate;

    const result = await prisma.$transaction(async (tx: TransactionClient) => {
      const shop = await tx.shop.create({
        data: {
          name: shopName,
          ownerName: String(ownerName).trim(),
          isActive: false,
          subscriptionStartDate: new Date(),
          subscriptionEndDate: subscriptionEnd,
          subscriptionStatus: "ACTIVE",
        },
      });

      const hashedPassword = await bcrypt.hash(passwordFinal, 10);
      const usernameAuto = await generateNextOwnerUsername(tx, String(ownerName));
      const owner = await tx.user.create({
        data: {
          username: usernameAuto,
          email: emailVal ?? usernameAuto,
          name: String(ownerName).trim(),
          password: hashedPassword,
          plainPassword: passwordFinal,
          role: "OWNER",
          shopId: shop.id,
        },
      });

      await tx.shop.update({
        where: { id: shop.id },
        data: { ownerId: owner.id },
      });

      const licenseKey = await generateUniqueLicenseKey(tx);

      await tx.license.create({
        data: {
          licenseKey,
          shopId: shop.id,
          status: "PENDING",
          activated: false,
          expiryDate,
          deviceId: null,
          activationDate: null,
        },
      });

      for (const acc of DEFAULT_COA) {
        await tx.chartOfAccount.create({
          data: { shopId: shop.id, ...acc },
        });
      }

      return {
        ...shop,
        ownerId: owner.id,
        licenseKey,
        username: owner.username,
        plainPassword: passwordFinal,
        shopCode: `SHOP${String(shop.id).padStart(3, "0")}`,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const prismaError = error as { code?: string; meta?: { constraint?: string; field_name?: string; target?: string[] }; message?: string };
    if (prismaError.code === "P2011") {
      console.error("[Admin Shops POST] P2011 null constraint – meta:", JSON.stringify(prismaError.meta));
      return NextResponse.json(
        { error: "Failed to generate license for this shop. Please try again." },
        { status: 400 }
      );
    }
    const errMessage = error instanceof Error ? error.message : String(error);
    console.error("[Admin Shops POST]", error);
    if (prismaError.code === "P2002") {
      const target = prismaError.meta?.target as string[] | undefined;
      const field = target?.[0] ?? "record";
      return NextResponse.json(
        { error: `A shop or user with this ${field} already exists.` },
        { status: 400 }
      );
    }
    if (prismaError.code === "P2003") {
      return NextResponse.json(
        { error: "Invalid reference (e.g. shop or user). Please check your input." },
        { status: 400 }
      );
    }
    const isDbColumnError = /column.*does not exist|Unknown column/i.test(errMessage);
    return NextResponse.json(
      {
        error: isDbColumnError
          ? "Database schema is out of date. Run: npx prisma migrate deploy"
          : "Failed to generate license for this shop. Please try again.",
        detail: process.env.NODE_ENV === "development" ? errMessage : undefined,
      },
      { status: 500 }
    );
  }
}
