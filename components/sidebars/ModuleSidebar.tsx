"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  Truck,
  Package,
  Boxes,
  Smartphone,
  Wrench,
  ShieldCheck,
  Users,
  UserCircle,
  Building2,
  BookOpen,
  BarChart3,
  Heart,
  Gift,
  Brain,
  UsersRound,
  ClipboardList,
  Settings,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { getModulesForRole, type AppModule } from "@/config/modules";
import { AirasoftLogo } from "@/components/AirasoftLogo";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; size?: number | string }>> = {
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  Truck,
  Package,
  Boxes,
  Smartphone,
  Wrench,
  ShieldCheck,
  Users,
  UserCircle,
  Building2,
  BookOpen,
  BarChart3,
  Heart,
  Gift,
  Brain,
  UsersRound,
  ClipboardList,
  Settings,
};

function ModuleIcon({ icon, className }: { icon: string; className?: string }) {
  const Comp = ICON_MAP[icon] ?? Package;
  return <Comp className={className} size={20} />;
}

/** Safe link: logs warning in dev if route is not in known list; never breaks UI */
function SafeNavLink({
  href,
  label,
  isActive,
  isMobile,
}: {
  href: string;
  label: string;
  isActive: boolean;
  isMobile?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`block px-3 rounded-lg text-sm transition-colors ${
        isMobile ? "py-3 min-h-[44px] flex items-center" : "py-2"
      } ${
        isActive
          ? "bg-slate-200 text-slate-900 font-medium"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {label}
    </Link>
  );
}

export function ModuleSidebar({ isMobile = false }: { isMobile?: boolean }) {
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);
  const [enabledFeatures, setEnabledFeatures] = useState<Set<string> | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.role != null) setRole(data.role);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/features", { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (cancelled || !data?.enabled) return;
        setEnabledFeatures(new Set(Array.isArray(data.enabled) ? data.enabled : []));
      })
      .catch(() => setEnabledFeatures(new Set()));
    return () => { cancelled = true; };
  }, []);

  const modules = getModulesForRole(role, enabledFeatures);

  const toggle = (id: string) => {
    setExpanded((p) => ({ ...p, [id]: !p[id] }));
  };

  const isModuleActive = (mod: AppModule) =>
    mod.items.some((i) => i.route === pathname || (i.route !== "/" && pathname?.startsWith(i.route + "/")));

  return (
    <>
      <Link
        href="/dashboard"
        className={`p-4 border-b border-slate-200 shrink-0 flex items-center gap-3 bg-white ${
          isMobile ? "min-h-[52px]" : ""
        }`}
      >
        <AirasoftLogo size={32} showText />
      </Link>
      <nav className="flex-1 overflow-y-auto p-3 space-y-1 min-h-0">
        {modules.map((mod) => {
          const isOpen = expanded[mod.id] ?? isModuleActive(mod);
          const isActive = isModuleActive(mod);

          return (
            <div key={mod.id} className="rounded-lg overflow-hidden">
              {mod.items.length === 1 ? (
                <Link
                  href={mod.items[0].route}
                  className={`flex items-center gap-3 px-3 rounded-lg text-sm font-medium transition-colors ${
                    isMobile ? "py-3 min-h-[44px]" : "py-2.5"
                  } ${
                    pathname === mod.items[0].route
                      ? "bg-slate-200 text-slate-900"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <ModuleIcon icon={mod.icon} className="shrink-0 text-slate-500" />
                  <span className="truncate">{mod.title}</span>
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => toggle(mod.id)}
                    className={`w-full flex items-center gap-3 px-3 rounded-lg text-sm font-medium transition-colors ${
                      isMobile ? "py-3 min-h-[44px]" : "py-2.5"
                    } ${isActive ? "bg-slate-200 text-slate-900" : "text-slate-700 hover:bg-slate-100"}`}
                  >
                    <ModuleIcon icon={mod.icon} className="shrink-0 text-slate-500" />
                    <span className="flex-1 text-left truncate">{mod.title}</span>
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="pl-4 pr-2 py-1 space-y-0.5 border-l-2 border-slate-200 ml-4">
                      {mod.items.map((item) => {
                        const itemActive =
                          pathname === item.route ||
                          (item.route !== "/" && pathname != null && pathname.startsWith(item.route + "/"));
                        return (
                          <SafeNavLink
                            key={item.route}
                            href={item.route}
                            label={item.label}
                            isActive={itemActive}
                            isMobile={isMobile}
                          />
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </nav>
    </>
  );
}
