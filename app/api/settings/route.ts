import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireOwner } from "@/lib/staff-security";
import { emitShopDashboardUpdate, emitStaffPermissionRefetch } from "@/lib/socket-io-server";

export const dynamic = "force-dynamic";

const SECTIONS = [
  "general",
  "pos",
  "invoice",
  "inventory",
  "accounting",
  "users",
  "security",
  "backup",
  "ai",
  "integrations",
  "staffPermissions",
  "staffUiFeatureControl",
  "staffControls",
  "approvalSettings",
  "marketing",
  "islamicFinance",
  "system",
] as const;

export type SettingsSection = (typeof SECTIONS)[number];

const DEFAULTS: Record<SettingsSection, Record<string, unknown>> = {
  general: {
    shopName: "",
    shopLogo: null,
    /** Hex (e.g. #14b8a6) — staff mobile accents + settings preview */
    brandThemeColor: "#14b8a6",
    /** Shown in staff mobile header when set; falls back to shop name */
    staffAppName: "",
    /** Multiline receipt footer; overrides invoice.footerMessage on print when non-empty */
    receiptFooter: "",
    ownerName: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    country: "",
    currency: "PKR",
    timezone: "Asia/Karachi",
  },
  pos: {
    enableImeiScan: true,
    allowManualImeiEntry: true,
    autoAddScannedImei: true,
    autoPrintInvoice: false,
    defaultPaymentMethod: "Cash",
    enableExchangePhone: true,
    enableUsedPhonePurchase: true,
  },
  invoice: {
    invoicePrefix: "INV",
    invoiceStartNumber: 1,
    showShopLogo: true,
    showWarranty: true,
    showImeiOnInvoice: true,
    showVariant: true,
    footerMessage: "Thank you for shopping with us",
    receiptPaperSize: "80mm",
    printTermsOnInvoice: true,
    invoiceTerms: [] as string[],
    invoice_theme: "classic_invoice",
    invoice_design_theme: "classic_invoice",
    invoice_color_theme: "classic_black",
    invoice_language: "english",
  },
  inventory: {
    lowStockAlert: true,
    minimumStockLevel: 3,
    allowNegativeStock: false,
    enableImeiTracking: true,
    autoStockUpdate: true,
  },
  accounting: {
    defaultCashAccountId: null,
    defaultBankAccountId: null,
    defaultSalesAccountId: null,
    defaultPurchaseAccountId: null,
    enableCreditSales: true,
    defaultCreditLimit: 50000,
    autoJournalEntryCreation: true,
  },
  users: {
    roles: ["Owner", "Manager", "Cashier", "Technician"],
    permissions: { sales: true, purchase: true, inventory: true, reports: true, settings: true },
  },
  security: {
    autoLogoutMinutes: 30,
    passwordMinLength: 8,
    enableTwoFactorAuth: false,
    enableAuditLog: true,
    adminIpWhitelist: null as string[] | null, // Optional: ["1.2.3.4", "5.6.7.8"]
  },
  backup: {
    lastBackupAt: null,
    autoBackupDaily: false,
    cloudBackupEnable: false,
    cloudSyncMode: "LOCAL_ONLY", // LOCAL_ONLY | LOCAL_CLOUD_BACKUP
  },
  ai: {
    enableAiCeo: false,
    enableProfitIntelligence: false,
    enableStockPrediction: false,
    enableDealerRiskAlerts: false,
    analysisFrequencyHours: 6,
  },
  integrations: {
    whatsappInvoiceSend: false,
    smsNotifications: false,
    paymentGateway: false,
    cloudSync: false,
  },
  staffPermissions: {
    allowStaffPosSale: false,
    allowStaffUsedPhonePurchase: false,
    allowStaffViewSalePrice: false,
    allowStaffCommission: false,
    allowStaffDailyAllowance: false,
    allowStaffCashDrawer: false,
    allowStaffTaskAssignment: false,
    allowStaffLeaveRequests: false,
    allowStaffStockAudit: false,
    allowPosSale: false,
    allowUsedPurchase: false,
    allowPriceView: false,
    allowDiscount: false,
    allowChangeSalePrice: false,
    allowCreditSale: false,
    allowCustomerCreate: false,
    allowDealerSale: false,
    allowDealerPaymentEntry: false,
    allowStockAudit: false,
    allowUsedStockAudit: false,
    allowNewStockAudit: false,
    allowInventoryEdit: false,
    allowIMEIEdit: false,
    allowProductEdit: false,
    allowProductDelete: false,
    allowInvoiceEdit: false,
    allowInvoiceDelete: false,
    allowReturnProcessing: false,
    allowCashDrawerOpen: false,
    allowCashWithdraw: false,
    allowCashDeposit: false,
    allowCashAdjustment: false,
    allowExpenseEntry: false,
    allowSalaryView: false,
    allowSalaryPayment: false,
    allowCommissionView: false,
    allowCommissionEdit: false,
    allowStaffTaskAccess: false,
    allowAIStaffMonitoring: false,
    allowStaffProfitRanking: false,
    allowQRScanPOS: false,
    allowQuickSaleGridAccess: false,
  },
  /** Main PC: which staff-facing areas appear (OWNER/SHOP_ADMIN always see all). */
  staffUiFeatureControl: {
    canSell: true,
    canViewSales: false,
    canViewHistory: true,
    canViewReports: false,
    canViewCostPrice: false,
  },
  staffControls: {
    breakMode: false,
    deviceLock: false,
    notifications: false,
    staffChat: false,
    penaltySystem: false,
    enableBreakMode: false,
    enableDeviceLock: false,
    enableNotifications: false,
    enableStaffChat: false,
    enablePenaltySystem: false,
  },
  approvalSettings: {
    requireDiscountApproval: false,
    requirePriceEditApproval: false,
  },
  marketing: {
    enableLuckyDraw: false,
  },
  islamicFinance: {
    zakatRate: 2.5,
    zakatMonth: "Ramadan",
    zakatDay: 15,
    reminderDaysBefore: 10,
  },
  system: {
    autoUpdate: false,
    lanStaffAccess: false,
    lanWifiName: "",
    /** Master toggles: when false, feature is hidden/disabled shop-wide */
    enablePosSystem: true,
    enableDiscountSystem: true,
    enablePriceVisibility: true,
    enableStockAudit: true,
    enableTasks: true,
    enableExpenseSystem: true,
  },
};

// GET /api/settings - fetch all settings for current shop. Always returns settings object.
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const map: Record<string, Record<string, unknown>> = {};

    try {
      let rows = await prisma.systemSettings.findMany({ where: { shopId } });

      if (rows.length === 0) {
        // Create default settings for this shop
        for (const s of SECTIONS) {
          await prisma.systemSettings.upsert({
            where: { shopId_key: { shopId, key: s } },
            create: { shopId, key: s, value: DEFAULTS[s] as object },
            update: { value: DEFAULTS[s] as object },
          });
        }
        rows = await prisma.systemSettings.findMany({ where: { shopId } });
      }

      for (const s of SECTIONS) {
        const row = rows.find((r) => r.key === s);
        const stored = row?.value;
        map[s] = {
          ...DEFAULTS[s],
          ...(stored && typeof stored === "object" && !Array.isArray(stored)
            ? (stored as Record<string, unknown>)
            : {}),
        };
      }
    } catch (dbError) {
      // Table may not exist or DB error - return defaults only
      for (const s of SECTIONS) map[s] = { ...DEFAULTS[s] };
    }

    return NextResponse.json(map);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Settings GET]", error);
    // Even on error, return defaults so client never gets stuck
    const fallback: Record<string, Record<string, unknown>> = {};
    for (const s of SECTIONS) fallback[s] = { ...DEFAULTS[s] };
    return NextResponse.json(fallback);
  }
}

// POST /api/settings - save settings for a section
// Body: { section: string, data: Record<string, unknown> }
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const sectionInput = (body.section as string)?.trim();
    const data = body.data as Record<string, unknown>;

    const section = SECTIONS.find((s) => s.toLowerCase() === sectionInput?.toLowerCase()) as SettingsSection | undefined;
    if (!section) {
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    }
    if (!data || typeof data !== "object") {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    if (section === "islamicFinance") {
      try {
        await requireOwner(request);
      } catch (e) {
        const msg = (e as Error).message;
        if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        if (msg === "FORBIDDEN_OWNER_ONLY") return NextResponse.json({ error: "Owner access required" }, { status: 403 });
        throw e;
      }
    }

    const merged = { ...DEFAULTS[section], ...data } as object;

    await prisma.systemSettings.upsert({
      where: {
        shopId_key: { shopId, key: section },
      },
      create: { shopId, key: section, value: merged },
      update: { value: merged },
    });

    if (section === "staffPermissions" || section === "staffUiFeatureControl") {
      emitStaffPermissionRefetch(shopId);
      emitShopDashboardUpdate(shopId, { type: "PERMISSION", data: { shopSettings: true } });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[Settings POST]", error);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
