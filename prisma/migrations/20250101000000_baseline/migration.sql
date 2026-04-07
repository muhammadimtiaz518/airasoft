-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PartyType" AS ENUM ('SUPPLIER', 'CUSTOMER', 'DEALER');

-- CreateEnum
CREATE TYPE "LedgerType" AS ENUM ('PURCHASE', 'PAYMENT', 'ADJUSTMENT', 'SALE');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('WALK_IN', 'REGULAR', 'DEALER');

-- CreateEnum
CREATE TYPE "CustomerStatus" AS ENUM ('ACTIVE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "UsedPhoneStatus" AS ENUM ('PENDING_TEST', 'TESTED', 'READY_FOR_SALE', 'NEEDS_REPAIR', 'SOLD');

-- CreateEnum
CREATE TYPE "UsedPhonePurchaseType" AS ENUM ('DIRECT_PURCHASE', 'EXCHANGE', 'CONSIGNMENT');

-- CreateTable
CREATE TABLE "shop_accounts" (
    "id" SERIAL NOT NULL,
    "shopName" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "country" TEXT,
    "city" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "licenses" (
    "id" SERIAL NOT NULL,
    "licenseKey" TEXT NOT NULL,
    "shopId" INTEGER,
    "deviceId" TEXT,
    "activationDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "activated" BOOLEAN NOT NULL DEFAULT false,
    "renewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "licenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_plans" (
    "id" SERIAL NOT NULL,
    "planName" TEXT NOT NULL,
    "shopLimit" INTEGER NOT NULL DEFAULT 1,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "duration" TEXT NOT NULL DEFAULT 'MONTHLY',

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" SERIAL NOT NULL,
    "accountId" INTEGER NOT NULL,
    "planId" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_recovery_log" (
    "id" SERIAL NOT NULL,
    "repairDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adminUserId" INTEGER,
    "shopId" INTEGER,
    "actionPerformed" TEXT NOT NULL,

    CONSTRAINT "system_recovery_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shops" (
    "id" SERIAL NOT NULL,
    "accountId" INTEGER,
    "name" TEXT NOT NULL,
    "ownerId" INTEGER,
    "ownerName" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "city" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "subscriptionStartDate" TIMESTAMP(3),
    "subscriptionEndDate" TIMESTAMP(3),
    "subscriptionStatus" TEXT DEFAULT 'ACTIVE',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_notifications" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "features" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_features" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "featureId" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "khata_customers" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "khata_customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "khata_transactions" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "source" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "khata_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amanats" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "description" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amanats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dealer_reminders" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "dealerId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "message" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'WHATSAPP',
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dealer_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "plain_password" TEXT,
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "role" TEXT NOT NULL DEFAULT 'CASHIER',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "dailySalary" DOUBLE PRECISION,
    "monthlySalary" DOUBLE PRECISION,
    "dailyAllowance" DOUBLE PRECISION,
    "commissionPerSale" DOUBLE PRECISION,
    "faceData" JSONB,
    "staff_feature_permissions" JSONB,
    "staff_pos_permissions" JSONB,
    "shopId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "details" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_attendance" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "loginTime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "logoutTime" TIMESTAMP(3),
    "date" DATE NOT NULL,

    CONSTRAINT "staff_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_cash_drawers" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "openingCash" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "closingCash" DOUBLE PRECISION,
    "cashDifference" DOUBLE PRECISION,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "staff_cash_drawers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_audit_tasks" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "staffId" INTEGER NOT NULL,
    "auditType" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "lock_dashboard" BOOLEAN NOT NULL DEFAULT false,
    "auditedBy" INTEGER,
    "auditedAt" TIMESTAMP(3),
    "issuesFound" INTEGER NOT NULL DEFAULT 0,
    "issuesResolved" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_audit_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_tasks" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "staffId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "dueDate" DATE,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_breaks" (
    "id" SERIAL NOT NULL,
    "staffId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "breakStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "breakEnd" TIMESTAMP(3),
    "breakDurationMinutes" INTEGER,

    CONSTRAINT "staff_breaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_devices" (
    "id" SERIAL NOT NULL,
    "staffId" INTEGER NOT NULL,
    "deviceId" TEXT NOT NULL,
    "deviceName" TEXT,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_fcm_tokens" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_fcm_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_notifications" (
    "id" SERIAL NOT NULL,
    "staffId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_messages" (
    "id" SERIAL NOT NULL,
    "senderId" INTEGER NOT NULL,
    "receiverId" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_penalties" (
    "id" SERIAL NOT NULL,
    "staffId" INTEGER NOT NULL,
    "penaltyReason" TEXT NOT NULL,
    "penaltyAmount" DOUBLE PRECISION NOT NULL,
    "date" DATE NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_penalties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_commissions" (
    "id" SERIAL NOT NULL,
    "staffId" INTEGER NOT NULL,
    "saleId" INTEGER NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "profit" DOUBLE PRECISION NOT NULL,
    "percent" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_commissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_audit_items" (
    "id" SERIAL NOT NULL,
    "auditTaskId" INTEGER NOT NULL,
    "variantId" INTEGER,
    "usedPhoneBrand" TEXT,
    "usedPhoneModel" TEXT,
    "systemStock" INTEGER NOT NULL DEFAULT 0,
    "physicalStock" INTEGER,
    "mismatchDetected" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "stock_audit_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_audit_imei_issues" (
    "id" SERIAL NOT NULL,
    "auditItemId" INTEGER NOT NULL,
    "imei" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_audit_imei_issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_audit_records" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "variantId" INTEGER,
    "model" TEXT NOT NULL,
    "systemQty" INTEGER NOT NULL,
    "physicalQty" INTEGER NOT NULL,
    "missingCount" INTEGER NOT NULL DEFAULT 0,
    "missingImeis" JSONB NOT NULL DEFAULT '[]',
    "reason" TEXT NOT NULL,
    "staffId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_audit_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chart_of_accounts" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "AccountType" NOT NULL,
    "parentId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chart_of_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_entries" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "reference" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_lines" (
    "id" SERIAL NOT NULL,
    "journalEntryId" INTEGER NOT NULL,
    "accountId" INTEGER NOT NULL,
    "debit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "credit" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "journal_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "shopName" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "address" TEXT,
    "city" TEXT,
    "creditLimit" DOUBLE PRECISION,
    "openingBalance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "type" "CustomerType" NOT NULL DEFAULT 'WALK_IN',
    "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dealers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dealers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dealer_ledgers" (
    "id" SERIAL NOT NULL,
    "dealerId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL,
    "debit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "credit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balance" DOUBLE PRECISION NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "shopId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dealer_ledgers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledgers" (
    "id" SERIAL NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL,
    "debit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "credit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balance" DOUBLE PRECISION NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "shopId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledgers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brands" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "productType" TEXT NOT NULL DEFAULT 'imei',
    "brandId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "trackIMEI" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "sku" TEXT NOT NULL,
    "barcode" TEXT,
    "ram" TEXT,
    "storage" TEXT,
    "color" TEXT,
    "defaultPurchasePrice" DOUBLE PRECISION NOT NULL,
    "defaultSalePrice" DOUBLE PRECISION NOT NULL,
    "walkInPrice" DOUBLE PRECISION,
    "dealerPrice" DOUBLE PRECISION,
    "vipDealerPrice" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_history" (
    "id" SERIAL NOT NULL,
    "variantId" INTEGER NOT NULL,
    "purchasePrice" DOUBLE PRECISION NOT NULL,
    "salePrice" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_items" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "variantId" INTEGER NOT NULL,
    "imei" TEXT,
    "purchasePrice" DOUBLE PRECISION NOT NULL,
    "salePrice" DOUBLE PRECISION,
    "profit" DOUBLE PRECISION,
    "status" TEXT NOT NULL DEFAULT 'IN_STOCK',
    "warrantyMonths" INTEGER,
    "soldAt" TIMESTAMP(3),
    "customerId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" SERIAL NOT NULL,
    "fromShopId" INTEGER NOT NULL,
    "toShopId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfer_lines" (
    "id" SERIAL NOT NULL,
    "transferId" INTEGER NOT NULL,
    "inventoryItemId" INTEGER,
    "accessoryProductId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "variantId" INTEGER,

    CONSTRAINT "stock_transfer_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "createdById" INTEGER,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dueAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_lines" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "variantId" INTEGER NOT NULL,
    "inventoryId" INTEGER,
    "salePrice" DOUBLE PRECISION NOT NULL,
    "costPrice" DOUBLE PRECISION NOT NULL,
    "isReturned" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "sale_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_returns" (
    "id" SERIAL NOT NULL,
    "saleLineId" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_returns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange_items" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "saleId" INTEGER NOT NULL,
    "model" TEXT NOT NULL,
    "imei" TEXT,
    "condition" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EXCHANGE_STOCK',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dealer_returns" (
    "id" SERIAL NOT NULL,
    "dealerId" INTEGER NOT NULL,
    "saleId" INTEGER,
    "imei" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "resolution" TEXT NOT NULL DEFAULT 'PENDING',
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "shopId" INTEGER NOT NULL,

    CONSTRAINT "dealer_returns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repair_jobs" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "deviceModel" TEXT NOT NULL,
    "imei" TEXT,
    "problemDescription" TEXT NOT NULL,
    "accessoriesReceived" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "technicianId" INTEGER,
    "assignedAt" TIMESTAMP(3),
    "serviceCharges" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "partsCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),

    CONSTRAINT "repair_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warranties" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "imei" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "saleDate" TIMESTAMP(3) NOT NULL,
    "warrantyMonths" INTEGER NOT NULL DEFAULT 12,
    "expiryDate" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warranties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warranty_claims" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "imei" TEXT NOT NULL,
    "issueDescription" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warranty_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accessory_products" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "barcode" TEXT,
    "purchasePrice" DOUBLE PRECISION NOT NULL,
    "salePrice" DOUBLE PRECISION NOT NULL,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "lowStockAlert" INTEGER NOT NULL DEFAULT 3,
    "suggestedForBrands" JSONB,

    CONSTRAINT "accessory_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accessory_bundles" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "bundlePrice" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "accessory_bundles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accessory_bundle_items" (
    "id" SERIAL NOT NULL,
    "bundleId" INTEGER NOT NULL,
    "accessoryProductId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "accessory_bundle_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accessory_sale_lines" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "accessoryProductId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "salePrice" DOUBLE PRECISION NOT NULL,
    "costPrice" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "accessory_sale_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "supplierId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dueAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_items" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "variantId" INTEGER NOT NULL,
    "purchasePrice" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL,
    "condition" TEXT NOT NULL DEFAULT 'New',
    "warrantyDays" INTEGER NOT NULL DEFAULT 0,
    "boxStatus" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "imeis" (
    "id" TEXT NOT NULL,
    "purchaseItemId" TEXT NOT NULL,
    "imei" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "imeis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_transactions" (
    "id" SERIAL NOT NULL,
    "accountId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "tableName" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "oldData" JSONB,
    "newData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_system_reports" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_system_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounting_periods" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "accounting_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "partyType" "PartyType" NOT NULL,
    "partyId" TEXT NOT NULL,
    "type" "LedgerType" NOT NULL,
    "description" TEXT,
    "debit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "credit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balance" DOUBLE PRECISION NOT NULL,
    "referenceId" TEXT,
    "reversalOfId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "used_phone_sellers" (
    "id" SERIAL NOT NULL,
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
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "used_phone_sellers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "used_phones" (
    "id" SERIAL NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "storage" TEXT,
    "color" TEXT,
    "imei1" TEXT NOT NULL,
    "imei2" TEXT,
    "batteryHealth" TEXT,
    "condition" TEXT NOT NULL,
    "purchasePrice" DOUBLE PRECISION NOT NULL,
    "expectedSalePrice" DOUBLE PRECISION NOT NULL,
    "purchasedById" INTEGER,
    "status" "UsedPhoneStatus" NOT NULL DEFAULT 'PENDING_TEST',
    "sellerId" INTEGER,
    "supplierCustomerId" INTEGER,
    "purchaseType" "UsedPhonePurchaseType" NOT NULL DEFAULT 'DIRECT_PURCHASE',
    "assignedTechnician" INTEGER,
    "testResults" JSONB,
    "notes" TEXT,
    "shopId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "soldAt" TIMESTAMP(3),
    "salePrice" DOUBLE PRECISION,
    "profit" DOUBLE PRECISION,
    "saleId" INTEGER,
    "exchangeSaleId" INTEGER,
    "testedAt" TIMESTAMP(3),

    CONSTRAINT "used_phones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "imei_histories" (
    "id" SERIAL NOT NULL,
    "imei" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "shopId" INTEGER NOT NULL,

    CONSTRAINT "imei_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blacklisted_imeis" (
    "id" SERIAL NOT NULL,
    "imei" TEXT NOT NULL,
    "reason" TEXT DEFAULT 'Reported stolen',
    "shopId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blacklisted_imeis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zakat_payments" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "date" DATE NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zakat_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "charity_transactions" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "date" DATE NOT NULL,
    "category" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "charity_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lucky_campaigns" (
    "id" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "shopIds" JSONB,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "prizeValue" DOUBLE PRECISION NOT NULL,
    "minimumInvoiceAmount" DOUBLE PRECISION NOT NULL,
    "eligibleProducts" JSONB NOT NULL,
    "fundPerSale" DOUBLE PRECISION NOT NULL,
    "drawType" TEXT NOT NULL DEFAULT 'BALL_MACHINE',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lucky_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lucky_tokens" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "tokenNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lucky_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lucky_prizes" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "value" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "lucky_prizes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lucky_winners" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "tokenNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "prizeName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lucky_winners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_queue" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "syncedAt" TIMESTAMP(3),

    CONSTRAINT "sync_queue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_metadata" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "deviceId" TEXT,
    "lastPushAt" TIMESTAMP(3),
    "lastPullAt" TIMESTAMP(3),
    "lastSeq" BIGINT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_metadata_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "description" TEXT NOT NULL,
    "expenseType" TEXT,
    "category" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_closing_reports" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "closingDate" DATE NOT NULL,
    "openingCash" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalSales" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalPurchases" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalExpenses" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "closingCash" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "actualCashInDrawer" DOUBLE PRECISION,
    "cashDifference" DOUBLE PRECISION,
    "dayNote" TEXT,
    "salesBreakdown" JSONB,
    "purchasesBreakdown" JSONB,
    "expensesBreakdown" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_closing_reports_pkey" PRIMARY KEY ("id")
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
CREATE INDEX "khata_transactions_date_idx" ON "khata_transactions"("date");

-- CreateIndex
CREATE INDEX "amanats_shopId_idx" ON "amanats"("shopId");

-- CreateIndex
CREATE INDEX "amanats_status_idx" ON "amanats"("status");

-- CreateIndex
CREATE INDEX "system_settings_shopId_idx" ON "system_settings"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_shopId_key_key" ON "system_settings"("shopId", "key");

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

-- CreateIndex
CREATE INDEX "expenses_shopId_idx" ON "expenses"("shopId");

-- CreateIndex
CREATE INDEX "expenses_shopId_date_idx" ON "expenses"("shopId", "date");

-- CreateIndex
CREATE INDEX "expenses_shopId_expenseType_idx" ON "expenses"("shopId", "expenseType");

-- CreateIndex
CREATE INDEX "daily_closing_reports_shopId_idx" ON "daily_closing_reports"("shopId");

-- CreateIndex
CREATE INDEX "daily_closing_reports_closingDate_idx" ON "daily_closing_reports"("closingDate");

-- CreateIndex
CREATE UNIQUE INDEX "daily_closing_reports_shopId_closingDate_key" ON "daily_closing_reports"("shopId", "closingDate");

-- AddForeignKey
ALTER TABLE "licenses" ADD CONSTRAINT "licenses_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "shop_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shops" ADD CONSTRAINT "shops_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "shop_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shops" ADD CONSTRAINT "shops_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_notifications" ADD CONSTRAINT "shop_notifications_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_features" ADD CONSTRAINT "shop_features_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_features" ADD CONSTRAINT "shop_features_featureId_fkey" FOREIGN KEY ("featureId") REFERENCES "features"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "khata_customers" ADD CONSTRAINT "khata_customers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "khata_transactions" ADD CONSTRAINT "khata_transactions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "khata_customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amanats" ADD CONSTRAINT "amanats_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_reminders" ADD CONSTRAINT "dealer_reminders_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_reminders" ADD CONSTRAINT "dealer_reminders_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_cash_drawers" ADD CONSTRAINT "staff_cash_drawers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_cash_drawers" ADD CONSTRAINT "staff_cash_drawers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_audit_tasks" ADD CONSTRAINT "stock_audit_tasks_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_audit_tasks" ADD CONSTRAINT "stock_audit_tasks_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_breaks" ADD CONSTRAINT "staff_breaks_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_breaks" ADD CONSTRAINT "staff_breaks_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_devices" ADD CONSTRAINT "staff_devices_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_fcm_tokens" ADD CONSTRAINT "staff_fcm_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_fcm_tokens" ADD CONSTRAINT "staff_fcm_tokens_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_notifications" ADD CONSTRAINT "staff_notifications_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_messages" ADD CONSTRAINT "staff_messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_messages" ADD CONSTRAINT "staff_messages_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_penalties" ADD CONSTRAINT "staff_penalties_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_commissions" ADD CONSTRAINT "staff_commissions_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_commissions" ADD CONSTRAINT "staff_commissions_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_audit_items" ADD CONSTRAINT "stock_audit_items_auditTaskId_fkey" FOREIGN KEY ("auditTaskId") REFERENCES "stock_audit_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_audit_items" ADD CONSTRAINT "stock_audit_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_audit_imei_issues" ADD CONSTRAINT "stock_audit_imei_issues_auditItemId_fkey" FOREIGN KEY ("auditItemId") REFERENCES "stock_audit_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_audit_records" ADD CONSTRAINT "stock_audit_records_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_audit_records" ADD CONSTRAINT "stock_audit_records_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chart_of_accounts" ADD CONSTRAINT "chart_of_accounts_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "chart_of_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chart_of_accounts" ADD CONSTRAINT "chart_of_accounts_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "chart_of_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_ledgers" ADD CONSTRAINT "dealer_ledgers_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_ledgers" ADD CONSTRAINT "dealer_ledgers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledgers" ADD CONSTRAINT "ledgers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brands" ADD CONSTRAINT "brands_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_fromShopId_fkey" FOREIGN KEY ("fromShopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_toShopId_fkey" FOREIGN KEY ("toShopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_lines" ADD CONSTRAINT "stock_transfer_lines_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_inventoryId_fkey" FOREIGN KEY ("inventoryId") REFERENCES "inventory_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_returns" ADD CONSTRAINT "sale_returns_saleLineId_fkey" FOREIGN KEY ("saleLineId") REFERENCES "sale_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_items" ADD CONSTRAINT "exchange_items_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_items" ADD CONSTRAINT "exchange_items_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_returns" ADD CONSTRAINT "dealer_returns_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_returns" ADD CONSTRAINT "dealer_returns_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_returns" ADD CONSTRAINT "dealer_returns_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_claims" ADD CONSTRAINT "warranty_claims_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_products" ADD CONSTRAINT "accessory_products_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_products" ADD CONSTRAINT "accessory_products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_bundles" ADD CONSTRAINT "accessory_bundles_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_bundle_items" ADD CONSTRAINT "accessory_bundle_items_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "accessory_bundles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_bundle_items" ADD CONSTRAINT "accessory_bundle_items_accessoryProductId_fkey" FOREIGN KEY ("accessoryProductId") REFERENCES "accessory_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_sale_lines" ADD CONSTRAINT "accessory_sale_lines_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_sale_lines" ADD CONSTRAINT "accessory_sale_lines_accessoryProductId_fkey" FOREIGN KEY ("accessoryProductId") REFERENCES "accessory_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imeis" ADD CONSTRAINT "imeis_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "purchase_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_transactions" ADD CONSTRAINT "account_transactions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "used_phone_sellers" ADD CONSTRAINT "used_phone_sellers_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "used_phones" ADD CONSTRAINT "used_phones_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "used_phones" ADD CONSTRAINT "used_phones_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "used_phone_sellers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "used_phones" ADD CONSTRAINT "used_phones_supplierCustomerId_fkey" FOREIGN KEY ("supplierCustomerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "used_phones" ADD CONSTRAINT "used_phones_assignedTechnician_fkey" FOREIGN KEY ("assignedTechnician") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "used_phones" ADD CONSTRAINT "used_phones_purchasedById_fkey" FOREIGN KEY ("purchasedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imei_histories" ADD CONSTRAINT "imei_histories_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blacklisted_imeis" ADD CONSTRAINT "blacklisted_imeis_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zakat_payments" ADD CONSTRAINT "zakat_payments_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "charity_transactions" ADD CONSTRAINT "charity_transactions_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_campaigns" ADD CONSTRAINT "lucky_campaigns_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_tokens" ADD CONSTRAINT "lucky_tokens_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "lucky_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_prizes" ADD CONSTRAINT "lucky_prizes_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "lucky_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_winners" ADD CONSTRAINT "lucky_winners_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "lucky_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_closing_reports" ADD CONSTRAINT "daily_closing_reports_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
