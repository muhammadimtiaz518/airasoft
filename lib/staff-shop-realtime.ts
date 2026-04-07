import type { StaffPosPermissions } from "@/lib/staff-pos-permissions-shared";

/** Socket.IO event name (must match server `STAFF_PERMISSION_UPDATE_EVENT`). */
export const SOCKET_IO_STAFF_PERMISSION_UPDATE = "STAFF_PERMISSION_UPDATE";

/** Must match `APPROVAL_RESULT_EVENT` in socket-io-server. */
export const SOCKET_IO_APPROVAL_RESULT = "APPROVAL_RESULT";

/** Dispatched when staff socket receives APPROVAL_RESULT. */
export const APPROVAL_RESULT_WINDOW_EVENT = "airasoft:approval-result";

export const ADMIN_SHOP_REALTIME_EVENT = "airasoft:admin-shop-realtime";

/** Window event dispatched when Socket.IO receives `update-dashboard` for the shop */
export const STAFF_SHOP_REALTIME_EVENT = "airasoft:shop-realtime";

/** Dispatched when Socket.IO receives `STAFF_PERMISSION_UPDATE` (payload or refetch). */
export const STAFF_POS_PERMISSIONS_SOCKET_EVENT = "airasoft:staff-pos-permissions-socket";

export type StaffPosPermissionsSocketDetail =
  | { permissions: StaffPosPermissions }
  | { refetch: true };
