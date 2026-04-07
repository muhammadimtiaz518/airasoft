/**
 * Invoice Customization – design themes, color themes, languages, sample data.
 * Used by Settings → Invoice and all print routes.
 */

// =============================================================================
// DESIGN THEMES (20)
// =============================================================================

export const INVOICE_DESIGN_THEME_IDS = [
  "classic_invoice",
  "modern_pos",
  "minimal_clean",
  "simple_retail",
  "compact_invoice",
  "wholesale_pro",
  "dealer_invoice",
  "bulk_trade_invoice",
  "warehouse_invoice",
  "distributor_style",
  "advanced_business",
  "smart_pos",
  "professional_grid",
  "business_pro",
  "premium_invoice",
  "thermal_receipt",
  "pos_receipt",
  "slim_receipt",
  "box_layout",
  "elegant_minimal",
] as const;

export type InvoiceDesignThemeId = (typeof INVOICE_DESIGN_THEME_IDS)[number];

export const DEFAULT_INVOICE_DESIGN_THEME: InvoiceDesignThemeId = "classic_invoice";

export interface InvoiceDesignThemeMeta {
  id: InvoiceDesignThemeId;
  name: string;
  description: string;
}

export const INVOICE_DESIGN_THEMES: InvoiceDesignThemeMeta[] = [
  { id: "classic_invoice", name: "Classic Invoice", description: "Traditional layout with clear sections and borders. Best for formal invoices." },
  { id: "modern_pos", name: "Modern POS", description: "Clean, fast-scan layout for point-of-sale. Optimized for mobile shop billing." },
  { id: "minimal_clean", name: "Minimal Clean", description: "Simple lines and no extra decoration. Easy to read and print." },
  { id: "simple_retail", name: "Simple Retail", description: "Retail-style header and footer. Branded look for walk-in customers." },
  { id: "compact_invoice", name: "Compact Invoice", description: "Minimal spacing and condensed text. Fits more on one page." },
  { id: "wholesale_pro", name: "Wholesale Pro", description: "Professional layout for B2B and bulk orders. Emphasizes totals and terms." },
  { id: "dealer_invoice", name: "Dealer Invoice", description: "Dealer-focused layout with credit terms and due date prominence." },
  { id: "bulk_trade_invoice", name: "Bulk Trade Invoice", description: "Heavy-duty layout for bulk and trade orders." },
  { id: "warehouse_invoice", name: "Warehouse Invoice", description: "Clear, scannable layout suited for warehouse and stock." },
  { id: "distributor_style", name: "Distributor Style", description: "Distributor-oriented invoice with clear line items and totals." },
  { id: "advanced_business", name: "Advanced Business", description: "Feature-rich layout with sections for warranty and notes." },
  { id: "smart_pos", name: "Smart POS", description: "Smart point-of-sale layout. Fast and professional." },
  { id: "professional_grid", name: "Professional Grid", description: "Items in a clear grid. Good for multi-item clarity." },
  { id: "business_pro", name: "Business Pro", description: "Business-grade invoice with strong structure and branding." },
  { id: "premium_invoice", name: "Premium Invoice", description: "Premium look with refined typography and spacing." },
  { id: "thermal_receipt", name: "Thermal Receipt", description: "Narrow thermal receipt format. For thermal printers." },
  { id: "pos_receipt", name: "POS Receipt", description: "Standard POS receipt. Compact and quick to print." },
  { id: "slim_receipt", name: "Slim Receipt", description: "Slim receipt layout. Minimal paper use." },
  { id: "box_layout", name: "Box Layout", description: "Items in bordered boxes. Good for multi-item clarity." },
  { id: "elegant_minimal", name: "Elegant Minimal", description: "Elegant minimal design. Clean and professional." },
];

// Legacy alias for backward compatibility
export const INVOICE_THEME_IDS = INVOICE_DESIGN_THEME_IDS;
export type InvoiceThemeId = InvoiceDesignThemeId;
export const DEFAULT_INVOICE_THEME = DEFAULT_INVOICE_DESIGN_THEME;
export const INVOICE_THEMES = INVOICE_DESIGN_THEMES;
export type InvoiceThemeMeta = InvoiceDesignThemeMeta;

export function getDesignThemeById(id: string): InvoiceDesignThemeMeta | undefined {
  return INVOICE_DESIGN_THEMES.find((t) => t.id === id);
}

export function isValidDesignThemeId(id: string): id is InvoiceDesignThemeId {
  return INVOICE_DESIGN_THEME_IDS.includes(id as InvoiceDesignThemeId);
}

/** For backward compatibility */
export function getThemeById(id: string): InvoiceDesignThemeMeta | undefined {
  return getDesignThemeById(id);
}

export function isValidThemeId(id: string): id is InvoiceDesignThemeId {
  return isValidDesignThemeId(id);
}

// =============================================================================
// COLOR THEMES (7)
// =============================================================================

export const INVOICE_COLOR_THEME_IDS = [
  "classic_black",
  "professional_blue",
  "business_green",
  "dark_mode",
  "soft_gray",
  "modern_purple",
  "corporate_red",
] as const;

export type InvoiceColorThemeId = (typeof INVOICE_COLOR_THEME_IDS)[number];

export const DEFAULT_INVOICE_COLOR_THEME: InvoiceColorThemeId = "classic_black";

export interface InvoiceColorThemeMeta {
  id: InvoiceColorThemeId;
  name: string;
  /** Tailwind-like classes: header bg, border, accent text */
  headerBg: string;
  headerText: string;
  border: string;
  accentText: string;
}

export const INVOICE_COLOR_THEMES: InvoiceColorThemeMeta[] = [
  { id: "classic_black", name: "Classic Black", headerBg: "bg-slate-900", headerText: "text-white", border: "border-slate-300", accentText: "text-slate-900" },
  { id: "professional_blue", name: "Professional Blue", headerBg: "bg-blue-700", headerText: "text-white", border: "border-blue-200", accentText: "text-blue-800" },
  { id: "business_green", name: "Business Green", headerBg: "bg-emerald-700", headerText: "text-white", border: "border-emerald-200", accentText: "text-emerald-800" },
  { id: "dark_mode", name: "Dark Mode", headerBg: "bg-slate-800", headerText: "text-slate-100", border: "border-slate-600", accentText: "text-slate-200" },
  { id: "soft_gray", name: "Soft Gray", headerBg: "bg-slate-600", headerText: "text-white", border: "border-slate-300", accentText: "text-slate-700" },
  { id: "modern_purple", name: "Modern Purple", headerBg: "bg-violet-600", headerText: "text-white", border: "border-violet-200", accentText: "text-violet-800" },
  { id: "corporate_red", name: "Corporate Red", headerBg: "bg-rose-700", headerText: "text-white", border: "border-rose-200", accentText: "text-rose-800" },
];

export function getColorThemeById(id: string): InvoiceColorThemeMeta | undefined {
  return INVOICE_COLOR_THEMES.find((t) => t.id === id);
}

export function isValidColorThemeId(id: string): id is InvoiceColorThemeId {
  return INVOICE_COLOR_THEME_IDS.includes(id as InvoiceColorThemeId);
}

// =============================================================================
// LANGUAGES (3)
// =============================================================================

export const INVOICE_LANGUAGE_IDS = ["english", "urdu", "arabic"] as const;

export type InvoiceLanguageId = (typeof INVOICE_LANGUAGE_IDS)[number];

export const DEFAULT_INVOICE_LANGUAGE: InvoiceLanguageId = "english";

export interface InvoiceLanguageMeta {
  id: InvoiceLanguageId;
  name: string;
  /** Invoice title as shown in UI selector, e.g. "Invoice" or "انوائس" */
  invoiceLabel: string;
  dir: "ltr" | "rtl";
}

export const INVOICE_LANGUAGES: InvoiceLanguageMeta[] = [
  { id: "english", name: "English", invoiceLabel: "Invoice", dir: "ltr" },
  { id: "urdu", name: "Urdu", invoiceLabel: "انوائس", dir: "rtl" },
  { id: "arabic", name: "Arabic", invoiceLabel: "فاتورة", dir: "rtl" },
];

export type InvoiceLabels = {
  invoice: string;
  saleInvoice: string;
  invoiceNumber: string;
  date: string;
  model: string;
  variant: string;
  qty: string;
  price: string;
  total: string;
  grandTotal: string;
  termsAndConditions: string;
  thankYou: string;
  phone: string;
  address: string;
  paid: string;
  balance: string;
  exchange: string;
  finalPayable: string;
};

const LABELS_EN: InvoiceLabels = {
  invoice: "Invoice",
  saleInvoice: "Sale Invoice",
  invoiceNumber: "Invoice #",
  date: "Date",
  model: "Model",
  variant: "Variant",
  qty: "Qty",
  price: "Price",
  total: "Total",
  grandTotal: "Grand Total",
  termsAndConditions: "Terms & Conditions",
  thankYou: "Thank you for shopping with us.",
  phone: "Phone",
  address: "Address",
  paid: "Paid",
  balance: "Balance",
  exchange: "Exchange",
  finalPayable: "Final Payable",
};

const LABELS_UR: InvoiceLabels = {
  invoice: "انوائس",
  saleInvoice: "سیل انوائس",
  invoiceNumber: "انوائس نمبر",
  date: "تاریخ",
  model: "ماڈل",
  variant: "ورائٹی",
  qty: "مقدار",
  price: "قیمت",
  total: "کل",
  grandTotal: "کل رقم",
  termsAndConditions: "شرائط و ضوابط",
  thankYou: "ہمارے ساتھ خریدنے کا شکریہ۔",
  phone: "فون",
  address: "پتہ",
  paid: "ادا شدہ",
  balance: "بقیہ",
  exchange: "ایکسچینج",
  finalPayable: "حتمی قابل ادائیگی",
};

const LABELS_AR: InvoiceLabels = {
  invoice: "فاتورة",
  saleInvoice: "فاتورة مبيعات",
  invoiceNumber: "رقم الفاتورة",
  date: "التاريخ",
  model: "الموديل",
  variant: "المتغير",
  qty: "الكمية",
  price: "السعر",
  total: "المجموع",
  grandTotal: "المجموع الكلي",
  termsAndConditions: "الشروط والأحكام",
  thankYou: "شكراً لتسوقكم معنا.",
  phone: "الهاتف",
  address: "العنوان",
  paid: "المدفوع",
  balance: "الرصيد",
  exchange: "الاستبدال",
  finalPayable: "المبلغ النهائي",
};

export const INVOICE_LABELS: Record<InvoiceLanguageId, InvoiceLabels> = {
  english: LABELS_EN,
  urdu: LABELS_UR,
  arabic: LABELS_AR,
};

export function getLabels(langId: string): InvoiceLabels {
  const id = INVOICE_LANGUAGE_IDS.includes(langId as InvoiceLanguageId) ? (langId as InvoiceLanguageId) : DEFAULT_INVOICE_LANGUAGE;
  return INVOICE_LABELS[id];
}

export function getLanguageById(id: string): InvoiceLanguageMeta | undefined {
  return INVOICE_LANGUAGES.find((t) => t.id === id);
}

export function isValidLanguageId(id: string): id is InvoiceLanguageId {
  return INVOICE_LANGUAGE_IDS.includes(id as InvoiceLanguageId);
}

// =============================================================================
// SAMPLE DATA (preview / print sample)
// =============================================================================

export const SAMPLE_INVOICE_PREVIEW = {
  shopName: "Shop Name",
  phone: "0300XXXXXXX",
  address: "123 Main Street, City",
  logoUrl: "" as string | null,
  invoiceNo: "INV-001",
  date: "10-03-2026",
  lines: [
    { model: "iPhone 13", variant: "128GB Black", qty: 1, price: 210000, total: 210000 },
    { model: "AirPods", variant: "3rd Gen", qty: 2, price: 25000, total: 50000 },
  ],
  grandTotal: 260000,
  termsLabel: "Terms & Conditions",
  thankYou: "Thank you for shopping with us.",
};
