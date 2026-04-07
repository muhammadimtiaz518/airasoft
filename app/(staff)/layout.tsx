"use client";

import type { ReactNode } from "react";
import { StaffBrandingProvider } from "@/components/staff/StaffBrandingProvider";

/**
 * URLs under `/staff/*` that are not staff-management (list/new/permissions).
 * Uses role-based chrome: JWT `STAFF` → mobile shell only; owners/managers → same AppShell as ERP (sidebar).
 */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <StaffBrandingProvider>
      <div style={{ background: "#0b0f1a", minHeight: "100vh" }}>{children}</div>
    </StaffBrandingProvider>
  );
}
