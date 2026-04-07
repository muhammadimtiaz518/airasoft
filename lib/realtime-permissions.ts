import type { StaffFeaturePermissions } from "@/lib/staff-feature-permissions-shared";

type PermissionsUpdatedEvent = {
  event: "permissions-updated";
  staffId: number;
  permissions: StaffFeaturePermissions;
  permissionsVersion: number;
};

declare global {
  // eslint-disable-next-line no-var
  var __airasoft_permissions_subscribers__:
    | Map<number, Set<(ev: PermissionsUpdatedEvent) => void>>
    | undefined;
}

function getSubscribers() {
  if (!globalThis.__airasoft_permissions_subscribers__) {
    globalThis.__airasoft_permissions_subscribers__ = new Map();
  }
  return globalThis.__airasoft_permissions_subscribers__;
}

export function subscribeStaffPermissions(
  staffId: number,
  cb: (ev: PermissionsUpdatedEvent) => void
) {
  const subs = getSubscribers();
  const set = subs.get(staffId) ?? new Set();
  set.add(cb);
  subs.set(staffId, set);
  return () => {
    const current = getSubscribers().get(staffId);
    if (!current) return;
    current.delete(cb);
    if (current.size === 0) getSubscribers().delete(staffId);
  };
}

export function emitPermissionsUpdated(
  staffId: number,
  permissions: StaffFeaturePermissions,
  permissionsVersion = 1
) {
  const subs = getSubscribers();
  const set = subs.get(staffId);
  if (!set || set.size === 0) return;
  const ev: PermissionsUpdatedEvent = {
    event: "permissions-updated",
    staffId,
    permissions,
    permissionsVersion,
  };
  for (const cb of set) cb(ev);
}

