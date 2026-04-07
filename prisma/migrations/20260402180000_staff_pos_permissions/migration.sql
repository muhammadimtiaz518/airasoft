-- Per-user POS permissions (offline + sync aware)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "staff_pos_permissions" JSONB;
