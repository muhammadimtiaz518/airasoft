"use client";

import type { PurchaseRecord } from "@/app/contexts/AppStateContext";
import { AirasoftLogo } from "@/components/AirasoftLogo";

function StatusBadge({
  status,
  isCancelled,
}: {
  status: PurchaseRecord["status"];
  isCancelled: boolean;
}) {
  if (isCancelled) {
    return (
      <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800">
        Cancelled
      </span>
    );
  }
  const styles = {
    Paid: "bg-emerald-100 text-emerald-700",
    Unpaid: "bg-rose-100 text-rose-700",
    Partial: "bg-amber-100 text-amber-700",
  };
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}

interface InvoicePaperViewProps {
  purchase: PurchaseRecord;
  onEdit?: () => void;
  onPrint?: () => void;
  showActions?: boolean;
}

export function InvoicePaperView({
  purchase,
  onEdit,
  onPrint,
  showActions = true,
}: InvoicePaperViewProps) {
  const lines = purchase.productLines ?? [];

  return (
    <div
      id="invoice-paper"
      className="w-full max-w-2xl bg-white p-10 rounded-xl shadow-sm border border-slate-200 print:shadow-none print:border-0"
    >
      <div className="text-center mb-10">
        <div className="flex justify-center mb-2">
          <AirasoftLogo size={40} showText />
        </div>
        <p className="text-sm text-slate-500 mt-2">Purchase Invoice</p>
      </div>

      <div className="flex justify-between mb-8 text-sm">
        <div>
          <p className="text-slate-600">Invoice: <span className="font-medium text-slate-800">{purchase.invoiceNumber}</span></p>
          <p className="text-slate-600 mt-1">Date: {purchase.date}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-600">Supplier: {purchase.supplierName}</p>
          <p className="text-slate-600 mt-1">
            Status: <StatusBadge status={purchase.status} isCancelled={purchase.isCancelled} />
          </p>
        </div>
      </div>

      <table className="w-full text-sm border-collapse mb-8">
        <thead>
          <tr className="border-b-2 border-slate-200">
            <th className="text-left py-3 font-medium text-slate-600">#</th>
            <th className="text-left py-3 font-medium text-slate-600">Variant</th>
            <th className="text-left py-3 font-medium text-slate-600">Condition</th>
            <th className="text-right py-3 font-medium text-slate-600">Qty</th>
            <th className="text-right py-3 font-medium text-slate-600">Price</th>
            <th className="text-right py-3 font-medium text-slate-600">Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((item, idx) => (
            <tr key={item.id} className="border-b border-slate-100">
              <td className="py-3 text-slate-500">{idx + 1}</td>
              <td className="py-3 text-slate-800">{item.variantDisplay ?? item.modelName ?? "—"}</td>
              <td className="py-3 text-slate-600">{item.condition}</td>
              <td className="py-3 text-right text-slate-800">{item.quantity}</td>
              <td className="py-3 text-right text-slate-800">
                {(item.purchasePrice ?? 0).toFixed(2)}
              </td>
              <td className="py-3 text-right text-slate-800 font-medium">
                {((item.purchasePrice ?? 0) * (item.quantity ?? 0)).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border-t border-slate-200 pt-6 mt-6 space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-500">Total Amount</span>
          <span className="font-semibold text-slate-800">
            {(purchase.totalAmount ?? 0).toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Paid Amount</span>
          <span className="text-slate-800">
            {(purchase.paidAmount ?? 0).toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Due Amount</span>
          <span className="font-semibold text-slate-800">
            {(purchase.dueAmount ?? 0).toFixed(2)}
          </span>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-8 mt-8">
        <div className="h-12 border-b border-slate-300" />
        <p className="text-xs text-slate-500 mt-1">Authorized Signature</p>
      </div>

      {showActions && (
        <div className="mt-8 flex justify-end gap-3 print:hidden">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors"
            >
              Edit
            </button>
          )}
          <button
            type="button"
            onClick={onPrint ?? (() => window.print())}
            className="px-4 py-2.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium transition-colors"
          >
            Print
          </button>
        </div>
      )}
    </div>
  );
}
