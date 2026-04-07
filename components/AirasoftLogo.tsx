"use client";

import React from "react";

const TECH_BLUE = "#1E90FF";
const LIGHT_BLUE = "#00C6FF";
const DARK_BG = "#0B1220";

export interface AirasoftLogoProps {
  /** Size in pixels (width and height for icon; width only when showText) */
  size?: number;
  /** Show "Airasoft" text beside the icon (sidebar use) */
  showText?: boolean;
  /** Optional class for the wrapper */
  className?: string;
  /** Light variant (e.g. for dark sidebar bg) - no dark background */
  variant?: "default" | "light" | "dark";
}

/**
 * Airasoft brand logo: futuristic "A" with circuit pattern and blue gradient.
 * Tech Blue #1E90FF, Light Blue #00C6FF, Dark #0B1220.
 */
export function AirasoftLogo({
  size = 32,
  showText = false,
  className = "",
  variant = "default",
}: AirasoftLogoProps) {
  const iconSize = size;
  const viewBox = "0 0 40 40";
  const isLight = variant === "light";
  const isDark = variant === "dark";

  const logoSvg = (
    <svg
      width={iconSize}
      height={iconSize}
      viewBox={viewBox}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden
    >
      <defs>
        <linearGradient id="airasoft-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={TECH_BLUE} />
          <stop offset="100%" stopColor={LIGHT_BLUE} />
        </linearGradient>
        <filter id="airasoft-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Dark rounded background only for default (favicon, invoice badge) */}
      {variant === "default" && (
        <rect width="40" height="40" rx="8" fill={DARK_BG} />
      )}
      {/* Letter A: left stroke */}
      <path
        d="M12 30V14l6-10h4l6 10v16"
        stroke="url(#airasoft-grad)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        filter="url(#airasoft-glow)"
      />
      {/* Crossbar of A */}
      <path
        d="M16 22h8"
        stroke="url(#airasoft-grad)"
        strokeWidth="2"
        strokeLinecap="round"
        filter="url(#airasoft-glow)"
      />
      {/* Circuit lines inside A - left */}
      <path
        d="M14 18v-2h2v2M14 26v2h2v-2"
        stroke={LIGHT_BLUE}
        strokeWidth="0.8"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M18 20h2v2h-2z"
        stroke={LIGHT_BLUE}
        strokeWidth="0.6"
        fill="none"
        opacity="0.8"
      />
      {/* Circuit lines - right */}
      <path
        d="M26 18v-2h-2v2M26 26v2h-2v-2"
        stroke={LIGHT_BLUE}
        strokeWidth="0.8"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M24 20h-2v2h2z"
        stroke={LIGHT_BLUE}
        strokeWidth="0.6"
        fill="none"
        opacity="0.8"
      />
      {/* Center node */}
      <circle cx="20" cy="22" r="1.2" fill={LIGHT_BLUE} opacity="0.95" />
    </svg>
  );

  if (showText) {
    return (
      <span
        className={`inline-flex items-center gap-2 ${className}`}
        style={isLight ? { color: "#0B1220" } : undefined}
      >
        {logoSvg}
        <span
          className={`font-semibold whitespace-nowrap text-[15px] ${
            isDark ? "text-white" : "text-slate-800"
          }`}
        >
          Airasoft
        </span>
      </span>
    );
  }

  return <span className={`inline-flex ${className}`}>{logoSvg}</span>;
}

export default AirasoftLogo;
