"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function SupplierLedgerRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  useEffect(() => {
    if (id) router.replace(`/suppliers/${id}`);
  }, [id, router]);

  return (
    <div className="p-6 text-slate-500 text-sm">
      Redirecting to ledger...
    </div>
  );
}
