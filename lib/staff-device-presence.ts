import { prisma } from "@/lib/prisma";
import { getClientIpFromHeaders } from "@/lib/lan-access";
import { shouldTrackStaffDevicePresence } from "@/lib/staff-device-tracking-role";
import { upsertStaffConnection } from "@/lib/staff-connections";

/** Consider a device "live" if pinged within this window. */
export const STAFF_DEVICE_ACTIVE_MS = 30_000;
/** Rows older than this are deleted on ping and on admin list fetch. */
export const STAFF_DEVICE_STALE_DELETE_MS = 120_000;

const MAX_DEVICE_ID_LEN = 200;
const MAX_LABEL_LEN = 240;

type PresenceDelegate = {
  upsert: (args: {
    where: { userId_deviceId: { userId: number; deviceId: string } };
    create: {
      userId: number;
      shopId: number;
      deviceId: string;
      ip: string;
      deviceLabel: string | null;
    };
    update: { shopId: number; ip: string; deviceLabel?: string };
  }) => Promise<unknown>;
  findMany: (args: {
    where: { shopId: number; lastActiveAt: { gte: Date } };
    include: {
      user: { select: { id: true; name: true; username: true; role: true } };
    };
    orderBy: { lastActiveAt: "desc" };
  }) => Promise<
    {
      userId: number;
      shopId: number;
      deviceId: string;
      ip: string | null;
      deviceLabel: string | null;
      lastActiveAt: Date;
      user: { id: number; name: string | null; username: string; role: string };
    }[]
  >;
  deleteMany: (args: { where: { lastActiveAt: { lt: Date } } }) => Promise<{ count: number }>;
};

/**
 * Prisma client must be regenerated after adding StaffDevicePresence (`npx prisma generate`).
 * Desktop SQLite uses a second schema (`schema-sqlite.prisma`); run `npm run db:generate` so
 * `app/generated/prisma-sqlite` includes this model. If the delegate is missing, we no-op DB ops
 * so APIs do not 500.
 */
function staffDevicePresenceDelegate(): PresenceDelegate | null {
  const delegate = (prisma as unknown as { staffDevicePresence?: PresenceDelegate }).staffDevicePresence;
  return delegate ?? null;
}

export function isStaffDevicePresenceClientReady(): boolean {
  return staffDevicePresenceDelegate() !== null;
}

export function normalizeClientDeviceId(raw: unknown): string | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s.length < 4 || s.length > MAX_DEVICE_ID_LEN) return null;
  return s;
}

export async function pruneStaleStaffDevicePresence(): Promise<number> {
  const db = staffDevicePresenceDelegate();
  if (!db) return 0;
  const cutoff = new Date(Date.now() - STAFF_DEVICE_STALE_DELETE_MS);
  const res = await db.deleteMany({
    where: { lastActiveAt: { lt: cutoff } },
  });
  return res.count;
}

export async function upsertStaffDevicePresenceFromRequest(
  request: Request,
  shopId: number,
  userId: number,
  role: string,
  deviceId: string,
  deviceLabel?: string | null
): Promise<void> {
  if (!shouldTrackStaffDevicePresence(role)) return;

  const ip = getClientIpFromHeaders(request.headers);
  const label =
    deviceLabel != null && String(deviceLabel).trim()
      ? String(deviceLabel).trim().slice(0, MAX_LABEL_LEN)
      : null;

  const db = staffDevicePresenceDelegate();
  if (db) {
    await db.upsert({
      where: {
        userId_deviceId: { userId, deviceId },
      },
      create: {
        userId,
        shopId,
        deviceId,
        ip: ip.length > 64 ? ip.slice(0, 64) : ip,
        deviceLabel: label,
      },
      update: {
        shopId,
        ip: ip.length > 64 ? ip.slice(0, 64) : ip,
        ...(label ? { deviceLabel: label } : {}),
      },
    });
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, shopId },
    select: { id: true, username: true, name: true, role: true },
  });
  if (user) {
    upsertStaffConnection({
      shopId,
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    });
  }
}

/** Call after successful login when deviceId is present (same rules as ping). */
export async function recordStaffDevicePresenceOnLogin(
  request: Request,
  shopId: number,
  userId: number,
  role: string,
  deviceId: unknown,
  deviceLabel?: unknown
): Promise<void> {
  const id = normalizeClientDeviceId(deviceId);
  if (!id) return;
  const label = deviceLabel != null ? String(deviceLabel) : null;
  await upsertStaffDevicePresenceFromRequest(request, shopId, userId, role, id, label);
}

export async function listActiveStaffDevicesForShop(shopId: number) {
  const db = staffDevicePresenceDelegate();
  if (!db) return [];
  const since = new Date(Date.now() - STAFF_DEVICE_ACTIVE_MS);
  return db.findMany({
    where: { shopId, lastActiveAt: { gte: since } },
    include: {
      user: { select: { id: true, name: true, username: true, role: true } },
    },
    orderBy: { lastActiveAt: "desc" },
  });
}
