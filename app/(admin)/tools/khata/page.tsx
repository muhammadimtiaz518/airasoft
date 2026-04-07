/*
 * Airasoft Khata System
 * Status: LOCKED MODULE
 * Version: v1.0
 *
 * This module is finalized and should not be modified unless fixing bugs.
 * Do not change database schema or core logic without version upgrade.
 */
"use client";

import { useRouter } from "next/navigation";
import { KhataPopup } from "@/components/tools/KhataPopup";

export default function KhataPage() {
  const router = useRouter();
  return (
    <div className="min-h-full p-4 sm:p-6 bg-slate-50/80">
      <KhataPopup onClose={() => router.back()} embedded />
    </div>
  );
}
