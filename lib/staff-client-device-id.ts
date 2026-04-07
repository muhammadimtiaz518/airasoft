/** localStorage key for per-browser staff device fingerprint (not the device-lock table). */
export const STAFF_TRACKING_DEVICE_STORAGE_KEY = "airasoft_staff_device_id";

export function getOrCreateStaffTrackingDeviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = localStorage.getItem(STAFF_TRACKING_DEVICE_STORAGE_KEY);
    if (!id || id.length < 8) {
      id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(STAFF_TRACKING_DEVICE_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return `ephemeral_${Date.now()}`;
  }
}

export function getStaffTrackingDeviceLabel(): string {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent || "";
  return ua.length > 200 ? ua.slice(0, 200) : ua;
}
