import type { Server as HTTPServer } from "http";
import { Server as IOServer, type Server } from "socket.io";
import type { StaffMePermissionsResponse } from "@/lib/staff-me-permissions-response";

let io: Server | null = null;

export function shopRoom(shopId: number) {
  return `shop:${shopId}`;
}

export function staffRoom(userId: number) {
  return `staff:${userId}`;
}

/** Socket event name (contract with staff mobile client). */
export const STAFF_PERMISSION_UPDATE_EVENT = "STAFF_PERMISSION_UPDATE";

/** Staff client listens: admin decision on discount/price approval. */
export const APPROVAL_RESULT_EVENT = "APPROVAL_RESULT";

/**
 * Attach Socket.IO to the Node HTTP server (custom server.ts only).
 * In serverless / default `next start` without custom server, this is never called and emits are no-ops.
 */
export function attachSocketIO(httpServer: HTTPServer): Server {
  if (io) return io;

  const corsOrigin =
    process.env.SOCKET_IO_CORS_ORIGIN === "false"
      ? false
      : process.env.SOCKET_IO_CORS_ORIGIN || "*";

  io = new IOServer(httpServer, {
    path: "/socket.io",
    cors: {
      origin: corsOrigin,
      methods: ["GET", "POST"],
    },
    allowEIO3: true,
  });

  io.on("connection", (socket) => {
    socket.on("join-shop", (shopId: unknown) => {
      const id =
        typeof shopId === "number" && Number.isFinite(shopId)
          ? shopId
          : parseInt(String(shopId ?? ""), 10);
      if (!Number.isFinite(id) || id <= 0) return;
      void socket.join(shopRoom(id));
    });

    socket.on("join-staff", (userId: unknown) => {
      const id =
        typeof userId === "number" && Number.isFinite(userId)
          ? userId
          : parseInt(String(userId ?? ""), 10);
      if (!Number.isFinite(id) || id <= 0) return;
      void socket.join(staffRoom(id));
    });
  });

  return io;
}

export function getSocketIO(): Server | null {
  return io;
}

export type ShopDashboardUpdateType = "TASK" | "AUDIT" | "PERMISSION" | "NOTIFICATION" | "APPROVAL";

export function emitShopDashboardUpdate(
  shopId: number,
  payload: { type: ShopDashboardUpdateType; data?: unknown }
) {
  const sio = getSocketIO();
  if (!sio) return;
  sio.to(shopRoom(shopId)).emit("update-dashboard", payload);
}

/** Push effective POS permissions to one staff device (custom server only). */
export function emitStaffPermissionUpdate(
  staffUserId: number,
  permissions: StaffMePermissionsResponse
) {
  const sio = getSocketIO();
  if (!sio) return;
  sio.to(staffRoom(staffUserId)).emit(STAFF_PERMISSION_UPDATE_EVENT, permissions);
}

/**
 * Shop-wide POS permission inputs changed (settings). Clients refetch /api/staff/me/permissions.
 */
export function emitStaffPermissionRefetch(shopId: number) {
  const sio = getSocketIO();
  if (!sio) return;
  sio.to(shopRoom(shopId)).emit(STAFF_PERMISSION_UPDATE_EVENT, { refetch: true, shopId });
}

export function emitApprovalResult(
  staffUserId: number,
  payload: { requestId: number; status: string; type: string }
) {
  const sio = getSocketIO();
  if (!sio) return;
  sio.to(staffRoom(staffUserId)).emit(APPROVAL_RESULT_EVENT, payload);
}

/** Notify shop admins/managers to refresh pending approval queue. */
export function emitApprovalQueueUpdate(shopId: number, data?: { requestId?: number }) {
  const sio = getSocketIO();
  if (!sio) return;
  sio.to(shopRoom(shopId)).emit("update-dashboard", { type: "APPROVAL", data: data ?? {} });
}
