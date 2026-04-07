"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useIsMobile } from "@/hooks/useIsMobile";
import { StaffMobilePOS } from "@/components/POS/StaffMobilePOS";
import { useStaffFeaturePermissions } from "@/components/staff/StaffFeaturePermissionsProvider";

const SuperPOSDesktop = dynamic(() => import("./SuperPOSDesktop"), {
  ssr: false,
  loading: () => null,
});

function isStaffShopUserRole(role: string) {
  return !["OWNER", "SHOP_ADMIN", "ADMIN"].includes(role);
}

function PosPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fab = searchParams.get("fab");
  const isMobile = useIsMobile();
  const [staffUser, setStaffUser] = useState<boolean | null>(null);
  const { permissions, loading: permsLoading } = useStaffFeaturePermissions();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        const role = d?.role ?? "";
        setStaffUser(isStaffShopUserRole(role));
      })
      .catch(() => {
        if (!cancelled) setStaffUser(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (permsLoading || staffUser !== true) return;
    if (permissions && permissions.pos === false) {
      router.replace("/sales");
    }
  }, [permsLoading, staffUser, permissions, router]);

  if (!isMobile) {
    return <SuperPOSDesktop />;
  }

  if (staffUser === false) {
    return <SuperPOSDesktop />;
  }

  if (staffUser === true && !permsLoading && permissions && permissions.pos === false) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center px-4 text-sm text-slate-500">
        POS is disabled for your account…
      </div>
    );
  }

  return (
    <StaffMobilePOS
      initialFabAction={fab === "scan" || fab === "manual" ? fab : undefined}
    />
  );
}

export default function POSPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[30vh] items-center justify-center px-4 text-sm text-slate-500">
          Loading POS…
        </div>
      }
    >
      <PosPageContent />
    </Suspense>
  );
}
