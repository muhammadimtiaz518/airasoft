import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { computeSessionIsDemo, createToken, TOKEN_NAME, COOKIE_MAX_AGE } from "@/lib/auth";
import { isSubscriptionExpired, SUBSCRIPTION_EXPIRED_MESSAGE } from "@/lib/subscription";
import { resetDemoData } from "@/lib/reset-demo-data";
import { ensureSuperAdminUser } from "@/lib/ensure-super-admin";
import { getClientIpFromHeaders } from "@/lib/lan-access";
import { recordStaffDevicePresenceOnLogin } from "@/lib/staff-device-presence";

export const dynamic = "force-dynamic";

function parseShopIdReference(value: string): number {
  const s = value.trim().toUpperCase();
  if (s.startsWith("SHOP")) return Number(s.replace(/^SHOP0*/, ""));
  return Number(s);
}

function isLikelyShopRef(value: string): boolean {
  const v = value.trim().toUpperCase();
  // "demo" is the showcase owner username, not a shop id (DEMO001 is the shop ref).
  if (v === "DEMO") return false;
  return v.startsWith("SHOP") || v.startsWith("DEMO") || /^[0-9]+$/.test(v);
}

/** e.g. SHOP1:ahmad01, SHOP1/ahmad01, SHOP1 ahmad01, 12 username */
function splitCompositeLoginIdentifier(raw: string): { shopRef: string; usernamePart: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const sep = trimmed.search(/[:/@|\\]/);
  if (sep > 0) {
    const left = trimmed.slice(0, sep).trim();
    const right = trimmed.slice(sep + 1).trim();
    if (left && right && isLikelyShopRef(left)) return { shopRef: left, usernamePart: right };
  }
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2 && isLikelyShopRef(parts[0])) {
    return { shopRef: parts[0], usernamePart: parts.slice(1).join(" ") };
  }
  return null;
}

const STAFF_LOGIN_ROLE_FILTER = { notIn: ["OWNER", "SHOP_ADMIN", "SUPER_ADMIN"] as string[] };

/**
 * POST /api/shop/login
 * Body: { shopId, password }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const identifierRaw = String(body?.identifier ?? "").trim();
    const usernameRaw = String(body?.username ?? "").trim();
    const shopIdRaw = String(body?.shopId ?? "").trim();
    const password = String(body?.password ?? "");
    const loginDeviceId = body?.deviceId ?? body?.staffDeviceId;
    const loginDeviceLabel = body?.deviceLabel ?? body?.deviceName;
    const loginIdentifier = identifierRaw || usernameRaw || shopIdRaw;

    if (!loginIdentifier || !password) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 400 });
    }

    await ensureSuperAdminUser();

    const trimmedIdentifier = identifierRaw.trim();
    const isDemoUsernameOnlyLogin =
      trimmedIdentifier.length > 0 &&
      trimmedIdentifier.toLowerCase() === "demo" &&
      !shopIdRaw.trim() &&
      !usernameRaw.trim() &&
      splitCompositeLoginIdentifier(identifierRaw) === null &&
      !isLikelyShopRef(trimmedIdentifier);

    if (isDemoUsernameOnlyLogin) {
      // Must target the showcase account by username — do not use findFirst on any demo-shop owner
      // (DB order could return another OWNER first and incorrectly 401).
      const demoOwner = await prisma.user.findFirst({
        where: {
          OR: [{ username: "demo" }, { username: "Demo" }, { username: "DEMO" }],
          role: { in: ["OWNER", "SHOP_ADMIN"] },
          shop: { isDemo: true },
        },
        include: {
          shop: {
            select: {
              id: true,
              name: true,
              isActive: true,
              isDemo: true,
              subscriptionEndDate: true,
              subscriptionStatus: true,
            },
          },
        },
      });

      if (demoOwner?.shop) {
        const validDemoPw = await bcrypt.compare(password, demoOwner.password);
        if (!validDemoPw) {
          return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }

        const demoShopStatus = demoOwner.shop.isActive ? "ACTIVE" : "PENDING";
        if (demoShopStatus === "ACTIVE" && demoOwner.role !== "SUPER_ADMIN") {
          const expired = isSubscriptionExpired(demoOwner.shop);
          if (expired) {
            return NextResponse.json({ error: SUBSCRIPTION_EXPIRED_MESSAGE }, { status: 403 });
          }
        }

        if (demoOwner.shop.isDemo) {
          try {
            await resetDemoData(demoOwner.shopId);
          } catch (e) {
            console.error("[POST /api/shop/login] resetDemoData (demo user)", e);
            return NextResponse.json({ error: "Demo reset failed. Try again." }, { status: 500 });
          }
        }

        const demoToken = await createToken({
          userId: demoOwner.id,
          shopId: demoOwner.shopId,
          username: demoOwner.username,
          role: demoOwner.role,
          isDemo: computeSessionIsDemo(demoOwner, demoOwner.shop),
        });

        const demoResponse = NextResponse.json({
          success: true,
          role: demoOwner.role,
          shopStatus: demoShopStatus,
          requiresActivation: demoShopStatus === "PENDING",
          token: demoToken,
        });

        demoResponse.cookies.set(TOKEN_NAME, demoToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: COOKIE_MAX_AGE,
          path: "/",
        });

        await recordStaffDevicePresenceOnLogin(
          request,
          demoOwner.shopId,
          demoOwner.id,
          demoOwner.role,
          loginDeviceId,
          loginDeviceLabel ?? getClientIpFromHeaders(request.headers)
        ).catch(() => {});

        return demoResponse;
      }

      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const adminUser = await prisma.user.findFirst({
      where: {
        role: "SUPER_ADMIN",
        OR: [{ username: identifierRaw }, { username: identifierRaw.toLowerCase() }],
      },
      include: { shop: true },
    });

    if (adminUser) {
      const validAdmin = await bcrypt.compare(password, adminUser.password);
      if (!validAdmin) {
        return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
      }

      const adminToken = await createToken({
        userId: adminUser.id,
        shopId: adminUser.shopId,
        username: adminUser.username,
        role: adminUser.role,
        isDemo: computeSessionIsDemo(adminUser, adminUser.shop),
      });

      const adminResponse = NextResponse.json({
        success: true,
        role: adminUser.role,
        shopStatus: adminUser.shop?.isActive ? "ACTIVE" : "PENDING",
        token: adminToken,
      });

      adminResponse.cookies.set(TOKEN_NAME, adminToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE,
        path: "/",
      });
      return adminResponse;
    }

    const composite = splitCompositeLoginIdentifier(identifierRaw);
    const candidateShopRef =
      shopIdRaw ||
      composite?.shopRef ||
      (isLikelyShopRef(identifierRaw) && !composite ? identifierRaw : "");
    const candidateUsername =
      usernameRaw ||
      composite?.usernamePart ||
      (!isLikelyShopRef(identifierRaw) ? identifierRaw : "");
    const shopIdNormalized = candidateShopRef.trim().toUpperCase();

    let shopIdNum = await (async () => {
      const s = shopIdNormalized;
      if (!s) return NaN;
      if (s === "DEMO001") {
        const row = await prisma.shop.findFirst({
          where: { OR: [{ name: "DEMO001" }, { name: "Demo Shop" }] },
          select: { id: true },
        });
        return row?.id ?? NaN;
      }
      return parseShopIdReference(s);
    })();

    if ((!Number.isFinite(shopIdNum) || shopIdNum <= 0) && candidateUsername) {
      const matches = await prisma.user.findMany({
        where: {
          role: STAFF_LOGIN_ROLE_FILTER,
          OR: [{ username: candidateUsername }, { username: candidateUsername.toLowerCase() }],
        },
        select: { shopId: true },
        distinct: ["shopId"],
      });
      if (matches.length === 1) {
        shopIdNum = matches[0].shopId;
      }
    }

    if (!Number.isFinite(shopIdNum) || shopIdNum <= 0) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const shopForOwnerPick = await prisma.shop.findUnique({
      where: { id: shopIdNum },
      select: { isDemo: true },
    });

    if (candidateUsername) {
      const staffUser = await prisma.user.findFirst({
        where: {
          shopId: shopIdNum,
          role: STAFF_LOGIN_ROLE_FILTER,
          OR: [{ username: candidateUsername }, { username: candidateUsername.toLowerCase() }],
        },
        include: {
          shop: {
            select: {
              id: true,
              name: true,
              isActive: true,
              isDemo: true,
              subscriptionEndDate: true,
              subscriptionStatus: true,
            },
          },
        },
      });

      if (staffUser) {
        const validStaff = await bcrypt.compare(password, staffUser.password);
        if (!validStaff) {
          return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }
        const staffShopStatus = staffUser.shop?.isActive ? "ACTIVE" : "PENDING";
        if (staffShopStatus === "ACTIVE" && staffUser.role !== "SUPER_ADMIN") {
          const expired = isSubscriptionExpired(staffUser.shop ?? {});
          if (expired) {
            return NextResponse.json({ error: SUBSCRIPTION_EXPIRED_MESSAGE }, { status: 403 });
          }
        }
        const staffToken = await createToken({
          userId: staffUser.id,
          shopId: staffUser.shopId,
          username: staffUser.username,
          role: staffUser.role,
          isDemo: computeSessionIsDemo(staffUser, staffUser.shop),
        });
        const staffResponse = NextResponse.json({
          success: true,
          role: "STAFF",
          userRole: staffUser.role,
          userId: staffUser.id,
          shopId: staffUser.shopId,
          shopStatus: staffShopStatus,
          requiresActivation: staffShopStatus === "PENDING",
          token: staffToken,
        });
        staffResponse.cookies.set(TOKEN_NAME, staffToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: COOKIE_MAX_AGE,
          path: "/",
        });
        await recordStaffDevicePresenceOnLogin(
          request,
          staffUser.shopId,
          staffUser.id,
          staffUser.role,
          loginDeviceId,
          loginDeviceLabel ?? getClientIpFromHeaders(request.headers)
        ).catch(() => {});
        return staffResponse;
      }
    }

    const ownerInclude = {
      shop: {
        select: {
          id: true,
          name: true,
          isActive: true,
          isDemo: true,
          subscriptionEndDate: true,
          subscriptionStatus: true,
        },
      },
    };

    let user =
      shopForOwnerPick?.isDemo === true
        ? await prisma.user.findFirst({
            where: {
              shopId: shopIdNum,
              role: { in: ["OWNER", "SHOP_ADMIN"] },
              OR: [
                { isDemo: true },
                { username: "demo" },
                { username: "Demo" },
                { username: "DEMO" },
              ],
            },
            include: ownerInclude,
          })
        : null;

    if (!user) {
      user = await prisma.user.findFirst({
        where: {
          shopId: shopIdNum,
          role: { in: ["OWNER", "SHOP_ADMIN"] },
        },
        include: ownerInclude,
      });
    }

    if (!user) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const shopStatus = user.shop?.isActive ? "ACTIVE" : "PENDING";

    if (shopStatus === "ACTIVE" && user.role !== "SUPER_ADMIN") {
      const expired = isSubscriptionExpired(user.shop ?? {});
      if (expired) {
        return NextResponse.json({ error: SUBSCRIPTION_EXPIRED_MESSAGE }, { status: 403 });
      }
    }

    if (user.shop?.isDemo === true) {
      try {
        await resetDemoData(user.shopId);
      } catch (e) {
        console.error("[POST /api/shop/login] resetDemoData", e);
        return NextResponse.json({ error: "Demo reset failed. Try again." }, { status: 500 });
      }
    }

    const token = await createToken({
      userId: user.id,
      shopId: user.shopId,
      username: user.username,
      role: user.role,
      isDemo: computeSessionIsDemo(user, user.shop),
    });

    const response = NextResponse.json({
      success: true,
      role: user.role,
      shopStatus,
      requiresActivation: shopStatus === "PENDING",
      token,
    });

    response.cookies.set(TOKEN_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[POST /api/shop/login]", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}

