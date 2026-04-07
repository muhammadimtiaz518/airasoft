import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import {
  isStaff,
  isStaffAppAllowedPath,
  STAFF_APP_ALLOWED_PREFIXES,
  staffAppRedirectPath,
  staffModeBlockedApiPath,
} from "@/lib/staff-mode";
import {
  isOwnerStyleShopRole,
  isPlatformLoginPath,
  isPlatformSuperAdmin,
  isPlatformUiPath,
  normalizeRoutePath,
  shopZoneHomePath,
} from "@/lib/role-architecture";

/** Same name as `TOKEN_NAME` in `lib/auth.ts` */
const TOKEN_COOKIE = "airasoft-token";

const LOGIN_PATH = "/login";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "airasoft-default-secret-change-in-production"
);

function isPublicPath(pathname: string): boolean {
  const publicPrefixes = ["/login", "/register", "/activate", "/admin/login"] as const;
  return publicPrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

async function roleFromRequest(request: NextRequest): Promise<string | null> {
  const raw = request.cookies.get(TOKEN_COOKIE)?.value;
  if (!raw?.trim()) return null;
  try {
    const { payload } = await jwtVerify(raw, JWT_SECRET);
    return String((payload.role as string) ?? "") || null;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/api")) {
    if (pathname.startsWith("/api/auth/login") || pathname.startsWith("/api/auth/register")) {
      return NextResponse.next();
    }
    const role = await roleFromRequest(request);
    if (role && isStaff(role)) {
      if (staffModeBlockedApiPath(pathname)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      // Daily-closing and other non-/api/reports report endpoints
      if (pathname.startsWith("/api/daily-closing/reports")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (pathname === "/api/sales" && request.method === "GET") {
        return NextResponse.json(
          { error: "Use GET /api/sales/history" },
          { status: 403 }
        );
      }
      const saleDetail = pathname.match(/^\/api\/sales\/(\d+)$/);
      if (saleDetail && request.method === "GET") {
        return NextResponse.json(
          { error: `Use GET /api/sales/history/${saleDetail[1]}` },
          { status: 403 }
        );
      }
    }
    return NextResponse.next();
  }

  const raw = request.cookies.get(TOKEN_COOKIE)?.value;
  const hasToken = Boolean(raw?.trim());

  if (isPublicPath(pathname)) {
    if (hasToken) {
      const roleEarly = await roleFromRequest(request);
      const p0 = normalizeRoutePath(pathname);
      if (
        roleEarly &&
        isPlatformSuperAdmin(roleEarly) &&
        (p0 === "/login" || p0 === "/register" || p0.startsWith("/register/"))
      ) {
        const url = request.nextUrl.clone();
        url.pathname = "/admin/dashboard";
        url.search = "";
        return NextResponse.redirect(url);
      }
      if (roleEarly && !isPlatformSuperAdmin(roleEarly) && isPlatformLoginPath(p0)) {
        const url = request.nextUrl.clone();
        url.pathname = shopZoneHomePath(roleEarly);
        url.search = "";
        return NextResponse.redirect(url);
      }
    }
    return NextResponse.next();
  }

  if (!hasToken) {
    if (pathname === LOGIN_PATH) {
      return NextResponse.next();
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = LOGIN_PATH;
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  const role = await roleFromRequest(request);
  const p = normalizeRoutePath(pathname);

  if (role && isStaff(role)) {
    if (p === "/" || p === "") {
      const url = request.nextUrl.clone();
      url.pathname = "/staff/pos";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (!isStaffAppAllowedPath(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = staffAppRedirectPath(pathname);
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (role && isPlatformSuperAdmin(role)) {
    if (!isPlatformUiPath(p)) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (role && !isPlatformSuperAdmin(role)) {
    if (isPlatformUiPath(p) && !isPlatformLoginPath(p)) {
      const url = request.nextUrl.clone();
      url.pathname = shopZoneHomePath(role);
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (isPlatformLoginPath(p)) {
      const url = request.nextUrl.clone();
      url.pathname = shopZoneHomePath(role);
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  if (role && isOwnerStyleShopRole(role)) {
    const hitStaffMobileZone = STAFF_APP_ALLOWED_PREFIXES.some(
      (prefix) => p === prefix || p.startsWith(`${prefix}/`)
    );
    if (hitStaffMobileZone) {
      const url = request.nextUrl.clone();
      url.pathname = p.startsWith("/staff/pos") ? "/pos" : "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|robots.txt).*)",
  ],
};
