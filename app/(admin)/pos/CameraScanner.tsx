"use client";

import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

type Props = {
  onScan: (decodedText: string) => void;
  onClose: () => void;
};

export function CameraScanner({ onScan, onClose }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const html5QrCode = new Html5Qrcode("pos-camera-reader");

    html5QrCode
      .start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 150 },
        },
        (decodedText) => {
          setError(null);
          onScanRef.current(decodedText);
        },
        (msg) => {
          setError(msg || "Camera error");
        }
      )
      .catch((err) => {
        setError(err?.message || "Failed to start camera");
      });

    return () => {
      html5QrCode
        .stop()
        .then(() => html5QrCode.clear())
        .catch(() => {});
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Scan IMEI with Camera</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-slate-600 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">{error}</p>
        )}

        <div id="pos-camera-reader" ref={containerRef} className="rounded-xl overflow-hidden" />

        <p className="mt-4 text-center text-sm text-slate-500">
          Point camera at barcode or QR code containing IMEI
        </p>
      </div>
    </div>
  );
}
