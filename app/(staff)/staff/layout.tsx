"use client";

import { StaffPosPermissionsProvider } from "@/components/staff/StaffPosPermissionsProvider";

/**
 * POS permissions for all routes in the staff mobile app (`/staff/pos`, `/staff/history`, …).
 */
export default function StaffMobileSegmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StaffPosPermissionsProvider>{children}</StaffPosPermissionsProvider>;
}
