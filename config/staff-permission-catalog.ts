/**
 * Shop-wide defaults (Settings → staffPermissions JSON) + labels for /staff/permissions.
 * Keys must match buildLegacyFromShop in lib/staff-feature-permissions.ts.
 */
export type PermissionGroupId = "sales" | "inventory" | "financial" | "customer" | "advanced" | "tasks";

export type ShopPermissionField = {
  key: string;
  label: string;
  highlight?: boolean;
  description?: string;
};

export const SHOP_PERMISSION_GROUPS: { id: PermissionGroupId; title: string; fields: ShopPermissionField[] }[] = [
  {
    id: "sales",
    title: "Sales",
    fields: [
      { key: "allowPosSale", label: "Allow POS Sale" },
      { key: "allowDiscount", label: "Allow Discount", highlight: true },
      { key: "allowChangeSalePrice", label: "Allow Change Sale Price", highlight: true },
      {
        key: "allowPriceView",
        label: "Allow View Sale Price",
        highlight: true,
        description: "When off, sale prices are hidden or masked for staff without this permission.",
      },
      { key: "allowCreditSale", label: "Allow Credit Sale" },
    ],
  },
  {
    id: "inventory",
    title: "Inventory",
    fields: [
      { key: "allowStockAudit", label: "Allow Stock Audit" },
      { key: "allowProductEdit", label: "Allow Product Edit" },
      { key: "allowProductDelete", label: "Allow Product Delete" },
      { key: "allowIMEIEdit", label: "Allow IMEI Edit" },
    ],
  },
  {
    id: "financial",
    title: "Financial",
    fields: [
      { key: "allowExpenseEntry", label: "Allow Expense Entry" },
      { key: "allowCashDrawerOpen", label: "Allow Cash Drawer Open" },
      { key: "allowCashWithdraw", label: "Allow Cash Withdraw" },
    ],
  },
  {
    id: "customer",
    title: "Customer",
    fields: [
      { key: "allowCustomerCreate", label: "Allow Customer Create" },
      { key: "allowDealerSale", label: "Allow Dealer Entry (sales)" },
      { key: "allowDealerPaymentEntry", label: "Allow Dealer Payment Entry" },
    ],
  },
  {
    id: "advanced",
    title: "Advanced",
    fields: [
      { key: "allowInvoiceEdit", label: "Allow Invoice Edit" },
      { key: "allowInvoiceDelete", label: "Allow Invoice Delete" },
      { key: "allowReturnProcessing", label: "Allow Return Processing" },
    ],
  },
  {
    id: "tasks",
    title: "Tasks",
    fields: [
      { key: "allowStaffTaskAccess", label: "Allow View Assigned Tasks" },
      { key: "allowStaffTaskAssignment", label: "Allow Task Assignment (owner)" },
    ],
  },
];

/** Per-user JSON on User.staffFeaturePermissions (camelCase). */
export const USER_PERM_GROUPS: {
  id: PermissionGroupId;
  title: string;
  fields: { key: string; label: string; highlight?: boolean }[];
}[] = [
  {
    id: "sales",
    title: "Sales",
    fields: [
      { key: "pos", label: "POS sale" },
      { key: "discount", label: "Discount", highlight: true },
      { key: "changeSalePrice", label: "Change sale price", highlight: true },
      { key: "priceView", label: "View sale price", highlight: true },
      { key: "creditSale", label: "Credit sale" },
    ],
  },
  {
    id: "inventory",
    title: "Inventory",
    fields: [
      { key: "stockAudit", label: "Stock audit" },
      { key: "productEdit", label: "Product edit" },
      { key: "productDelete", label: "Product delete" },
      { key: "imeiEdit", label: "IMEI edit" },
    ],
  },
  {
    id: "financial",
    title: "Financial",
    fields: [
      { key: "expenseEntry", label: "Expense entry" },
      { key: "cashDrawerOpen", label: "Cash drawer open" },
      { key: "cashWithdraw", label: "Cash withdraw" },
    ],
  },
  {
    id: "customer",
    title: "Customer",
    fields: [
      { key: "customerCreate", label: "Create customer" },
      { key: "dealerEntry", label: "Dealer entry" },
    ],
  },
  {
    id: "advanced",
    title: "Advanced",
    fields: [
      { key: "invoiceEdit", label: "Invoice edit" },
      { key: "invoiceDelete", label: "Invoice delete" },
      { key: "returnProcessing", label: "Return processing" },
    ],
  },
  {
    id: "tasks",
    title: "Tasks",
    fields: [{ key: "tasks", label: "Tasks & assignments" }],
  },
];
