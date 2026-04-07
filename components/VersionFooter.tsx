"use client";

import React, { useState, useEffect } from "react";

export function VersionFooter() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/system/version", { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d?.version != null && setVersion(d.version))
      .catch(() => {});
  }, []);

  if (!version) return null;

  return (
    <p className="text-xs text-slate-400 mt-4 pt-4 border-t border-slate-100">
      Airasoft v{version}
    </p>
  );
}
