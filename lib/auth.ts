import { SignJWT, jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "airasoft-default-secret-change-in-production"
);
const TOKEN_NAME = "airasoft-token";
const COOKIE_MAX_AGE = 60 * 60 * 24; // 24 hours (production security)

export type TokenPayload = {
  userId: number;
  shopId: number;
  username: string;
  role: string;
  exp: number;
  /** True when user or shop is the demo showcase (destructive API routes should check this + shop.isDemo). */
  isDemo?: boolean;
};

/** Session "demo mode": demo user account and/or demo tenant shop. */
export function computeSessionIsDemo(
  user: { isDemo?: boolean | null },
  shop?: { isDemo?: boolean | null } | null
): boolean {
  return user.isDemo === true || shop?.isDemo === true;
}

export async function createToken(payload: Omit<TokenPayload, "exp">): Promise<string> {
  const body: Record<string, unknown> = {
    userId: payload.userId,
    shopId: payload.shopId,
    username: payload.username,
    role: payload.role,
  };
  if (payload.isDemo === true) {
    body.isDemo = true;
  }
  const token = await new SignJWT(body)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("24h")
    .setIssuedAt()
    .sign(JWT_SECRET);
  return token;
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return {
      userId: payload.userId as number,
      shopId: payload.shopId as number,
      username: (payload.username as string) ?? "",
      role: (payload.role as string) ?? "USER",
      exp: payload.exp as number,
      isDemo: payload.isDemo === true,
    };
  } catch {
    return null;
  }
}

type RequestWithCookies = Request & { cookies?: { get: (name: string) => { value?: string } | undefined } };

export async function getTokenFromRequest(request: Request): Promise<string | null> {
  const req = request as RequestWithCookies;
  if (typeof req.cookies?.get === "function") {
    const token = req.cookies.get(TOKEN_NAME)?.value;
    if (token) return token;
  }
  return null;
}

const CURRENT_SHOP_COOKIE = "current-shop-id";

export async function getShopIdFromRequest(request: Request): Promise<number | null> {
  const token = await getTokenFromRequest(request);
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;

  const shopIdHeader = request.headers.get("x-shop-id");
  const req = request as Request & { cookies?: { get: (n: string) => { value?: string } } };
  const cookieVal = typeof req.cookies?.get === "function" ? req.cookies.get(CURRENT_SHOP_COOKIE)?.value : null;
  const override = shopIdHeader || cookieVal;
  const overrideId = override ? parseInt(override, 10) : NaN;

  if (["OWNER", "SHOP_ADMIN"].includes(payload.role) && !isNaN(overrideId) && overrideId > 0) {
    return overrideId;
  }

  return payload.shopId;
}

export { CURRENT_SHOP_COOKIE };

export async function getPayloadFromRequest(request: Request): Promise<TokenPayload | null> {
  const token = await getTokenFromRequest(request);
  if (!token) return null;
  return verifyToken(token);
}

export { TOKEN_NAME, COOKIE_MAX_AGE };
