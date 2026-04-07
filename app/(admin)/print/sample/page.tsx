"use client";

import React, { useState, useEffect } from "react";
import {
  isValidDesignThemeId,
  isValidColorThemeId,
  isValidLanguageId,
  DEFAULT_INVOICE_DESIGN_THEME,
  DEFAULT_INVOICE_COLOR_THEME,
  DEFAULT_INVOICE_LANGUAGE,
} from "@/config/invoice-themes";
import { InvoiceThemedView, getPreviewData, type InvoiceViewOptions } from "@/components/InvoiceThemedView";

export default function PrintSamplePage() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<{
    general?: { shopName?: string; phone?: string; address?: string; shopLogo?: string };
    invoice?: {
      invoice_design_theme?: string;
      invoice_theme?: string;
      invoice_color_theme?: string;
      invoice_language?: string;
      showImeiOnInvoice?: boolean;
      showVariant?: boolean;
      showWarranty?: boolean;
      showShopLogo?: boolean;
      printTermsOnInvoice?: boolean;
    };
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setSettings(data);
      })
      .catch(() => { if (!cancelled) setSettings(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!loading && settings) {
      const t = setTimeout(() => window.print(), 500);
      return () => clearTimeout(t);
    }
  }, [loading, settings]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  const inv = settings?.invoice;
  const gen = settings?.general;
  const designTheme = inv?.invoice_design_theme ?? inv?.invoice_theme ?? DEFAULT_INVOICE_DESIGN_THEME;
  const themeId = isValidDesignThemeId(designTheme) ? designTheme : DEFAULT_INVOICE_DESIGN_THEME;
  const colorThemeId = inv?.invoice_color_theme && isValidColorThemeId(inv.invoice_color_theme)
    ? inv.invoice_color_theme
    : DEFAULT_INVOICE_COLOR_THEME;
  const languageId = inv?.invoice_language && isValidLanguageId(inv.invoice_language)
    ? inv.invoice_language
    : DEFAULT_INVOICE_LANGUAGE;
  const options: InvoiceViewOptions = {
    showImei: !!inv?.showImeiOnInvoice,
    showVariant: !!inv?.showVariant,
    showWarranty: !!inv?.showWarranty,
    showShopLogo: !!inv?.showShopLogo,
    showTermsAndConditions: !!inv?.printTermsOnInvoice,
  };
  const previewData = getPreviewData({
    shopName: gen?.shopName,
    phone: gen?.phone ?? null,
    address: gen?.address ?? null,
    logoUrl: gen?.shopLogo ?? null,
  });

  return (
    <div className="invoice-print-container bg-white text-slate-900 p-6 max-w-[210mm] mx-auto print:p-4">
      <style>
        {`@media print {
          html, body { margin: 0; padding: 0; background: white; height: auto; min-height: unset; }
          .invoice-print-container { height: auto; min-height: unset; page-break-after: auto; }
          @page { size: 210mm auto; margin: 10mm; }
        }`}
      </style>
      <InvoiceThemedView
        themeId={themeId}
        data={previewData}
        colorThemeId={colorThemeId}
        languageId={languageId}
        options={options}
      />
      <div className="mt-6 pt-4 border-t border-slate-200 print:mt-4 print:pt-3">
        <div className="h-10 border-b border-slate-400 w-40 print:h-8" />
        <p className="text-xs text-slate-500 mt-1">Authorized Signature</p>
      </div>
    </div>
  );
}
