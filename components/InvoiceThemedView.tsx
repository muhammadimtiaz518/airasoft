"use client";

import React, { createContext, useContext, useMemo } from "react";
import {
  type InvoiceDesignThemeId,
  DEFAULT_INVOICE_DESIGN_THEME,
  isValidDesignThemeId,
  SAMPLE_INVOICE_PREVIEW,
  getLabels,
  getColorThemeById,
  isValidColorThemeId,
  DEFAULT_INVOICE_COLOR_THEME,
  type InvoiceLabels,
  type InvoiceColorThemeMeta,
} from "@/config/invoice-themes";
import Image from "next/image";
import { AirasoftLogo } from "@/components/AirasoftLogo";

function ThankYouLine({ text, className }: { text: string; className?: string }) {
  return <p className={className ? `whitespace-pre-line ${className}` : "whitespace-pre-line"}>{text}</p>;
}

/** Normalized invoice data for preview or print (same shape for all themes) */
export interface InvoiceViewData {
  shopName: string;
  phone?: string | null;
  address?: string | null;
  logoUrl?: string | null;
  invoiceNo: string;
  date: string;
  lines: { model: string; variant?: string | null; qty: number; price: number; total: number; imei?: string | null }[];
  grandTotal: number;
  paid?: number;
  due?: number;
  exchangeVal?: number;
  paymentMethod?: string;
  customerName?: string;
  customerType?: string;
  terms?: string[];
  thankYou?: string;
}

/** Options for what to show on invoice (from settings) */
export interface InvoiceViewOptions {
  showImei?: boolean;
  showVariant?: boolean;
  showWarranty?: boolean;
  showShopLogo?: boolean;
  showTermsAndConditions?: boolean;
}

const defaultOptions: InvoiceViewOptions = {
  showImei: true,
  showVariant: true,
  showWarranty: true,
  showShopLogo: true,
  showTermsAndConditions: true,
};

type InvoiceCustomization = {
  labels: InvoiceLabels;
  colorTheme: InvoiceColorThemeMeta | null;
  options: InvoiceViewOptions;
};

const InvoiceCustomizationContext = createContext<InvoiceCustomization>({
  labels: getLabels("english"),
  colorTheme: null,
  options: defaultOptions,
});

function useCustomization(): InvoiceCustomization {
  return useContext(InvoiceCustomizationContext);
}

const defaultTerms = ["Thank you for shopping with us."];

function formatNum(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

/** Optional payment summary (Paid, Due, Exchange) when data has them (for print) */
function PaymentSummary({ data }: { data: InvoiceViewData }) {
  const { labels } = useCustomization();
  const hasPayment = data.paid != null || data.due != null || (data.exchangeVal != null && data.exchangeVal > 0);
  if (!hasPayment) return null;
  return (
    <div className="border-t border-slate-200 pt-2 mt-2 space-y-0.5 text-sm">
      {data.exchangeVal != null && data.exchangeVal > 0 && (
        <>
          <div className="flex justify-between text-amber-700">
            <span>{labels.exchange}</span>
            <span>−{formatNum(data.exchangeVal)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>{labels.finalPayable}</span>
            <span>{formatNum(data.grandTotal)}</span>
          </div>
        </>
      )}
      {data.paid != null && (
        <div className="flex justify-between text-slate-700">
          <span>{labels.paid}</span>
          <span>{formatNum(data.paid)}</span>
        </div>
      )}
      {data.due != null && (
        <div className={`flex justify-between font-semibold ${data.due > 0 ? "text-amber-700" : "text-slate-800"}`}>
          <span>{labels.balance}</span>
          <span>{formatNum(data.due)}</span>
        </div>
      )}
    </div>
  );
}

/** Shared table: Model | Variant? | Qty | Price | Total | IMEI? */
function BaseTable({
  lines,
  grandTotal,
  showQty = true,
  showVariant = false,
  showImei = false,
  className = "",
}: {
  lines: InvoiceViewData["lines"];
  grandTotal: number;
  showQty?: boolean;
  showVariant?: boolean;
  showImei?: boolean;
  className?: string;
}) {
  const { labels, options } = useCustomization();
  const variant = options?.showVariant ?? showVariant;
  const imei = options?.showImei ?? showImei;
  return (
    <>
      <table className={`w-full text-sm border-collapse ${className}`}>
        <thead>
          <tr className="border-b-2 border-slate-300">
            <th className="text-left py-2 font-semibold text-slate-600">{labels.model}</th>
            {variant && <th className="text-left py-2 font-semibold text-slate-600">{labels.variant}</th>}
            {showQty && <th className="text-right py-2 font-semibold text-slate-600">{labels.qty}</th>}
            <th className="text-right py-2 font-semibold text-slate-600">{labels.price}</th>
            <th className="text-right py-2 font-semibold text-slate-600">{labels.total}</th>
            {imei && <th className="text-left py-2 font-semibold text-slate-600">IMEI</th>}
          </tr>
        </thead>
        <tbody>
          {lines.map((row, i) => (
            <tr key={i} className="border-b border-slate-200">
              <td className="py-2 text-slate-800">{row.model}</td>
              {variant && <td className="py-2 text-slate-700">{row.variant ?? "—"}</td>}
              {showQty && <td className="py-2 text-right text-slate-700">{row.qty}</td>}
              <td className="py-2 text-right text-slate-800">{formatNum(row.price)}</td>
              <td className="py-2 text-right text-slate-800 font-medium">{formatNum(row.total)}</td>
              {imei && <td className="py-2 text-slate-600 font-mono text-xs">{row.imei ?? "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t-2 border-slate-300 mt-2 pt-3">
        <div className="flex justify-between font-semibold text-slate-900">
          <span>{labels.grandTotal}</span>
          <span>{formatNum(grandTotal)}</span>
        </div>
      </div>
    </>
  );
}

/** Shared header: logo, shop name, phone, address (respects options) */
function InvoiceHeader({ data, title }: { data: InvoiceViewData; title?: string }) {
  const { labels, options, colorTheme } = useCustomization();
  const showLogo = options?.showShopLogo !== false;
  const showAddress = !!data.address;
  const headerBg = colorTheme?.headerBg ?? "bg-slate-900";
  const headerText = colorTheme?.headerText ?? "text-white";
  return (
    <div className={`mb-4 pb-3 border-b-2 ${colorTheme?.border ?? "border-slate-200"}`}>
      <div className={`rounded-t-lg px-4 py-3 ${headerBg} ${headerText}`}>
        {showLogo && (
          data.logoUrl ? (
            <Image src={data.logoUrl} alt="" width={120} height={48} className="h-12 w-auto object-contain mb-2" unoptimized />
          ) : (
            <div className="mb-2 [&_svg]:h-12 [&_svg]:w-auto">
              <AirasoftLogo size={48} variant="default" />
            </div>
          )
        )}
        <h1 className="text-xl font-bold">{data.shopName}</h1>
        {data.phone && <p className="text-sm opacity-90 mt-0.5">{labels.phone}: {data.phone}</p>}
        {showAddress && data.address && <p className="text-xs opacity-90 mt-0.5">{labels.address}: {data.address}</p>}
      </div>
      {title && <p className="text-xs text-slate-500 mt-1">{title}</p>}
    </div>
  );
}

function ClassicLayout({ data }: { data: InvoiceViewData }) {
  const { labels, options } = useCustomization();
  const showTerms = options?.showTermsAndConditions !== false;
  return (
    <div className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto rounded-lg border border-slate-200 shadow-sm">
      <InvoiceHeader data={data} title={labels.saleInvoice} />
      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        <div>
          <p className="text-slate-600 font-medium mb-1">{labels.invoiceNumber}</p>
          <p className="text-slate-900 font-bold">{data.invoiceNo}</p>
          <p className="text-slate-600 mt-2">{labels.date}: {data.date}</p>
        </div>
      </div>
      <div className="mb-4">
        <BaseTable lines={data.lines} grandTotal={data.grandTotal} />
        <PaymentSummary data={data} />
      </div>
      {showTerms && (
        <div className="border-t border-slate-200 pt-4 mt-4">
          <p className="text-sm font-semibold text-slate-700 mb-1">{labels.termsAndConditions}</p>
          <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-sm text-slate-600" />
        </div>
      )}
    </div>
  );
}

function WholesaleProLayout({ data }: { data: InvoiceViewData }) {
  const { labels, options } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto rounded-lg border-2 border-slate-300">
      <InvoiceHeader data={data} title={labels.invoice} />
      <div className="flex justify-between mb-4 text-sm">
        <div>
          <span className="text-slate-600">{labels.invoiceNumber}: </span>
          <span className="font-bold text-slate-900">{data.invoiceNo}</span>
        </div>
        <div>
          <span className="text-slate-600">{labels.date}: </span>
          <span className="font-medium">{data.date}</span>
        </div>
      </div>
      <div className="mb-4">
        <BaseTable lines={data.lines} grandTotal={data.grandTotal} />
        <PaymentSummary data={data} />
      </div>
      {options?.showTermsAndConditions !== false && (
        <div className="border-t-2 border-slate-400 pt-4 mt-4">
          <p className="text-xs font-semibold text-slate-700 uppercase">{labels.termsAndConditions}</p>
          <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-sm text-slate-600 mt-1" />
        </div>
      )}
    </div>
  );
}

function ModernPOSLayout({ data }: { data: InvoiceViewData }) {
  const { labels } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-5 max-w-[210mm] mx-auto rounded-xl border border-slate-200 shadow">
      <InvoiceHeader data={data} />
      <div className="flex justify-between text-xs text-slate-600 mb-3">
        <span>{labels.invoiceNumber}: <strong className="text-slate-900">{data.invoiceNo}</strong></span>
        <span>{labels.date}: {data.date}</span>
      </div>
      <div className="mb-3">
        <BaseTable lines={data.lines} grandTotal={data.grandTotal} />
        <PaymentSummary data={data} />
      </div>
      <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-center text-xs text-slate-500 mt-4" />
    </div>
  );
}

function CompactLayout({ data }: { data: InvoiceViewData }) {
  const { labels } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-4 max-w-[210mm] mx-auto rounded border border-slate-200 text-sm">
      <InvoiceHeader data={data} />
      <div className="flex justify-between text-xs mb-2">
        <span><strong>{data.invoiceNo}</strong></span>
        <span>{data.date}</span>
      </div>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="text-left py-1 font-medium text-slate-600">{labels.model}</th>
            <th className="text-right py-1 font-medium text-slate-600">{labels.qty}</th>
            <th className="text-right py-1 font-medium text-slate-600">{labels.price}</th>
            <th className="text-right py-1 font-medium text-slate-600">{labels.total}</th>
          </tr>
        </thead>
        <tbody>
          {data.lines.map((row, i) => (
            <tr key={i} className="border-b border-slate-100">
              <td className="py-0.5 text-slate-800">{row.model}</td>
              <td className="py-0.5 text-right">{row.qty}</td>
              <td className="py-0.5 text-right">{formatNum(row.price)}</td>
              <td className="py-0.5 text-right font-medium">{formatNum(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-between font-semibold mt-2 pt-2 border-t border-slate-200 text-sm">
        <span>{labels.grandTotal}</span>
        <span>{formatNum(data.grandTotal)}</span>
      </div>
      <PaymentSummary data={data} />
      <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-xs text-slate-500 mt-2" />
    </div>
  );
}

function DealerInvoiceLayout({ data }: { data: InvoiceViewData }) {
  const { labels, options } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto rounded-lg border-2 border-slate-300">
      <InvoiceHeader data={data} title={labels.saleInvoice} />
      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        <div>
          <p className="text-slate-600 font-medium mb-1">{labels.invoiceNumber}</p>
          <p className="text-slate-900 font-bold">{data.invoiceNo}</p>
          <p className="text-slate-600 mt-2">{labels.date}: {data.date}</p>
        </div>
        {data.customerName && (
          <div className="text-right">
            <p className="text-slate-600 font-medium mb-1">Customer / Dealer</p>
            <p className="text-slate-900 font-bold">{data.customerName}</p>
          </div>
        )}
      </div>
      <div className="mb-4">
        <BaseTable lines={data.lines} grandTotal={data.grandTotal} />
        <PaymentSummary data={data} />
      </div>
      {options?.showTermsAndConditions !== false && (
        <div className="border-t-2 border-slate-400 pt-4 mt-4">
          <p className="text-sm font-semibold text-slate-700">{labels.termsAndConditions}</p>
          <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-sm text-slate-600 mt-1" />
        </div>
      )}
    </div>
  );
}

function MinimalLayout({ data }: { data: InvoiceViewData }) {
  const { labels } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto">
      <InvoiceHeader data={data} />
      <p className="text-sm text-slate-600 mb-3">{labels.invoiceNumber}: {data.invoiceNo} · {labels.date}: {data.date}</p>
      <div className="mb-4">
        <BaseTable lines={data.lines} grandTotal={data.grandTotal} />
        <PaymentSummary data={data} />
      </div>
      <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-sm text-slate-600 border-t border-slate-200 pt-3" />
    </div>
  );
}

function BoxLayoutComponent({ data }: { data: InvoiceViewData }) {
  const { labels, options } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto rounded-lg border border-slate-200">
      <InvoiceHeader data={data} />
      <div className="mb-4 p-3 rounded-lg border border-slate-200 bg-slate-50/50">
        <p className="text-xs text-slate-500">{labels.invoiceNumber}: {data.invoiceNo} · {labels.date}: {data.date}</p>
      </div>
      <div className="space-y-2 mb-4">
        {data.lines.map((row, i) => (
          <div key={i} className="p-3 rounded-lg border border-slate-200 flex justify-between items-center text-sm">
            <span className="font-medium text-slate-800">{row.model}</span>
            <span className="text-slate-600">{labels.qty}: {row.qty}</span>
            <span className="text-slate-600">{labels.price}: {formatNum(row.price)}</span>
            <span className="font-semibold text-slate-900">{formatNum(row.total)}</span>
          </div>
        ))}
      </div>
      <div className="p-3 rounded-lg border-2 border-slate-300 flex justify-between font-semibold text-slate-900">
        <span>{labels.grandTotal}</span>
        <span>{formatNum(data.grandTotal)}</span>
      </div>
      <PaymentSummary data={data} />
      {options?.showTermsAndConditions !== false && (
        <div className="mt-4 p-3 rounded border border-slate-200">
          <p className="text-xs font-medium text-slate-700">{labels.termsAndConditions}</p>
          <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-sm text-slate-600 mt-0.5" />
        </div>
      )}
    </div>
  );
}

function RetailStoreLayout({ data }: { data: InvoiceViewData }) {
  const { labels, options } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto rounded-xl shadow-md border border-slate-200">
      <InvoiceHeader data={data} title={labels.saleInvoice} />
      <div className="grid grid-cols-2 gap-4 mb-5 text-sm">
        <div>
          <p className="text-slate-600 font-medium mb-1">{labels.invoiceNumber}</p>
          <p className="text-slate-900 font-bold text-lg">{data.invoiceNo}</p>
          <p className="text-slate-600 mt-2">{labels.date}: {data.date}</p>
        </div>
      </div>
      <div className="mb-5">
        <BaseTable lines={data.lines} grandTotal={data.grandTotal} />
        <PaymentSummary data={data} />
      </div>
      {options?.showTermsAndConditions !== false && (
        <div className="text-center py-4 border-t-2 border-slate-200">
          <p className="text-sm font-semibold text-slate-700">{labels.termsAndConditions}</p>
          <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-sm text-slate-600 mt-1" />
        </div>
      )}
    </div>
  );
}

function ReceiptStyleLayout({ data }: { data: InvoiceViewData }) {
  const { labels } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-4 max-w-[80mm] mx-auto font-mono text-xs border border-slate-200">
      <div className="text-center border-b border-slate-300 pb-2 mb-2">
        <p className="font-bold text-sm uppercase">{data.shopName}</p>
        {data.phone && <p className="text-[10px]">{labels.phone}: {data.phone}</p>}
      </div>
      <p className="mb-2">{labels.invoice}: {data.invoiceNo}</p>
      <p className="mb-3">{labels.date}: {data.date}</p>
      <div className="border-t border-b border-slate-300 py-2 my-2 space-y-1">
        <div className="flex justify-between font-semibold">
          <span>{labels.model}</span>
          <span>{labels.qty}</span>
          <span className="text-right">{labels.price}</span>
          <span className="text-right">{labels.total}</span>
        </div>
        {data.lines.map((row, i) => (
          <div key={i} className="flex justify-between text-[10px]">
            <span className="truncate max-w-[20px]">{row.model}</span>
            <span>{row.qty}</span>
            <span className="text-right">{formatNum(row.price)}</span>
            <span className="text-right">{formatNum(row.total)}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between font-bold text-[11px] mt-2">
        <span>{labels.grandTotal}</span>
        <span>{formatNum(data.grandTotal)}</span>
      </div>
      <PaymentSummary data={data} />
      <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-center text-[10px] mt-4 text-slate-600" />
    </div>
  );
}

function AdvancedShopLayout({ data }: { data: InvoiceViewData }) {
  const { labels, options } = useCustomization();
  return (
    <div className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto rounded-xl border-2 border-slate-200 shadow-sm">
      <InvoiceHeader data={data} title={labels.saleInvoice} />
      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        <div>
          <p className="text-slate-600 font-medium mb-1">{labels.invoiceNumber}</p>
          <p className="text-slate-900 font-bold">{data.invoiceNo}</p>
          <p className="text-slate-600 mt-2">{labels.date}: {data.date}</p>
          {data.paymentMethod && <p className="text-slate-600">Payment: {data.paymentMethod}</p>}
        </div>
      </div>
      <div className="mb-4">
        <BaseTable lines={data.lines} grandTotal={data.grandTotal} />
        <PaymentSummary data={data} />
      </div>
      {options?.showTermsAndConditions !== false && (
        <div className="border-t-2 border-slate-300 pt-4 mt-4 space-y-2">
          <p className="text-sm font-semibold text-slate-700">{labels.termsAndConditions}</p>
          {data.terms?.length ? (
            <ul className="list-disc list-inside text-sm text-slate-600">
              {data.terms.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          ) : (
            <ThankYouLine text={data.thankYou ?? labels.thankYou} className="text-sm text-slate-600" />
          )}
        </div>
      )}
    </div>
  );
}

/** Map design theme id -> layout component (20 themes, some share layouts) */
const DESIGN_LAYOUT_MAP: Record<InvoiceDesignThemeId, React.ComponentType<{ data: InvoiceViewData }>> = {
  classic_invoice: ClassicLayout,
  modern_pos: ModernPOSLayout,
  minimal_clean: MinimalLayout,
  simple_retail: RetailStoreLayout,
  compact_invoice: CompactLayout,
  wholesale_pro: WholesaleProLayout,
  dealer_invoice: DealerInvoiceLayout,
  bulk_trade_invoice: WholesaleProLayout,
  warehouse_invoice: CompactLayout,
  distributor_style: WholesaleProLayout,
  advanced_business: AdvancedShopLayout,
  smart_pos: ModernPOSLayout,
  professional_grid: BoxLayoutComponent,
  business_pro: WholesaleProLayout,
  premium_invoice: RetailStoreLayout,
  thermal_receipt: ReceiptStyleLayout,
  pos_receipt: ReceiptStyleLayout,
  slim_receipt: ReceiptStyleLayout,
  box_layout: BoxLayoutComponent,
  elegant_minimal: MinimalLayout,
};

export interface InvoiceThemedViewProps {
  themeId: string;
  data: InvoiceViewData;
  colorThemeId?: string;
  languageId?: string;
  options?: InvoiceViewOptions;
}

/** Renders invoice content using the selected design theme, color, language, and options. */
export function InvoiceThemedView({ themeId, data, colorThemeId, languageId, options }: InvoiceThemedViewProps) {
  const designId = isValidDesignThemeId(themeId) ? themeId : DEFAULT_INVOICE_DESIGN_THEME;
  const Layout = DESIGN_LAYOUT_MAP[designId];
  const labels = getLabels(languageId ?? "english");
  const colorTheme = colorThemeId && isValidColorThemeId(colorThemeId) ? getColorThemeById(colorThemeId) ?? null : null;
  const customization: InvoiceCustomization = useMemo(
    () => ({ labels, colorTheme, options: { ...defaultOptions, ...options } }),
    [labels, colorTheme, options]
  );
  return (
    <InvoiceCustomizationContext.Provider value={customization}>
      <Layout data={data} />
    </InvoiceCustomizationContext.Provider>
  );
}

/** Build preview data from SAMPLE_INVOICE_PREVIEW for Settings modal / Print Sample */
export function getPreviewData(overrides?: {
  logoUrl?: string | null;
  address?: string | null;
  shopName?: string;
  phone?: string | null;
}): InvoiceViewData {
  const s = SAMPLE_INVOICE_PREVIEW;
  return {
    shopName: overrides?.shopName ?? s.shopName,
    phone: overrides?.phone ?? s.phone ?? null,
    address: overrides?.address ?? s.address ?? null,
    logoUrl: overrides?.logoUrl ?? s.logoUrl ?? null,
    invoiceNo: s.invoiceNo,
    date: s.date,
    lines: s.lines.map((l) => ({
      model: l.model,
      variant: "variant" in l ? (l as { variant?: string }).variant : undefined,
      qty: l.qty,
      price: l.price,
      total: l.total,
    })),
    grandTotal: s.grandTotal,
    terms: [],
    thankYou: s.thankYou,
  };
}

/** Sale shape from API for building view data */
export type SaleForInvoice = {
  invoiceNo: string;
  date: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: string;
  shop?: { name?: string; city?: string | null; phone?: string | null } | null;
  customer: { name?: string; phone?: string | null; type?: string };
  exchangeItem?: { model: string; value: number } | null;
  lines: {
    id: number;
    salePrice: number;
    isReturned?: boolean;
    variant: { sku: string; product: { name: string } };
    inventory: { imei: string | null } | null;
  }[];
};

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return s;
  }
}

/** Build InvoiceViewData from a Sale and invoice settings for print */
export function buildViewDataFromSale(
  sale: SaleForInvoice,
  invoiceSettings: { footerMessage?: string; invoiceTerms?: string[] } | null,
  generalSettings?: {
    shopName?: string;
    phone?: string;
    address?: string;
    shopLogo?: string;
    receiptFooter?: string;
  } | null
): InvoiceViewData {
  const activeLines = (sale.lines ?? []).filter((l) => !l.isReturned);
  const exchangeVal = sale.exchangeItem?.value ?? 0;
  const grandTotal = Math.max(0, sale.totalAmount - exchangeVal);
  const generalFooter =
    typeof generalSettings?.receiptFooter === "string" && generalSettings.receiptFooter.trim() !== ""
      ? generalSettings.receiptFooter
      : "";
  const invoiceFooter =
    typeof invoiceSettings?.footerMessage === "string" && invoiceSettings.footerMessage.trim() !== ""
      ? invoiceSettings.footerMessage
      : "";
  return {
    shopName: generalSettings?.shopName ?? sale.shop?.name ?? "Airasoft",
    phone: generalSettings?.phone ?? sale.shop?.phone ?? sale.customer?.phone ?? null,
    address: generalSettings?.address ?? undefined,
    logoUrl: generalSettings?.shopLogo ?? undefined,
    invoiceNo: sale.invoiceNo,
    date: formatDate(sale.date),
    lines: activeLines.map((l) => ({
      model: l.variant?.product?.name ?? "—",
      variant: l.variant?.sku ?? undefined,
      qty: 1,
      price: l.salePrice,
      total: l.salePrice,
      imei: l.inventory?.imei ?? null,
    })),
    grandTotal: exchangeVal > 0 ? grandTotal : sale.totalAmount,
    paid: sale.paidAmount,
    due: sale.dueAmount,
    exchangeVal: exchangeVal > 0 ? exchangeVal : undefined,
    paymentMethod: sale.paymentMethod,
    customerName: sale.customer?.name ?? undefined,
    customerType: sale.customer?.type ?? undefined,
    terms: Array.isArray(invoiceSettings?.invoiceTerms) ? invoiceSettings.invoiceTerms : undefined,
    thankYou: generalFooter || invoiceFooter || "Thank you for shopping with us.",
  };
}
