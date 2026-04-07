"use client";

import Link from "next/link";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { Store, History, User, LayoutGrid } from "lucide-react";
import { useStaffFeaturePermissions } from "@/components/staff/StaffFeaturePermissionsProvider";
import { useEffectiveStaffPosPermissions } from "@/components/staff/StaffPosPermissionsProvider";
import { isStaff } from "@/lib/staff-mode";

function isNewSalePath(p: string) {
  return p.startsWith("/sales/new");
}

function isPosPath(p: string) {
  return p === "/staff/pos" || p.startsWith("/staff/pos/");
}

function isAccountPath(p: string) {
  return p === "/staff/profile" || p.startsWith("/staff/profile/");
}

function isDashboardPath(p: string) {
  return p === "/staff/dashboard";
}

export function StaffMobileBottomNav() {
  const pathname = usePathname() ?? "";
  const { permissions, staffUiPermissions, role, loading } = useStaffFeaturePermissions();
  const posMe = useEffectiveStaffPosPermissions();
  const historyHref = isStaff(role ?? "") ? "/staff/history" : "/sales";

  const tabs = useMemo(() => {
    const historyActive = (p: string) => {
      if (historyHref === "/staff/history") {
        return p === "/staff/history" || /^\/staff\/history\/\d+/.test(p);
      }
      return (p === "/sales" || /^\/sales\/\d+/.test(p)) && !isNewSalePath(p);
    };

    return [
      {
        href: "/staff/pos",
        label: "Home",
        icon: Store,
        active: isPosPath,
        needsPos: false,
        needsHistory: false,
      },
      {
        href: "/staff/dashboard",
        label: "Dashboard",
        icon: LayoutGrid,
        active: isDashboardPath,
        needsPos: false,
        needsHistory: false,
      },
      {
        href: historyHref,
        label: "History",
        icon: History,
        active: historyActive,
        needsPos: false,
        needsHistory: true,
      },
      {
        href: "/staff/profile",
        label: "Profile",
        icon: User,
        active: isAccountPath,
        needsPos: false,
        needsHistory: false,
      },
    ] as const;
  }, [historyHref]);

  const posAllowed =
    loading ||
    (permissions?.pos !== false &&
      (staffUiPermissions == null || staffUiPermissions.canSell !== false) &&
      (posMe == null || posMe.canSell !== false));
  const historyAllowed =
    loading ||
    ((staffUiPermissions == null || staffUiPermissions.canViewHistory !== false) &&
      (posMe == null || posMe.canViewHistory !== false));
  const visibleTabs = tabs.filter(
    (t) => (!t.needsPos || posAllowed) && (!t.needsHistory || historyAllowed)
  );
  const homeBadge = 0;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-[55] border-t border-white/[0.1] bg-[#0a0a14]/75 backdrop-blur-2xl backdrop-saturate-150 pb-[max(env(safe-area-inset-bottom,0px),6px)] pt-1.5 shadow-[0_-12px_48px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)]"
      aria-label="Staff navigation"
    >
      <div className="flex items-stretch justify-around px-1 max-w-lg mx-auto">
        {visibleTabs.map(({ href, label, icon: Icon, active }) => {
          const on = active(pathname);
          const showHomeBadge = href === "/staff/pos" && homeBadge > 0;
          return (
            <Link
              key={`${href}-${label}`}
              href={href}
              className={`group flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[52px] rounded-2xl transition-all duration-300 ${
                on ? "text-white" : "text-white/45 hover:text-white/75"
              }`}
            >
              <span
                className={`relative flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 ${
                  on
                    ? "bg-gradient-to-br from-violet-500/45 to-cyan-500/30 ring-1 ring-white/25 shadow-[0_0_28px_-4px_rgba(139,92,246,0.55),0_0_20px_-6px_rgba(34,211,238,0.25)]"
                    : "bg-white/[0.05] group-hover:bg-white/[0.1]"
                }`}
              >
                <Icon className="h-[22px] w-[22px] shrink-0" strokeWidth={on ? 2.35 : 2} aria-hidden />
                {showHomeBadge ? (
                  <span className="absolute -right-1 -top-1 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-rose-500 px-0.5 text-[9px] font-bold leading-none text-white">
                    {homeBadge > 9 ? "9+" : homeBadge}
                  </span>
                ) : null}
              </span>
              <span
                className={`text-[10px] font-semibold leading-tight tracking-wide transition-colors duration-300 ${
                  on ? "text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.25)]" : ""
                }`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Bottom padding so main content clears the fixed nav */
export function staffMobileNavBottomPaddingClass() {
  return "pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))]";
}
