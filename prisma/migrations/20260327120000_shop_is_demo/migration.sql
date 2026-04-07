-- Demo tenant flag (idempotent if column already exists from db push / manual change)
ALTER TABLE "shops" ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;
