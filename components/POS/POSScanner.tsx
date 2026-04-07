"use client";

import React, { useCallback, useRef } from "react";

type Props = {
  imeiInput: string;
  onImeiChange: (v: string) => void;
  onScan: () => void;
  onCameraClick: () => void;
  onAddAccessory: () => void;
  loading?: boolean;
};

export function POSScanner({
  imeiInput,
  onImeiChange,
  onScan,
  onCameraClick,
  onAddAccessory,
  loading = false,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        onScan();
      }
    },
    [onScan]
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <label className="block text-xs font-medium text-slate-600 mb-2">
        IMEI Scanner — Scan or type 15 digits, press Enter to add
      </label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          maxLength={15}
          value={imeiInput}
          onChange={(e) => {
            const sanitized = e.target.value.replace(/\D/g, "").slice(0, 15);
            onImeiChange(sanitized);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Enter IMEI"
          className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-slate-200"
          disabled={loading}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
        />
        <button
          type="button"
          onClick={onScan}
          disabled={loading || imeiInput.length !== 15}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          {loading ? "Add…" : "Add"}
        </button>
        <button
          type="button"
          onClick={onCameraClick}
          className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
        >
          📷 Scan
        </button>
        <button
          type="button"
          onClick={onAddAccessory}
          className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
        >
          + Accessory
        </button>
      </div>
      {imeiInput.length > 0 && imeiInput.length !== 15 && (
        <span className="text-xs text-amber-600 mt-1 block">
          IMEI must be exactly 15 digits ({imeiInput.length}/15)
        </span>
      )}
    </div>
  );
}
