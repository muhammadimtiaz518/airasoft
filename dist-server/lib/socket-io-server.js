"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APPROVAL_RESULT_EVENT = exports.STAFF_PERMISSION_UPDATE_EVENT = void 0;
exports.shopRoom = shopRoom;
exports.staffRoom = staffRoom;
exports.attachSocketIO = attachSocketIO;
exports.getSocketIO = getSocketIO;
exports.emitShopDashboardUpdate = emitShopDashboardUpdate;
exports.emitStaffPermissionUpdate = emitStaffPermissionUpdate;
exports.emitStaffPermissionRefetch = emitStaffPermissionRefetch;
exports.emitApprovalResult = emitApprovalResult;
exports.emitApprovalQueueUpdate = emitApprovalQueueUpdate;
const socket_io_1 = require("socket.io");
let io = null;
function shopRoom(shopId) {
    return `shop:${shopId}`;
}
function staffRoom(userId) {
    return `staff:${userId}`;
}
/** Socket event name (contract with staff mobile client). */
exports.STAFF_PERMISSION_UPDATE_EVENT = "STAFF_PERMISSION_UPDATE";
/** Staff client listens: admin decision on discount/price approval. */
exports.APPROVAL_RESULT_EVENT = "APPROVAL_RESULT";
/**
 * Attach Socket.IO to the Node HTTP server (custom server.ts only).
 * In serverless / default `next start` without custom server, this is never called and emits are no-ops.
 */
function attachSocketIO(httpServer) {
    if (io)
        return io;
    const corsOrigin = process.env.SOCKET_IO_CORS_ORIGIN === "false"
        ? false
        : process.env.SOCKET_IO_CORS_ORIGIN || "*";
    io = new socket_io_1.Server(httpServer, {
        path: "/socket.io",
        cors: {
            origin: corsOrigin,
            methods: ["GET", "POST"],
        },
        allowEIO3: true,
    });
    io.on("connection", (socket) => {
        socket.on("join-shop", (shopId) => {
            const id = typeof shopId === "number" && Number.isFinite(shopId)
                ? shopId
                : parseInt(String(shopId ?? ""), 10);
            if (!Number.isFinite(id) || id <= 0)
                return;
            void socket.join(shopRoom(id));
        });
        socket.on("join-staff", (userId) => {
            const id = typeof userId === "number" && Number.isFinite(userId)
                ? userId
                : parseInt(String(userId ?? ""), 10);
            if (!Number.isFinite(id) || id <= 0)
                return;
            void socket.join(staffRoom(id));
        });
    });
    return io;
}
function getSocketIO() {
    return io;
}
function emitShopDashboardUpdate(shopId, payload) {
    const sio = getSocketIO();
    if (!sio)
        return;
    sio.to(shopRoom(shopId)).emit("update-dashboard", payload);
}
/** Push effective POS permissions to one staff device (custom server only). */
function emitStaffPermissionUpdate(staffUserId, permissions) {
    const sio = getSocketIO();
    if (!sio)
        return;
    sio.to(staffRoom(staffUserId)).emit(exports.STAFF_PERMISSION_UPDATE_EVENT, permissions);
}
/**
 * Shop-wide POS permission inputs changed (settings). Clients refetch /api/staff/me/permissions.
 */
function emitStaffPermissionRefetch(shopId) {
    const sio = getSocketIO();
    if (!sio)
        return;
    sio.to(shopRoom(shopId)).emit(exports.STAFF_PERMISSION_UPDATE_EVENT, { refetch: true, shopId });
}
function emitApprovalResult(staffUserId, payload) {
    const sio = getSocketIO();
    if (!sio)
        return;
    sio.to(staffRoom(staffUserId)).emit(exports.APPROVAL_RESULT_EVENT, payload);
}
/** Notify shop admins/managers to refresh pending approval queue. */
function emitApprovalQueueUpdate(shopId, data) {
    const sio = getSocketIO();
    if (!sio)
        return;
    sio.to(shopRoom(shopId)).emit("update-dashboard", { type: "APPROVAL", data: data ?? {} });
}
