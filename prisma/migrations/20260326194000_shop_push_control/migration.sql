-- Shop push / admin notifications (PostgreSQL)
CREATE TABLE IF NOT EXISTS "shop_notifications" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "shop_notifications_shopId_idx" ON "shop_notifications"("shopId");
CREATE INDEX IF NOT EXISTS "shop_notifications_createdAt_idx" ON "shop_notifications"("createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'shop_notifications_shopId_fkey'
  ) THEN
    ALTER TABLE "shop_notifications"
      ADD CONSTRAINT "shop_notifications_shopId_fkey"
      FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
