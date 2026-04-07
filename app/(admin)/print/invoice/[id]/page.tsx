"use client";

import React, { useState, useEffect } from "react";
import {
  isValidDesignThemeId,
  DEFAULT_INVOICE_DESIGN_THEME,
} from "@/config/invoice-themes";
import {
  InvoiceThemedView,
  buildViewDataFromSale,
  type InvoiceViewOptions,
} from "@/components/InvoiceThemedView";

type Sale = {
  id: number;
  invoiceNo: string;
  date: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: string;
  shop?: { name?: string; phone?: string | null; city?: string | null } | null;
  customer: { id: number; name?: string; phone?: string | null; type?: string };
  exchangeItem?: { model: string; imei?: string | null; condition: string; value: number } | null;
  lines: {
    id: number;
    salePrice: number;
    isReturned?: boolean;
    variant: { sku: string; product: { name: string } };
    inventory: { imei: string | null } | null;
  }[];
};

export default function InvoicePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [sale, setSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<{
    general?: { shopName?: string; phone?: string; address?: string; shopLogo?: string };
    invoice?: {
      printTermsOnInvoice?: boolean;
      invoiceTerms?: string[];
      footerMessage?: string;
      invoice_design_theme?: string;
      invoice_theme?: string;
      invoice_color_theme?: string;
      invoice_language?: string;
      showImeiOnInvoice?: boolean;
      showVariant?: boolean;
      showWarranty?: boolean;
      showShopLogo?: boolean;
    };
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    params.then((p) => {
      Promise.all([
        fetch(`/api/sales/${p.id}`, { credentials: "include" }).then((r) => r.json()),
        fetch("/api/settings", { credentials: "include" }).then((r) => r.json()),
      ])
        .then(([saleData, allSettings]) => {
          if (!cancelled) {
            setSale(saleData?.id ? saleData : null);
            setSettings(allSettings && typeof allSettings === "object" ? allSettings : null);
          }
        })
        .catch(() => {
          if (!cancelled) setSale(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [params]);

  useEffect(() => {
    if (sale && !loading) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [sale, loading]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="p-12 text-center text-slate-600">
        Sale not found.
      </div>
    );
  }

  const inv = settings?.invoice;
  const rawTheme = inv?.invoice_design_theme ?? inv?.invoice_theme;
  const themeId = rawTheme && isValidDesignThemeId(rawTheme)
    ? rawTheme
    : (rawTheme === "classic" ? "classic_invoice" : DEFAULT_INVOICE_DESIGN_THEME);
  const viewData = buildViewDataFromSale(
    sale,
    inv ? { footerMessage: inv.footerMessage, invoiceTerms: Array.isArray(inv.invoiceTerms) ? inv.invoiceTerms : [] } : null,
    settings?.general
  );
  const options: InvoiceViewOptions = {
    showImei: !!inv?.showImeiOnInvoice,
    showVariant: !!inv?.showVariant,
    showWarranty: !!inv?.showWarranty,
    showShopLogo: !!inv?.showShopLogo,
    showTermsAndConditions: !!inv?.printTermsOnInvoice,
  };

  return (
    <div className="invoice-print-container bg-white text-slate-900 p-6 max-w-[210mm] mx-auto print:p-4 print:max-w-[210mm]">
      <style>
        {`@media print {
          html, body { margin: 0; padding: 0; background: white; height: auto; min-height: unset; }
          .invoice-print-container { height: auto; min-height: unset; page-break-after: auto; }
          @page { size: 210mm auto; margin: 10mm; }
        }`}
      </style>
      <InvoiceThemedView
        themeId={themeId}
        data={viewData}
        colorThemeId={inv?.invoice_color_theme}
        languageId={inv?.invoice_language}
        options={options}
      />
      <div className="mt-6 pt-4 border-t border-slate-200 print:mt-4 print:pt-3">
        <div className="h-10 border-b border-slate-400 w-40 print:h-8" />
        <p className="text-xs text-slate-500 mt-1">Authorized Signature</p>
      </div>
    </div>
  );
}
