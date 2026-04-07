"use client";

import { useEffect } from "react";
import { shouldTrackStaffDevicePresence } from "@/lib/staff-device-tracking-role";
import {
  getOrCreateStaffTrackingDeviceId,
  getStaffTrackingDeviceLabel,
} from "@/lib/staff-client-device-id";

const INTERVAL_MS = 10_000;

/**
 * Sends POST /api/staff/ping on an interval so admins can see live device count.
 */
export function StaffDeviceHeartbeat({
  role,
  disabled,
}: {
  role: string | null;
  disabled?: boolean;
}) {
  const track = !disabled && shouldTrackStaffDevicePresence(role);

  useEffect(() => {
    if (!track) return;
    let cancelled = false;

    const ping = async () => {
      if (cancelled) return;
      const deviceId = getOrCreateStaffTrackingDeviceId();
      if (!deviceId) return;
      try {
        await fetch("/api/staff/ping", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceId,
            deviceLabel: getStaffTrackingDeviceLabel(),
          }),
        });
      } catch {
        /* offline / tab background */
      }
    };

    void ping();
    const timer = window.setInterval(() => void ping(), INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [track]);

  return null;
}
