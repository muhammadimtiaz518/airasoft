"use client";

import AppShell from "@/components/AppShell";

/**
 * Desktop / shop ERP shell: sidebar, desktop header, owner tools.
 * Does not wrap `/staff/*` mobile app routes (those live under `app/(staff)`).
 */
export default function AdminRouteGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell forceDesktopChrome>{children}</AppShell>;
}
