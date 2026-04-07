"use client";

import React, { useCallback, useRef, useState } from "react";

const REVEAL_MS = 4500;
const LONG_PRESS_MS = 550;

type Props = {
  /** When true, price is shown normally */
  allowed: boolean;
  children: React.ReactNode;
  className?: string;
  /** Shown when restricted and not long-pressing */
  maskedLabel?: string;
};

/**
 * Hides sale prices when `allowed` is false; long-press (~550ms) reveals value briefly.
 */
export function SecureStaffPrice({
  allowed,
  children,
  className = "",
  maskedLabel = "•••••",
}: Props) {
  const [revealed, setRevealed] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPress = useCallback(() => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }, []);

  const clearHide = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const startReveal = useCallback(() => {
    clearHide();
    setRevealed(true);
    hideTimer.current = setTimeout(() => setRevealed(false), REVEAL_MS);
  }, [clearHide]);

  const onPointerDown = useCallback(() => {
    if (allowed) return;
    clearPress();
    pressTimer.current = setTimeout(() => {
      pressTimer.current = null;
      startReveal();
    }, LONG_PRESS_MS);
  }, [allowed, clearPress, startReveal]);

  const onPointerUp = useCallback(() => {
    clearPress();
  }, [clearPress]);

  React.useEffect(() => {
    return () => {
      clearPress();
      clearHide();
    };
  }, [clearPress, clearHide]);

  if (allowed) {
    return <span className={className}>{children}</span>;
  }

  return (
    <span
      className={`inline-flex items-center gap-1 touch-manipulation ${className}`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      onPointerCancel={onPointerUp}
      title="Long-press to reveal (temporary)"
    >
      {revealed ? (
        <span className="tabular-nums">{children}</span>
      ) : (
        <span className="select-none blur-[5px] tabular-nums text-slate-500" aria-hidden>
          {maskedLabel}
        </span>
      )}
    </span>
  );
}
