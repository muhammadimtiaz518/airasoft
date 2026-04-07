/**
 * Single in-memory namespace for client-side reuse (extend per domain as needed).
 */
import {
  getLanCacheSnapshot,
  prefetchLanStaffAccess,
  type LanCacheSnapshot,
} from "@/lib/lan-staff-access-cache";

export const appDataCache = {
  get lan(): LanCacheSnapshot | null {
    return getLanCacheSnapshot();
  },
  prefetchLan: prefetchLanStaffAccess,
};
