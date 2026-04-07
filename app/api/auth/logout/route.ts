import { NextRequest, NextResponse } from "next/server";
import { TOKEN_NAME, getTokenFromRequest, verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const token = await getTokenFromRequest(request);
    if (token) {
      const payload = await verifyToken(token);
      if (payload) {
        const openSession = await prisma.staffAttendance.findFirst({
          where: { userId: payload.userId, logoutTime: null },
          orderBy: { loginTime: "desc" },
        });
        if (openSession) {
          await prisma.staffAttendance.update({
            where: { id: openSession.id },
            data: { logoutTime: new Date() },
          });
        }
      }
    }
  } catch {
    // Ignore
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(TOKEN_NAME, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
  });
  return response;
}
