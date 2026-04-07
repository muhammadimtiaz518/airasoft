"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MenuItem } from "./menu-constants";
import { AirasoftLogo } from "@/components/AirasoftLogo";

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

export function SidebarNav({
  items,
  homeHref,
  homeLabel = "Airasoft",
  enabledFeatures,
  /** When true (e.g. mobile drawer), show labels always and larger touch targets */
  expanded = false,
}: {
  items: MenuItem[];
  homeHref: string;
  homeLabel?: string;
  /** When set, items with featureCode are hidden if not in this set (shop/staff sidebars) */
  enabledFeatures?: Set<string> | null;
  expanded?: boolean;
}) {
  const pathname = usePathname();

  const filtered =
    enabledFeatures === undefined || enabledFeatures === null
      ? items
      : items.filter(
          (item) => !item.featureCode || enabledFeatures.has(item.featureCode)
        );

  return (
    <>
      <Link
        href={homeHref}
        className={`p-4 border-b border-slate-200 shrink-0 flex items-center gap-3 min-w-0 ${expanded ? "min-h-[52px]" : "group"}`}
      >
        <AirasoftLogo size={32} />
        <span
          className={`text-base font-semibold text-slate-800 whitespace-nowrap overflow-hidden transition-all duration-300 ${
            expanded
              ? "max-w-[200px] opacity-100"
              : "max-w-0 opacity-0 group-hover:max-w-[140px] group-hover:opacity-100"
          }`}
        >
          {homeLabel}
        </span>
      </Link>
      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5 min-h-0">
        {filtered.map((item) => {
          const hasChildren = item.children && item.children.length > 0;
          const children = item.children ?? [];
          const isSales = item.href === "/sales";
          const isDashboard = item.href === "/dashboard";
          const isAdmin = item.href.startsWith("/admin");
          const isActive =
            pathname === item.href ||
            (isDashboard && pathname === "/") ||
            (isSales && (pathname.startsWith("/sales") || pathname === "/pos")) ||
            (item.href === "/suppliers" && pathname.startsWith("/suppliers")) ||
            (item.href === "/dealers" && pathname.startsWith("/dealers")) ||
            (item.href === "/reports" && pathname.startsWith("/reports")) ||
            (item.href === "/staff" && pathname.startsWith("/staff")) ||
            (item.href === "/inventory" && pathname.startsWith("/inventory")) ||
            (isAdmin && pathname.startsWith("/admin")) ||
            (item.href === "/marketing" && pathname.startsWith("/marketing")) ||
            (item.href === "/customers" && pathname.startsWith("/customers")) ||
            (item.href === "/accessories" && pathname.startsWith("/accessories")) ||
            (item.href === "/used-phones" && pathname.startsWith("/used-phones")) ||
            (item.href === "/repairs" && pathname.startsWith("/repairs")) ||
            (item.href === "/warranty" && pathname.startsWith("/warranty")) ||
            (item.href === "/accounts" && (pathname.startsWith("/accounts") || pathname.startsWith("/journal") || pathname === "/ledger-entry" || pathname === "/ledger-view")) ||
            (item.href === "/inventory-control" && pathname.startsWith("/inventory-control")) ||
            (item.href === "/stock-audit" && pathname.startsWith("/stock-audit")) ||
            (item.href === "/ai/dashboard" && pathname.startsWith("/ai")) ||
            (item.href === "/settings" && pathname.startsWith("/settings")) ||
            (item.href.length > 1 && pathname.startsWith(item.href + "/"));
          return (
            <div key={item.href} className="space-y-0.5">
              <Link
                href={item.href}
                title={item.label}
                className={`flex items-center gap-3 px-3 rounded-lg text-sm font-medium transition-colors min-w-0 ${
                  expanded ? "py-3 min-h-[44px] justify-start" : "py-2.5 justify-center group-hover:justify-start"
                } ${
                  isActive
                    ? "bg-slate-200 text-slate-900"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon path={item.icon} className="w-5 h-5 shrink-0" />
                <span
                  className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${
                    expanded
                      ? "max-w-[200px] opacity-100"
                      : "max-w-0 opacity-0 group-hover:max-w-[120px] group-hover:opacity-100"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
              {hasChildren && (
                <div className={`ml-8 space-y-0.5 ${expanded ? "block" : "hidden group-hover:block"}`}>
                  {children.map((c) => (
                    <Link
                      key={c.href}
                      href={c.href}
                      className={`block px-2 rounded text-xs font-medium truncate ${
                        expanded ? "py-2.5 min-h-[40px] flex items-center" : "py-1.5"
                      } ${
                        pathname === c.href
                          ? "bg-slate-200 text-slate-900"
                          : "text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </>
  );
}
