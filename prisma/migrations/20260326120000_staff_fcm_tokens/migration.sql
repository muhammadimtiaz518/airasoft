-- Firebase Cloud Messaging device tokens for staff PWA
CREATE TABLE IF NOT EXISTS "staff_fcm_tokens" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_fcm_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "staff_fcm_tokens_token_key" ON "staff_fcm_tokens"("token");
CREATE INDEX IF NOT EXISTS "staff_fcm_tokens_userId_idx" ON "staff_fcm_tokens"("userId");
CREATE INDEX IF NOT EXISTS "staff_fcm_tokens_shopId_idx" ON "staff_fcm_tokens"("shopId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_fcm_tokens_userId_fkey') THEN
    ALTER TABLE "staff_fcm_tokens"
      ADD CONSTRAINT "staff_fcm_tokens_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_fcm_tokens_shopId_fkey') THEN
    ALTER TABLE "staff_fcm_tokens"
      ADD CONSTRAINT "staff_fcm_tokens_shopId_fkey"
      FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
