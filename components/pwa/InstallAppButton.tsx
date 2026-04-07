"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { usePwaInstall } from "./usePwaInstall";

type Props = {
  className?: string;
  variant?: "dark" | "light";
};

export function InstallAppButton({ className = "", variant = "light" }: Props) {
  const { canShowInstallButton, promptInstall, isIos, isAndroid, canPrompt, installed } = usePwaInstall();
  const [openGuide, setOpenGuide] = useState(false);

  if (installed || !canShowInstallButton) return null;

  const base =
    variant === "dark"
      ? "border-slate-600 bg-slate-700/80 text-white hover:bg-slate-600"
      : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50 shadow-sm";

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={async () => {
          if (isIos || !canPrompt) {
            setOpenGuide((s) => !s);
            return;
          }
          await promptInstall();
        }}
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border text-sm font-semibold w-full ${base}`}
      >
        <Download className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
        {isIos ? "Install on iPhone" : "Install App"}
      </button>
      {openGuide && (
        <div className="mt-2 text-left text-xs leading-relaxed rounded-lg bg-slate-900/90 border border-slate-600 p-3 text-slate-200">
          <p className="font-semibold text-white mb-2">Install Airasoft on your phone</p>
          {isIos ? (
            <p>
              1) Tap <span className="font-semibold text-white">Share</span> in Safari<br />
              2) Tap <span className="font-semibold text-white">Add to Home Screen</span><br />
              3) Open Airasoft from your home screen
            </p>
          ) : (
            <p>
              {isAndroid && canPrompt
                ? "Tap Continue to show Android install prompt."
                : "Open browser menu, then tap Add to Home screen."}
            </p>
          )}
          {!isIos && (
            <button
              type="button"
              onClick={async () => {
                if (canPrompt) await promptInstall();
              }}
              className="mt-3 w-full rounded-lg bg-white text-slate-900 py-2 font-semibold disabled:opacity-50"
              disabled={!canPrompt}
            >
              {canPrompt ? "Continue install" : "No install prompt available"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Compact chip for in-app shell (light background). */
export function InstallAppChip({ className = "" }: { className?: string }) {
  const { canShowInstallButton, promptInstall, isIos, canPrompt, installed } = usePwaInstall();
  const [open, setOpen] = useState(false);

  if (installed || !canShowInstallButton) return null;

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={async () => {
          if (isIos || !canPrompt) {
            setOpen((o) => !o);
            return;
          }
          await promptInstall();
        }}
        className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-3 py-1.5 hover:bg-indigo-100"
      >
        Install App
      </button>
      {open && isIos && (
        <p className="absolute bottom-full left-0 right-0 mb-2 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg p-2 shadow-lg z-[60]">
          Share → Add to Home Screen
        </p>
      )}
      {open && !isIos && !canPrompt && (
        <p className="absolute bottom-full left-0 right-0 mb-2 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg p-2 shadow-lg z-[60]">
          Browser menu → Add to Home screen
        </p>
      )}
    </div>
  );
}
