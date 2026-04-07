"use client";

import React, { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";

type Props = {
  onScan: (decodedText: string) => void;
  onClose: () => void;
};

/**
 * Continuous barcode/QR scan using device camera. Same reader stays open for fast scan mode.
 */
export function MobileBarcodeScanner({ onScan, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const lastRef = useRef<{ code: string; t: number }>({ code: "", t: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    const isLocalhost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    const secureOrigin = typeof window !== "undefined" && (window.isSecureContext || isLocalhost);
    if (!secureOrigin) {
      setError("Camera requires HTTPS (or localhost). Use secure URL or type code manually.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera API is not supported on this device/browser. Type code manually.");
      return;
    }

    const reader = new BrowserMultiFormatReader();
    let cancelled = false;
    let streamToClose: MediaStream | null = null;
    let scannerControls: IScannerControls | null = null;

    const startScanner = async () => {
      try {
        const perm = await navigator.permissions?.query({ name: "camera" as PermissionName });
        if (perm?.state === "denied") {
          setError("Camera permission denied. Enable camera permission in browser settings.");
          return;
        }
      } catch {
        // permissions API may not exist on some mobile browsers
      }

      try {
        streamToClose = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        streamToClose.getTracks().forEach((t) => t.stop());
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Could not access camera";
          setError(`${msg}. You can type the code manually.`);
        }
        return;
      }

      try {
        scannerControls = await reader.decodeFromVideoDevice(
          undefined,
          "mobile-pos-barcode-video",
          (result) => {
            if (!result) return;
            const decodedText = result.getText();
            const t = decodedText.trim();
            if (!t) return;
            const now = Date.now();
            if (lastRef.current.code === t && now - lastRef.current.t < 550) return;
            lastRef.current = { code: t, t: now };
            setError(null);
            onScanRef.current(t);
          }
        );
        if (!cancelled) setCameraReady(true);
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Could not start camera";
          setError(`${msg}. Type code manually.`);
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      if (streamToClose) {
        streamToClose.getTracks().forEach((t) => t.stop());
      }
      if (scannerControls) {
        scannerControls.stop();
        scannerControls = null;
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 p-3 pb-[max(env(safe-area-inset-bottom),12px)]">
      <div className="w-full max-w-lg rounded-2xl bg-white p-3 shadow-xl flex flex-col gap-2 max-h-[min(92dvh,640px)]">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <h2 className="text-base font-bold text-slate-900">Scan barcode</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold"
          >
            Stop scanning
          </button>
        </div>
        <p className="text-xs text-slate-500 shrink-0">
          Keep scanning — items add automatically. Tap Stop when done.
        </p>
        {error && <p className="text-sm text-amber-800 bg-amber-50 rounded-xl px-3 py-2 shrink-0">{error}</p>}
        <video
          id="mobile-pos-barcode-video"
          autoPlay
          muted
          playsInline
          className={`rounded-xl overflow-hidden w-full min-h-[220px] flex-1 ${
            cameraReady ? "bg-black" : "bg-slate-100"
          }`}
        />
        <div className="shrink-0 border border-slate-200 rounded-xl p-2">
          <label className="block text-xs font-medium text-slate-600 mb-2">Manual code input</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Type barcode / IMEI"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                const code = manualCode.trim();
                if (!code) return;
                onScanRef.current(code);
                setManualCode("");
              }}
              className="px-3 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium disabled:opacity-50"
              disabled={!manualCode.trim()}
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
