import { NextRequest } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { subscribeStaffPermissions } from "@/lib/realtime-permissions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/staff-permissions/stream
 * Server push channel for live permission changes.
 * Uses SSE (event-stream) to provide real-time updates without polling.
 */
export async function GET(request: NextRequest) {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const staffId = payload.userId;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(
          `event: permissions-updated\ndata: ${JSON.stringify(data)}\n\n`
        );
      };

      // Subscribe to in-memory broadcast (per server instance).
      const unsubscribe = subscribeStaffPermissions(staffId, (ev) => {
        // Keep payload small and explicit for client.
        send({
          staffId: ev.staffId,
          permissions: ev.permissions,
          permissionsVersion: ev.permissionsVersion,
        });
      });

      // Keep connection alive: periodic comment frames.
      const keepAlive = setInterval(() => {
        controller.enqueue(`: ping\n\n`);
      }, 20_000);

      request.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        unsubscribe();
        controller.close();
      });
    },
    cancel() {
      // Best-effort cleanup; unsubscribe handled via abort.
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

