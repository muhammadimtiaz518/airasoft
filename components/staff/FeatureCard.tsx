"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Clock, Store, Wallet, Zap } from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  shop: Store,
  clock: Clock,
  wallet: Wallet,
};

export type FeatureCardBadge = "NEW" | "LOCKED";

type FeatureCardProps = {
  title: string;
  icon: string;
  route: string;
  badge?: FeatureCardBadge;
  /** Stagger index for entrance animation */
  enterIndex?: number;
};

/**
 * Staff mobile home tile — gradient border, glow, tap feedback.
 */
export function FeatureCard({ title, icon, route, badge, enterIndex = 0 }: FeatureCardProps) {
  const Icon = ICON_MAP[icon] ?? Zap;

  return (
    <div
      className="staff-feature-card-enter group relative min-h-[108px]"
      style={{ animationDelay: `${Math.min(enterIndex, 12) * 55}ms` }}
    >
      <div
        className="pointer-events-none absolute -inset-px rounded-[22px] opacity-75 blur-[1px] transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `linear-gradient(to bottom right, color-mix(in srgb, var(--staff-brand, #34d399) 55%, transparent), color-mix(in srgb, var(--staff-brand-soft, #2dd4bf) 45%, transparent), rgba(59, 130, 246, 0.35))`,
        }}
      />
      <Link
        href={route}
        className="relative flex h-full min-h-[108px] flex-col justify-between overflow-hidden rounded-[21px] p-[1px] transition-transform duration-300 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none group-hover:scale-[1.02]"
        style={{
          boxShadow: `0 0 40px -12px color-mix(in srgb, var(--staff-brand, #10b981) 45%, transparent)`,
        }}
      >
        <div
          className="absolute inset-0 rounded-[20px] opacity-90 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background: `linear-gradient(to bottom right, color-mix(in srgb, var(--staff-brand, #10b981) 25%, transparent), color-mix(in srgb, var(--staff-brand-soft, #14b8a6) 20%, transparent), rgba(29, 78, 216, 0.25))`,
          }}
        />
        <div className="absolute inset-0 rounded-[20px] bg-slate-950/55 backdrop-blur-xl" />
        <div className="absolute inset-0 rounded-[20px] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]" />
        <div className="relative flex flex-1 flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.1] ring-1 ring-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] transition-transform duration-300 group-hover:scale-105">
              <Icon className="h-5 w-5 text-white" strokeWidth={2} aria-hidden />
            </div>
            {badge ? (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                  badge === "NEW"
                    ? "bg-cyan-500/25 text-cyan-100 ring-1 ring-cyan-400/40"
                    : "bg-white/10 text-white/60 ring-1 ring-white/15"
                }`}
              >
                {badge}
              </span>
            ) : null}
          </div>
          <p className="text-[15px] font-semibold leading-snug text-white tracking-tight">{title}</p>
        </div>
      </Link>
    </div>
  );
}
