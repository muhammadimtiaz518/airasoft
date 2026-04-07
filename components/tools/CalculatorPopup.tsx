"use client";

import React from "react";
import { CalculatorPanel } from "./CalculatorPanel";

type Props = {
  onClose: () => void;
};

export function CalculatorPopup({ onClose }: Props) {
  return (
    <div className="fixed inset-0 z-[9998] flex items-end justify-end p-4 pb-24 sm:items-center sm:justify-center sm:p-6">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden
      />
      <div
        className="relative"
        onClick={(e) => e.stopPropagation()}
      >
        <CalculatorPanel onClose={onClose} />
      </div>
    </div>
  );
}
