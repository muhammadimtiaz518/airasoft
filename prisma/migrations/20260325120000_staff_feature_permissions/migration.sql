-- Per-user staff feature flags (POS, discount, price view, etc.)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "staff_feature_permissions" JSONB;
