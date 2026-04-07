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
  customer: { id: number; name?: string; phone?: string | null };
  exchangeItem?: { model: string; imei?: string | null; condition: string; value: number } | null;
  lines: {
    id: number;
    salePrice: number;
    isReturned?: boolean;
    variant: { sku: string; product: { name: string } };
    inventory: { imei: string | null } | null;
  }[];
};

export default function ThermalPrintPage({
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
      <div className="flex items-center justify-center p-8">
        <span className="text-slate-500 text-sm">Loading…</span>
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="p-8 text-center text-slate-600 text-sm">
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
    <div
      className="bg-white text-slate-900 p-4 print:p-2"
      style={{ width: "80mm", maxWidth: "80mm", margin: "0 auto" }}
    >
      <style>
        {`@media print { body { margin: 0; padding: 0; background: white; } @page { size: 80mm auto; margin: 0; } }`}
      </style>
      <InvoiceThemedView
        themeId={themeId}
        data={viewData}
        colorThemeId={inv?.invoice_color_theme}
        languageId={inv?.invoice_language}
        options={options}
      />
      <div className="text-center mt-6 pt-4 border-t border-slate-300 print:mt-4">
        <p className="text-[10px] text-slate-600">Thank you for your purchase!</p>
        <p className="text-[10px] mt-1">Please retain this receipt.</p>
      </div>
    </div>
  );
}
