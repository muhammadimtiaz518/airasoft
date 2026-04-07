import { NextRequest } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { subscribeStaffConnections } from "@/lib/staff-connections";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/staff/connection/stream — real-time connection updates for admin dashboard. */
export async function GET(request: NextRequest) {
  const payload = await getPayloadFromRequest(request);
  if (!payload || !isOwnerOrManager(payload.role)) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }
  const shopId = await requireShopId(request);

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(`event: staff-connection\ndata: ${JSON.stringify(data)}\n\n`);
      };
      const unsubscribe = subscribeStaffConnections(shopId, (connections) => {
        send({ connections });
      });

      const keepAlive = setInterval(() => {
        controller.enqueue(`: ping\n\n`);
      }, 20_000);

      request.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        unsubscribe();
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
