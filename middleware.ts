import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const TOKEN_NAME = "airasoft-token";

export async function middleware(request: NextRequest) {
  // Rate limit all API requests (100/min per IP)
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const { ok, remaining } = checkRateLimit(request);
    if (!ok) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }
  }

  const token = request.cookies.get(TOKEN_NAME)?.value;

  if (request.nextUrl.pathname.startsWith("/api/")) {
    if (request.nextUrl.pathname.startsWith("/api/auth/") || request.nextUrl.pathname.startsWith("/api/cron/")) {
      return NextResponse.next();
    }
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-shop-id", String(payload.shopId));
    requestHeaders.set("x-user-id", String(payload.userId));
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  if (request.nextUrl.pathname === "/login") {
    if (token) {
      const payload = await verifyToken(token);
      if (payload) {
        if (payload.role === "SUPER_ADMIN") {
          return NextResponse.redirect(new URL("/admin/dashboard", request.url));
        }
        if (["OWNER", "SHOP_ADMIN"].includes(payload.role)) {
          return NextResponse.redirect(new URL("/dashboard", request.url));
        }
        return NextResponse.redirect(new URL("/pos", request.url));
      }
    }
    return NextResponse.next();
  }

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const payload = await verifyToken(token);
  if (!payload) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete(TOKEN_NAME);
    return response;
  }

  const pathname = request.nextUrl.pathname;
  const isSuperAdmin = payload.role === "SUPER_ADMIN";
  const isShopOwner = ["OWNER", "SHOP_ADMIN"].includes(payload.role);
  const isStaffOrManager = ["MANAGER", "CASHIER", "TECHNICIAN", "SALES"].includes(payload.role);

  if (pathname === "/") {
    if (isSuperAdmin) return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    if (isShopOwner) return NextResponse.redirect(new URL("/dashboard", request.url));
    return NextResponse.redirect(new URL("/pos", request.url));
  }
  if (pathname === "/dashboard" && isStaffOrManager) {
    return NextResponse.redirect(new URL("/pos", request.url));
  }
  if ((pathname === "/admin" || pathname === "/admin/") && !isSuperAdmin) {
    return NextResponse.redirect(new URL(isShopOwner ? "/dashboard" : "/pos", request.url));
  }

  const isAdminRoute = pathname.startsWith("/admin");
  if (isAdminRoute && payload.role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL(isShopOwner ? "/dashboard" : "/pos", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
