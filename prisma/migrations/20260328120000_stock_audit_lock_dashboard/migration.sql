-- AlterTable
ALTER TABLE "stock_audit_tasks" ADD COLUMN IF NOT EXISTS "lock_dashboard" BOOLEAN NOT NULL DEFAULT false;
