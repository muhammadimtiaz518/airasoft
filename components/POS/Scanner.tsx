"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type SearchResult = {
  type: "imei" | "phone" | "accessory";
  item: Record<string, unknown>;
  label?: string;
};

type Props = {
  imeiInput: string;
  onImeiChange: (v: string) => void;
  onScan: () => void;
  onSelectResult?: (result: SearchResult) => void;
  loading?: boolean;
  customerType?: "walk-in" | "dealer";
  /** Ref to focus input after add (for auto-focus) */
  inputRef?: React.RefObject<HTMLInputElement>;
};

export function Scanner({
  imeiInput,
  onImeiChange,
  onScan,
  onSelectResult,
  loading = false,
  customerType = "walk-in",
  inputRef: externalRef,
}: Props) {
  const internalRef = useRef<HTMLInputElement>(null);
  const inputRef = externalRef ?? internalRef;
  const lastAutoAddRef = useRef(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // Auto-add when IMEI reaches 15 digits
  useEffect(() => {
    if (imeiInput.length === 15 && !loading && !lastAutoAddRef.current && /^\d+$/.test(imeiInput)) {
      lastAutoAddRef.current = true;
      onScan();
    }
    if (imeiInput.length < 15) lastAutoAddRef.current = false;
  }, [imeiInput, loading, onScan]);

  // Debounced search for text (phone model, accessory name)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = imeiInput.trim();
    if (q.length < 2 || /^\d{15}$/.test(q)) {
      setSearchResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const ct = customerType === "dealer" ? "DEALER" : "WALK_IN";
        const res = await fetch(`/api/pos/search?q=${encodeURIComponent(q)}&customerType=${ct}`, {
          credentials: "include",
        });
        const data = await res.json();
        setSearchResults(data.results ?? []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [imeiInput, customerType]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (imeiInput.trim()) onScan();
      }
    },
    [onScan, imeiInput]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onImeiChange(e.target.value);
    },
    [onImeiChange]
  );

  const handleSelect = useCallback(
    (r: SearchResult) => {
      if (onSelectResult) {
        onSelectResult(r);
        onImeiChange("");
        setSearchResults([]);
        inputRef.current?.focus();
      }
    },
    [onSelectResult, onImeiChange, inputRef]
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm relative">
      <label className="block text-xs font-medium text-slate-600 mb-2">
        Search IMEI, phone model, or accessory
      </label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={imeiInput}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Scan IMEI or search iPhone, Charger, Glass..."
          className="flex-1 px-4 py-3 text-base rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-slate-400"
          disabled={loading}
          autoFocus
        />
        <button
          type="button"
          onClick={onScan}
          disabled={loading || !imeiInput.trim()}
          className="px-5 py-3 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          {loading ? "…" : "Add"}
        </button>
      </div>
      {imeiInput.length > 0 && imeiInput.length < 15 && /^\d+$/.test(imeiInput) && (
        <span className="text-xs text-slate-500 mt-1 block">IMEI: {imeiInput.length}/15 digits</span>
      )}
      {searchResults.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl z-50 max-h-64 overflow-y-auto">
          {searchResults.map((r, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleSelect(r)}
              className="w-full px-4 py-3 text-left hover:bg-slate-50 border-b border-slate-100 last:border-0 flex items-center justify-between"
            >
              <span className="text-sm text-slate-800">{String(r.label ?? r.item.productName ?? r.item.name ?? "")}</span>
              {r.item.price != null && (
                <span className="text-sm font-medium text-slate-600">
                  Rs {(r.item.price as number).toLocaleString()}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {searching && (
        <div className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl z-50 px-4 py-3 text-sm text-slate-500">
          Searching…
        </div>
      )}
    </div>
  );
}
