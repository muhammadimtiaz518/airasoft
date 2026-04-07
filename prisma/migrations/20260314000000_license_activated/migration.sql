-- Licenses table + activated flag (combined so shadow DB validation sees CREATE before ALTER in this migration).
-- Idempotent for DBs that already had `licenses` from db push / legacy SQL.
CREATE TABLE IF NOT EXISTS "licenses" (
    "id" SERIAL NOT NULL,
    "licenseKey" TEXT NOT NULL,
    "shopId" INTEGER,
    "deviceId" TEXT,
    "activationDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "renewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "licenses_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "licenses_licenseKey_key" ON "licenses"("licenseKey");
CREATE INDEX IF NOT EXISTS "licenses_shopId_idx" ON "licenses"("shopId");
CREATE INDEX IF NOT EXISTS "licenses_status_idx" ON "licenses"("status");

ALTER TABLE "licenses" ADD COLUMN IF NOT EXISTS "activated" BOOLEAN NOT NULL DEFAULT false;
UPDATE "licenses" SET "activated" = true WHERE "deviceId" IS NOT NULL;
