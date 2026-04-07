-- CreateTable
CREATE TABLE "shop_accounts" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopName" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "country" TEXT,
    "city" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "licenses" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "licenseKey" TEXT NOT NULL,
    "shopId" INTEGER,
    "deviceId" TEXT,
    "activationDate" DATETIME,
    "expiryDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "activated" BOOLEAN NOT NULL DEFAULT false,
    "renewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "licenses_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "subscription_plans" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "planName" TEXT NOT NULL,
    "shopLimit" INTEGER NOT NULL DEFAULT 1,
    "price" REAL NOT NULL DEFAULT 0,
    "duration" TEXT NOT NULL DEFAULT 'MONTHLY'
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accountId" INTEGER NOT NULL,
    "planId" INTEGER NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "subscriptions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "shop_accounts" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "subscriptions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plans" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "system_recovery_log" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "repairDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adminUserId" INTEGER,
    "shopId" INTEGER,
    "actionPerformed" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "shops" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accountId" INTEGER,
    "name" TEXT NOT NULL,
    "ownerId" INTEGER,
    "ownerName" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "city" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "subscriptionStartDate" DATETIME,
    "subscriptionEndDate" DATETIME,
    "subscriptionStatus" TEXT DEFAULT 'ACTIVE',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "shops_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "shop_accounts" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "shops_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "shop_notifications" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "shop_notifications_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "features" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "shop_features" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "featureId" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "shop_features_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "shop_features_featureId_fkey" FOREIGN KEY ("featureId") REFERENCES "features" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "khata_customers" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "balance" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "khata_customers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "khata_transactions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "customerId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "balance" REAL NOT NULL,
    "note" TEXT,
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "khata_transactions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "khata_customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "system_settings_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "approval_requests" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "staffId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "meta" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usedAt" DATETIME,
    CONSTRAINT "approval_requests_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "approval_requests_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "dealer_reminders" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "dealerId" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "message" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'WHATSAPP',
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dealer_reminders_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "dealer_reminders_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "users" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "plain_password" TEXT,
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "role" TEXT NOT NULL DEFAULT 'CASHIER',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "dailySalary" REAL,
    "monthlySalary" REAL,
    "dailyAllowance" REAL,
    "commissionPerSale" REAL,
    "faceData" JSONB,
    "staff_feature_permissions" JSONB,
    "staff_pos_permissions" JSONB,
    "shopId" INTEGER NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "details" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "activity_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "activity_logs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_attendance" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "loginTime" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "logoutTime" DATETIME,
    "date" DATETIME NOT NULL,
    CONSTRAINT "staff_attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_attendance_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_cash_drawers" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL,
    "openingCash" REAL NOT NULL DEFAULT 0,
    "closingCash" REAL,
    "cashDifference" REAL,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    CONSTRAINT "staff_cash_drawers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_cash_drawers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_audit_tasks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "staffId" INTEGER NOT NULL,
    "auditType" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "lock_dashboard" BOOLEAN NOT NULL DEFAULT false,
    "auditedBy" INTEGER,
    "auditedAt" DATETIME,
    "issuesFound" INTEGER NOT NULL DEFAULT 0,
    "issuesResolved" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_audit_tasks_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_audit_tasks_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_tasks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "staffId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "dueDate" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_tasks_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_tasks_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_breaks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "staffId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "breakStart" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "breakEnd" DATETIME,
    "breakDurationMinutes" INTEGER,
    CONSTRAINT "staff_breaks_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_breaks_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_devices" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "staffId" INTEGER NOT NULL,
    "deviceId" TEXT NOT NULL,
    "deviceName" TEXT,
    "approvedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_devices_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_device_presence" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "deviceId" TEXT NOT NULL,
    "ip" TEXT,
    "deviceLabel" TEXT,
    "lastActiveAt" DATETIME NOT NULL,
    CONSTRAINT "staff_device_presence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_device_presence_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_fcm_tokens" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "staff_fcm_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_fcm_tokens_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_notifications" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "staffId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_notifications_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_messages" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "senderId" INTEGER NOT NULL,
    "receiverId" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_messages_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_penalties" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "staffId" INTEGER NOT NULL,
    "penaltyReason" TEXT NOT NULL,
    "penaltyAmount" REAL NOT NULL,
    "date" DATETIME NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_penalties_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_commissions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "staffId" INTEGER NOT NULL,
    "saleId" INTEGER NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "profit" REAL NOT NULL,
    "percent" REAL NOT NULL,
    "amount" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_commissions_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_commissions_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_audit_items" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "auditTaskId" INTEGER NOT NULL,
    "variantId" INTEGER,
    "usedPhoneBrand" TEXT,
    "usedPhoneModel" TEXT,
    "systemStock" INTEGER NOT NULL DEFAULT 0,
    "physicalStock" INTEGER,
    "mismatchDetected" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    CONSTRAINT "stock_audit_items_auditTaskId_fkey" FOREIGN KEY ("auditTaskId") REFERENCES "stock_audit_tasks" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_audit_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_audit_imei_issues" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "auditItemId" INTEGER NOT NULL,
    "imei" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_audit_imei_issues_auditItemId_fkey" FOREIGN KEY ("auditItemId") REFERENCES "stock_audit_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_audit_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "variantId" INTEGER,
    "model" TEXT NOT NULL,
    "systemQty" INTEGER NOT NULL,
    "physicalQty" INTEGER NOT NULL,
    "missingCount" INTEGER NOT NULL DEFAULT 0,
    "missingImeis" JSONB NOT NULL DEFAULT [],
    "reason" TEXT NOT NULL,
    "staffId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_audit_records_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_audit_records_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chart_of_accounts" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "parentId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "chart_of_accounts_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "chart_of_accounts" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "chart_of_accounts_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "journal_entries" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "reference" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "memo" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "journal_entries_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "journal_lines" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "journalEntryId" INTEGER NOT NULL,
    "accountId" INTEGER NOT NULL,
    "debit" REAL NOT NULL DEFAULT 0,
    "credit" REAL NOT NULL DEFAULT 0,
    CONSTRAINT "journal_lines_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "journal_lines_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "chart_of_accounts" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "suppliers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "customers" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "shopName" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "address" TEXT,
    "city" TEXT,
    "creditLimit" REAL,
    "openingBalance" REAL NOT NULL DEFAULT 0,
    "balance" REAL NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL DEFAULT 'WALK_IN',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "customers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "dealers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "dealer_ledgers" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dealerId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL,
    "debit" REAL NOT NULL DEFAULT 0,
    "credit" REAL NOT NULL DEFAULT 0,
    "balance" REAL NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "shopId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dealer_ledgers_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "dealer_ledgers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ledgers" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL,
    "debit" REAL NOT NULL DEFAULT 0,
    "credit" REAL NOT NULL DEFAULT 0,
    "balance" REAL NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "shopId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ledgers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "brands" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "brands_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "categories" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "categories_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "products" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "productType" TEXT NOT NULL DEFAULT 'imei',
    "brandId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "trackIMEI" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "products_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "products_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "productId" INTEGER NOT NULL,
    "sku" TEXT NOT NULL,
    "barcode" TEXT,
    "ram" TEXT,
    "storage" TEXT,
    "color" TEXT,
    "defaultPurchasePrice" REAL NOT NULL,
    "defaultSalePrice" REAL NOT NULL,
    "walkInPrice" REAL,
    "dealerPrice" REAL,
    "vipDealerPrice" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "product_variants_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "price_history" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "variantId" INTEGER NOT NULL,
    "purchasePrice" REAL NOT NULL,
    "salePrice" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "price_history_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "inventory_items" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "variantId" INTEGER NOT NULL,
    "imei" TEXT,
    "purchasePrice" REAL NOT NULL,
    "salePrice" REAL,
    "profit" REAL,
    "status" TEXT NOT NULL DEFAULT 'IN_STOCK',
    "warrantyMonths" INTEGER,
    "soldAt" DATETIME,
    "customerId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "inventory_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_items_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_items_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fromShopId" INTEGER NOT NULL,
    "toShopId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_transfers_fromShopId_fkey" FOREIGN KEY ("fromShopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_transfers_toShopId_fkey" FOREIGN KEY ("toShopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_transfer_lines" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "transferId" INTEGER NOT NULL,
    "inventoryItemId" INTEGER,
    "accessoryProductId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "variantId" INTEGER,
    CONSTRAINT "stock_transfer_lines_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "stock_transfers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sales" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "createdById" INTEGER,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "paidAmount" REAL NOT NULL DEFAULT 0,
    "dueAmount" REAL NOT NULL DEFAULT 0,
    "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sales_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "sales_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "sales_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sale_lines" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "saleId" INTEGER NOT NULL,
    "variantId" INTEGER NOT NULL,
    "inventoryId" INTEGER,
    "salePrice" REAL NOT NULL,
    "costPrice" REAL NOT NULL,
    "isReturned" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "sale_lines_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "sale_lines_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "sale_lines_inventoryId_fkey" FOREIGN KEY ("inventoryId") REFERENCES "inventory_items" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sale_returns" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "saleLineId" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sale_returns_saleLineId_fkey" FOREIGN KEY ("saleLineId") REFERENCES "sale_lines" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "exchange_items" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "saleId" INTEGER NOT NULL,
    "model" TEXT NOT NULL,
    "imei" TEXT,
    "condition" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EXCHANGE_STOCK',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "exchange_items_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exchange_items_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "dealer_returns" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dealerId" INTEGER NOT NULL,
    "saleId" INTEGER,
    "imei" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "resolution" TEXT NOT NULL DEFAULT 'PENDING',
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "shopId" INTEGER NOT NULL,
    CONSTRAINT "dealer_returns_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "customers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "dealer_returns_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "dealer_returns_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "repair_jobs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "deviceModel" TEXT NOT NULL,
    "imei" TEXT,
    "problemDescription" TEXT NOT NULL,
    "accessoriesReceived" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "technicianId" INTEGER,
    "assignedAt" DATETIME,
    "serviceCharges" REAL NOT NULL DEFAULT 0,
    "partsCost" REAL NOT NULL DEFAULT 0,
    "totalCost" REAL NOT NULL DEFAULT 0,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "deliveredAt" DATETIME,
    CONSTRAINT "repair_jobs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "repair_jobs_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "warranties" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "imei" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "saleDate" DATETIME NOT NULL,
    "warrantyMonths" INTEGER NOT NULL DEFAULT 12,
    "expiryDate" DATETIME NOT NULL,
    CONSTRAINT "warranties_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "warranties_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "warranty_claims" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "imei" TEXT NOT NULL,
    "issueDescription" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "warranty_claims_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "accessory_products" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "barcode" TEXT,
    "purchasePrice" REAL NOT NULL,
    "salePrice" REAL NOT NULL,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "lowStockAlert" INTEGER NOT NULL DEFAULT 3,
    "suggestedForBrands" JSONB,
    CONSTRAINT "accessory_products_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "accessory_products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "accessory_bundles" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "bundlePrice" REAL NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "accessory_bundles_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "accessory_bundle_items" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bundleId" INTEGER NOT NULL,
    "accessoryProductId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "accessory_bundle_items_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "accessory_bundles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "accessory_bundle_items_accessoryProductId_fkey" FOREIGN KEY ("accessoryProductId") REFERENCES "accessory_products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "accessory_sale_lines" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "saleId" INTEGER NOT NULL,
    "accessoryProductId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "salePrice" REAL NOT NULL,
    "costPrice" REAL NOT NULL,
    CONSTRAINT "accessory_sale_lines_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "accessory_sale_lines_accessoryProductId_fkey" FOREIGN KEY ("accessoryProductId") REFERENCES "accessory_products" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shopId" INTEGER NOT NULL,
    "supplierId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "paidAmount" REAL NOT NULL DEFAULT 0,
    "dueAmount" REAL NOT NULL DEFAULT 0,
    "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "purchases_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "purchases_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "purchase_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseId" TEXT NOT NULL,
    "variantId" INTEGER NOT NULL,
    "purchasePrice" REAL NOT NULL,
    "quantity" INTEGER NOT NULL,
    "condition" TEXT NOT NULL DEFAULT 'New',
    "warrantyDays" INTEGER NOT NULL DEFAULT 0,
    "boxStatus" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "purchase_items_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "purchases" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "purchase_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "imeis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseItemId" TEXT NOT NULL,
    "imei" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "imeis_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "purchase_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "balance" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "accounts_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "account_transactions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accountId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "account_transactions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "action" TEXT NOT NULL,
    "tableName" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "oldData" JSONB,
    "newData" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ai_system_reports" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "accounting_periods" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "accounting_periods_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shopId" INTEGER NOT NULL,
    "partyType" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT,
    "debit" REAL NOT NULL DEFAULT 0,
    "credit" REAL NOT NULL DEFAULT 0,
    "balance" REAL NOT NULL,
    "referenceId" TEXT,
    "reversalOfId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ledger_entries_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "used_phone_sellers" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "fatherName" TEXT,
    "phone" TEXT NOT NULL,
    "cnic" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "customerPhoto" TEXT,
    "cnicPhoto" TEXT,
    "signature" TEXT,
    "shopId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "used_phone_sellers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "used_phones" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "storage" TEXT,
    "color" TEXT,
    "imei1" TEXT NOT NULL,
    "imei2" TEXT,
    "batteryHealth" TEXT,
    "condition" TEXT NOT NULL,
    "purchasePrice" REAL NOT NULL,
    "expectedSalePrice" REAL NOT NULL,
    "purchasedById" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDING_TEST',
    "sellerId" INTEGER,
    "supplierCustomerId" INTEGER,
    "purchaseType" TEXT NOT NULL DEFAULT 'DIRECT_PURCHASE',
    "assignedTechnician" INTEGER,
    "testResults" JSONB,
    "notes" TEXT,
    "shopId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "soldAt" DATETIME,
    "salePrice" REAL,
    "profit" REAL,
    "saleId" INTEGER,
    "exchangeSaleId" INTEGER,
    "testedAt" DATETIME,
    CONSTRAINT "used_phones_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "used_phones_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "used_phone_sellers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "used_phones_supplierCustomerId_fkey" FOREIGN KEY ("supplierCustomerId") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "used_phones_assignedTechnician_fkey" FOREIGN KEY ("assignedTechnician") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "used_phones_purchasedById_fkey" FOREIGN KEY ("purchasedById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "imei_histories" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "imei" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "shopId" INTEGER NOT NULL,
    CONSTRAINT "imei_histories_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "blacklisted_imeis" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "imei" TEXT NOT NULL,
    "reason" TEXT DEFAULT 'Reported stolen',
    "shopId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "blacklisted_imeis_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "zakat_payments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "date" DATETIME NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "zakat_payments_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "charity_transactions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "date" DATETIME NOT NULL,
    "category" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "charity_transactions_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "lucky_campaigns" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shopId" INTEGER NOT NULL,
    "shopIds" JSONB,
    "name" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "prizeValue" REAL NOT NULL,
    "minimumInvoiceAmount" REAL NOT NULL,
    "eligibleProducts" JSONB NOT NULL,
    "fundPerSale" REAL NOT NULL,
    "drawType" TEXT NOT NULL DEFAULT 'BALL_MACHINE',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lucky_campaigns_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "lucky_tokens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "campaignId" TEXT NOT NULL,
    "tokenNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lucky_tokens_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "lucky_campaigns" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "lucky_prizes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "campaignId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "value" REAL NOT NULL,
    CONSTRAINT "lucky_prizes_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "lucky_campaigns" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "lucky_winners" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "campaignId" TEXT NOT NULL,
    "tokenNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "prizeName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lucky_winners_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "lucky_campaigns" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sync_queue" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "syncedAt" DATETIME
);

-- CreateTable
CREATE TABLE "sync_metadata" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopId" INTEGER NOT NULL,
    "deviceId" TEXT,
    "lastPushAt" DATETIME,
    "lastPullAt" DATETIME,
    "lastSeq" BIGINT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "shop_accounts_email_idx" ON "shop_accounts"("email");

-- CreateIndex
CREATE INDEX "shop_accounts_status_idx" ON "shop_accounts"("status");

-- CreateIndex
CREATE UNIQUE INDEX "licenses_licenseKey_key" ON "licenses"("licenseKey");

-- CreateIndex
CREATE INDEX "licenses_shopId_idx" ON "licenses"("shopId");

-- CreateIndex
CREATE INDEX "licenses_status_idx" ON "licenses"("status");

-- CreateIndex
CREATE INDEX "subscriptions_accountId_idx" ON "subscriptions"("accountId");

-- CreateIndex
CREATE INDEX "subscriptions_status_idx" ON "subscriptions"("status");

-- CreateIndex
CREATE INDEX "system_recovery_log_repairDate_idx" ON "system_recovery_log"("repairDate");

-- CreateIndex
CREATE INDEX "shops_accountId_idx" ON "shops"("accountId");

-- CreateIndex
CREATE INDEX "shops_ownerId_idx" ON "shops"("ownerId");

-- CreateIndex
CREATE INDEX "shop_notifications_shopId_idx" ON "shop_notifications"("shopId");

-- CreateIndex
CREATE INDEX "shop_notifications_createdAt_idx" ON "shop_notifications"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "features_code_key" ON "features"("code");

-- CreateIndex
CREATE INDEX "shop_features_shopId_idx" ON "shop_features"("shopId");

-- CreateIndex
CREATE INDEX "shop_features_featureId_idx" ON "shop_features"("featureId");

-- CreateIndex
CREATE UNIQUE INDEX "shop_features_shopId_featureId_key" ON "shop_features"("shopId", "featureId");

-- CreateIndex
CREATE INDEX "khata_customers_shopId_idx" ON "khata_customers"("shopId");

-- CreateIndex
CREATE INDEX "khata_customers_shopId_name_idx" ON "khata_customers"("shopId", "name");

-- CreateIndex
CREATE INDEX "khata_customers_shopId_phone_idx" ON "khata_customers"("shopId", "phone");

-- CreateIndex
CREATE INDEX "khata_transactions_customerId_idx" ON "khata_transactions"("customerId");

-- CreateIndex
CREATE INDEX "khata_transactions_createdAt_idx" ON "khata_transactions"("createdAt");

-- CreateIndex
CREATE INDEX "system_settings_shopId_idx" ON "system_settings"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_shopId_key_key" ON "system_settings"("shopId", "key");

-- CreateIndex
CREATE INDEX "approval_requests_shopId_status_idx" ON "approval_requests"("shopId", "status");

-- CreateIndex
CREATE INDEX "approval_requests_staffId_status_createdAt_idx" ON "approval_requests"("staffId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "dealer_reminders_shopId_dealerId_idx" ON "dealer_reminders"("shopId", "dealerId");

-- CreateIndex
CREATE INDEX "dealer_reminders_createdAt_idx" ON "dealer_reminders"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "activity_logs_userId_idx" ON "activity_logs"("userId");

-- CreateIndex
CREATE INDEX "activity_logs_shopId_idx" ON "activity_logs"("shopId");

-- CreateIndex
CREATE INDEX "activity_logs_createdAt_idx" ON "activity_logs"("createdAt");

-- CreateIndex
CREATE INDEX "staff_attendance_userId_idx" ON "staff_attendance"("userId");

-- CreateIndex
CREATE INDEX "staff_attendance_shopId_idx" ON "staff_attendance"("shopId");

-- CreateIndex
CREATE INDEX "staff_attendance_date_idx" ON "staff_attendance"("date");

-- CreateIndex
CREATE INDEX "staff_cash_drawers_shopId_idx" ON "staff_cash_drawers"("shopId");

-- CreateIndex
CREATE INDEX "staff_cash_drawers_date_idx" ON "staff_cash_drawers"("date");

-- CreateIndex
CREATE UNIQUE INDEX "staff_cash_drawers_userId_shopId_date_key" ON "staff_cash_drawers"("userId", "shopId", "date");

-- CreateIndex
CREATE INDEX "stock_audit_tasks_shopId_idx" ON "stock_audit_tasks"("shopId");

-- CreateIndex
CREATE INDEX "stock_audit_tasks_staffId_idx" ON "stock_audit_tasks"("staffId");

-- CreateIndex
CREATE INDEX "stock_audit_tasks_date_idx" ON "stock_audit_tasks"("date");

-- CreateIndex
CREATE INDEX "stock_audit_tasks_status_idx" ON "stock_audit_tasks"("status");

-- CreateIndex
CREATE INDEX "staff_tasks_shopId_idx" ON "staff_tasks"("shopId");

-- CreateIndex
CREATE INDEX "staff_tasks_staffId_idx" ON "staff_tasks"("staffId");

-- CreateIndex
CREATE INDEX "staff_tasks_status_idx" ON "staff_tasks"("status");

-- CreateIndex
CREATE INDEX "staff_breaks_staffId_idx" ON "staff_breaks"("staffId");

-- CreateIndex
CREATE INDEX "staff_breaks_shopId_idx" ON "staff_breaks"("shopId");

-- CreateIndex
CREATE INDEX "staff_breaks_breakStart_idx" ON "staff_breaks"("breakStart");

-- CreateIndex
CREATE INDEX "staff_devices_staffId_idx" ON "staff_devices"("staffId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_devices_staffId_deviceId_key" ON "staff_devices"("staffId", "deviceId");

-- CreateIndex
CREATE INDEX "staff_device_presence_shopId_lastActiveAt_idx" ON "staff_device_presence"("shopId", "lastActiveAt");

-- CreateIndex
CREATE UNIQUE INDEX "staff_device_presence_userId_deviceId_key" ON "staff_device_presence"("userId", "deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_fcm_tokens_token_key" ON "staff_fcm_tokens"("token");

-- CreateIndex
CREATE INDEX "staff_fcm_tokens_userId_idx" ON "staff_fcm_tokens"("userId");

-- CreateIndex
CREATE INDEX "staff_fcm_tokens_shopId_idx" ON "staff_fcm_tokens"("shopId");

-- CreateIndex
CREATE INDEX "staff_notifications_staffId_idx" ON "staff_notifications"("staffId");

-- CreateIndex
CREATE INDEX "staff_notifications_read_idx" ON "staff_notifications"("read");

-- CreateIndex
CREATE INDEX "staff_notifications_createdAt_idx" ON "staff_notifications"("createdAt");

-- CreateIndex
CREATE INDEX "staff_messages_senderId_idx" ON "staff_messages"("senderId");

-- CreateIndex
CREATE INDEX "staff_messages_receiverId_idx" ON "staff_messages"("receiverId");

-- CreateIndex
CREATE INDEX "staff_messages_createdAt_idx" ON "staff_messages"("createdAt");

-- CreateIndex
CREATE INDEX "staff_penalties_staffId_idx" ON "staff_penalties"("staffId");

-- CreateIndex
CREATE INDEX "staff_penalties_date_idx" ON "staff_penalties"("date");

-- CreateIndex
CREATE INDEX "staff_commissions_staffId_idx" ON "staff_commissions"("staffId");

-- CreateIndex
CREATE INDEX "staff_commissions_saleId_idx" ON "staff_commissions"("saleId");

-- CreateIndex
CREATE INDEX "staff_commissions_createdAt_idx" ON "staff_commissions"("createdAt");

-- CreateIndex
CREATE INDEX "stock_audit_items_auditTaskId_idx" ON "stock_audit_items"("auditTaskId");

-- CreateIndex
CREATE INDEX "stock_audit_items_variantId_idx" ON "stock_audit_items"("variantId");

-- CreateIndex
CREATE INDEX "stock_audit_imei_issues_auditItemId_idx" ON "stock_audit_imei_issues"("auditItemId");

-- CreateIndex
CREATE INDEX "stock_audit_records_shopId_idx" ON "stock_audit_records"("shopId");

-- CreateIndex
CREATE INDEX "stock_audit_records_createdAt_idx" ON "stock_audit_records"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "chart_of_accounts_shopId_code_key" ON "chart_of_accounts"("shopId", "code");

-- CreateIndex
CREATE INDEX "suppliers_shopId_name_idx" ON "suppliers"("shopId", "name");

-- CreateIndex
CREATE INDEX "customers_shopId_phone_idx" ON "customers"("shopId", "phone");

-- CreateIndex
CREATE INDEX "customers_shopId_name_idx" ON "customers"("shopId", "name");

-- CreateIndex
CREATE INDEX "dealer_ledgers_dealerId_idx" ON "dealer_ledgers"("dealerId");

-- CreateIndex
CREATE INDEX "dealer_ledgers_shopId_idx" ON "dealer_ledgers"("shopId");

-- CreateIndex
CREATE INDEX "dealer_ledgers_date_idx" ON "dealer_ledgers"("date");

-- CreateIndex
CREATE INDEX "ledgers_entityType_entityId_idx" ON "ledgers"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "ledgers_shopId_idx" ON "ledgers"("shopId");

-- CreateIndex
CREATE INDEX "ledgers_date_idx" ON "ledgers"("date");

-- CreateIndex
CREATE UNIQUE INDEX "brands_shopId_name_key" ON "brands"("shopId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "categories_shopId_name_key" ON "categories"("shopId", "name");

-- CreateIndex
CREATE INDEX "products_shopId_name_idx" ON "products"("shopId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_productId_sku_key" ON "product_variants"("productId", "sku");

-- CreateIndex
CREATE INDEX "inventory_items_status_idx" ON "inventory_items"("status");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_items_shopId_imei_key" ON "inventory_items"("shopId", "imei");

-- CreateIndex
CREATE INDEX "stock_transfers_fromShopId_idx" ON "stock_transfers"("fromShopId");

-- CreateIndex
CREATE INDEX "stock_transfers_toShopId_idx" ON "stock_transfers"("toShopId");

-- CreateIndex
CREATE INDEX "stock_transfers_createdAt_idx" ON "stock_transfers"("createdAt");

-- CreateIndex
CREATE INDEX "stock_transfer_lines_transferId_idx" ON "stock_transfer_lines"("transferId");

-- CreateIndex
CREATE INDEX "sales_customerId_idx" ON "sales"("customerId");

-- CreateIndex
CREATE INDEX "sales_createdById_idx" ON "sales"("createdById");

-- CreateIndex
CREATE INDEX "sales_date_idx" ON "sales"("date");

-- CreateIndex
CREATE INDEX "sales_dueAmount_idx" ON "sales"("dueAmount");

-- CreateIndex
CREATE UNIQUE INDEX "sales_shopId_invoiceNo_key" ON "sales"("shopId", "invoiceNo");

-- CreateIndex
CREATE INDEX "sale_lines_variantId_idx" ON "sale_lines"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_returns_saleLineId_key" ON "sale_returns"("saleLineId");

-- CreateIndex
CREATE UNIQUE INDEX "exchange_items_saleId_key" ON "exchange_items"("saleId");

-- CreateIndex
CREATE INDEX "dealer_returns_dealerId_idx" ON "dealer_returns"("dealerId");

-- CreateIndex
CREATE INDEX "dealer_returns_shopId_idx" ON "dealer_returns"("shopId");

-- CreateIndex
CREATE INDEX "repair_jobs_shopId_idx" ON "repair_jobs"("shopId");

-- CreateIndex
CREATE INDEX "repair_jobs_status_idx" ON "repair_jobs"("status");

-- CreateIndex
CREATE INDEX "repair_jobs_technicianId_idx" ON "repair_jobs"("technicianId");

-- CreateIndex
CREATE INDEX "repair_jobs_receivedAt_idx" ON "repair_jobs"("receivedAt");

-- CreateIndex
CREATE INDEX "warranties_shopId_idx" ON "warranties"("shopId");

-- CreateIndex
CREATE INDEX "warranties_customerId_idx" ON "warranties"("customerId");

-- CreateIndex
CREATE INDEX "warranties_expiryDate_idx" ON "warranties"("expiryDate");

-- CreateIndex
CREATE UNIQUE INDEX "warranties_shopId_imei_key" ON "warranties"("shopId", "imei");

-- CreateIndex
CREATE INDEX "warranty_claims_shopId_idx" ON "warranty_claims"("shopId");

-- CreateIndex
CREATE INDEX "warranty_claims_imei_idx" ON "warranty_claims"("imei");

-- CreateIndex
CREATE INDEX "accessory_products_shopId_idx" ON "accessory_products"("shopId");

-- CreateIndex
CREATE INDEX "accessory_products_categoryId_idx" ON "accessory_products"("categoryId");

-- CreateIndex
CREATE INDEX "accessory_bundles_shopId_idx" ON "accessory_bundles"("shopId");

-- CreateIndex
CREATE INDEX "accessory_bundle_items_bundleId_idx" ON "accessory_bundle_items"("bundleId");

-- CreateIndex
CREATE UNIQUE INDEX "accessory_bundle_items_bundleId_accessoryProductId_key" ON "accessory_bundle_items"("bundleId", "accessoryProductId");

-- CreateIndex
CREATE INDEX "accessory_sale_lines_saleId_idx" ON "accessory_sale_lines"("saleId");

-- CreateIndex
CREATE INDEX "accessory_sale_lines_accessoryProductId_idx" ON "accessory_sale_lines"("accessoryProductId");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_shopId_invoiceNumber_key" ON "purchases"("shopId", "invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "imeis_imei_key" ON "imeis"("imei");

-- CreateIndex
CREATE INDEX "ai_system_reports_type_idx" ON "ai_system_reports"("type");

-- CreateIndex
CREATE INDEX "ai_system_reports_severity_idx" ON "ai_system_reports"("severity");

-- CreateIndex
CREATE INDEX "ai_system_reports_createdAt_idx" ON "ai_system_reports"("createdAt");

-- CreateIndex
CREATE INDEX "used_phone_sellers_shopId_idx" ON "used_phone_sellers"("shopId");

-- CreateIndex
CREATE INDEX "used_phone_sellers_cnic_idx" ON "used_phone_sellers"("cnic");

-- CreateIndex
CREATE INDEX "used_phones_shopId_idx" ON "used_phones"("shopId");

-- CreateIndex
CREATE INDEX "used_phones_status_idx" ON "used_phones"("status");

-- CreateIndex
CREATE INDEX "used_phones_brand_idx" ON "used_phones"("brand");

-- CreateIndex
CREATE INDEX "used_phones_imei1_idx" ON "used_phones"("imei1");

-- CreateIndex
CREATE INDEX "used_phones_assignedTechnician_idx" ON "used_phones"("assignedTechnician");

-- CreateIndex
CREATE UNIQUE INDEX "used_phones_shopId_imei1_key" ON "used_phones"("shopId", "imei1");

-- CreateIndex
CREATE INDEX "imei_histories_imei_idx" ON "imei_histories"("imei");

-- CreateIndex
CREATE INDEX "imei_histories_shopId_idx" ON "imei_histories"("shopId");

-- CreateIndex
CREATE INDEX "imei_histories_date_idx" ON "imei_histories"("date");

-- CreateIndex
CREATE UNIQUE INDEX "blacklisted_imeis_imei_key" ON "blacklisted_imeis"("imei");

-- CreateIndex
CREATE INDEX "blacklisted_imeis_imei_idx" ON "blacklisted_imeis"("imei");

-- CreateIndex
CREATE INDEX "zakat_payments_shopId_idx" ON "zakat_payments"("shopId");

-- CreateIndex
CREATE INDEX "zakat_payments_date_idx" ON "zakat_payments"("date");

-- CreateIndex
CREATE INDEX "charity_transactions_shopId_idx" ON "charity_transactions"("shopId");

-- CreateIndex
CREATE INDEX "charity_transactions_date_idx" ON "charity_transactions"("date");

-- CreateIndex
CREATE INDEX "charity_transactions_category_idx" ON "charity_transactions"("category");

-- CreateIndex
CREATE INDEX "lucky_campaigns_shopId_idx" ON "lucky_campaigns"("shopId");

-- CreateIndex
CREATE INDEX "lucky_campaigns_shopId_status_idx" ON "lucky_campaigns"("shopId", "status");

-- CreateIndex
CREATE INDEX "lucky_tokens_campaignId_idx" ON "lucky_tokens"("campaignId");

-- CreateIndex
CREATE INDEX "lucky_tokens_invoiceId_idx" ON "lucky_tokens"("invoiceId");

-- CreateIndex
CREATE INDEX "lucky_tokens_campaignId_status_idx" ON "lucky_tokens"("campaignId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "lucky_tokens_campaignId_tokenNumber_key" ON "lucky_tokens"("campaignId", "tokenNumber");

-- CreateIndex
CREATE INDEX "lucky_prizes_campaignId_idx" ON "lucky_prizes"("campaignId");

-- CreateIndex
CREATE INDEX "lucky_winners_campaignId_idx" ON "lucky_winners"("campaignId");

-- CreateIndex
CREATE INDEX "sync_queue_shopId_idx" ON "sync_queue"("shopId");

-- CreateIndex
CREATE INDEX "sync_queue_shopId_syncedAt_idx" ON "sync_queue"("shopId", "syncedAt");

-- CreateIndex
CREATE UNIQUE INDEX "sync_metadata_shopId_key" ON "sync_metadata"("shopId");
