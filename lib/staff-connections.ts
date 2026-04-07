type StaffConnectionEntry = {
  shopId: number;
  userId: number;
  username: string;
  name: string | null;
  role: string;
  lastSeen: number;
};

type StaffConnectionView = StaffConnectionEntry & {
  status: "ONLINE" | "OFFLINE";
};

type Listener = (connections: StaffConnectionView[]) => void;

const ONLINE_TTL_MS = 30_000;
const HEARTBEAT_SWEEP_MS = 5_000;
const entries = new Map<string, StaffConnectionEntry>();
const listeners = new Map<number, Set<Listener>>();
const lastSnapshot = new Map<number, string>();
let monitorStarted = false;

function key(shopId: number, userId: number): string {
  return `${shopId}:${userId}`;
}

function toView(entry: StaffConnectionEntry, now: number): StaffConnectionView {
  return {
    ...entry,
    status: now - entry.lastSeen <= ONLINE_TTL_MS ? "ONLINE" : "OFFLINE",
  };
}

function getShopSnapshot(shopId: number): StaffConnectionView[] {
  const now = Date.now();
  const out: StaffConnectionView[] = [];
  for (const entry of entries.values()) {
    if (entry.shopId !== shopId) continue;
    out.push(toView(entry, now));
  }
  out.sort((a, b) => b.lastSeen - a.lastSeen);
  return out;
}

function emitIfChanged(shopId: number): void {
  const snap = getShopSnapshot(shopId);
  const serialized = JSON.stringify(
    snap.map((s) => ({ userId: s.userId, status: s.status, lastSeen: s.lastSeen }))
  );
  if (lastSnapshot.get(shopId) === serialized) return;
  lastSnapshot.set(shopId, serialized);
  const bucket = listeners.get(shopId);
  if (!bucket || bucket.size === 0) return;
  for (const cb of bucket) cb(snap);
}

function startMonitor() {
  if (monitorStarted) return;
  monitorStarted = true;
  setInterval(() => {
    const shopIds = new Set<number>();
    for (const entry of entries.values()) shopIds.add(entry.shopId);
    for (const shopId of shopIds) emitIfChanged(shopId);
  }, HEARTBEAT_SWEEP_MS);
}

export function upsertStaffConnection(input: Omit<StaffConnectionEntry, "lastSeen">): void {
  startMonitor();
  entries.set(key(input.shopId, input.userId), {
    ...input,
    lastSeen: Date.now(),
  });
  emitIfChanged(input.shopId);
}

export function getStaffConnections(shopId: number): StaffConnectionView[] {
  startMonitor();
  return getShopSnapshot(shopId);
}

export function subscribeStaffConnections(shopId: number, cb: Listener): () => void {
  startMonitor();
  const bucket = listeners.get(shopId) ?? new Set<Listener>();
  bucket.add(cb);
  listeners.set(shopId, bucket);
  cb(getShopSnapshot(shopId));
  return () => {
    const current = listeners.get(shopId);
    if (!current) return;
    current.delete(cb);
    if (current.size === 0) listeners.delete(shopId);
  };
}
