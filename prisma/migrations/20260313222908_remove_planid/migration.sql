-- Drop planId from licenses (Plans system removed; licenses created from shop form).
-- Wrapped in DO block so migration is a no-op when licenses table or planId column does not exist (e.g. shadow DB).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'licenses' AND column_name = 'planId'
  ) THEN
    ALTER TABLE "licenses" DROP CONSTRAINT IF EXISTS "licenses_planId_fkey";
    DROP INDEX IF EXISTS "licenses_planId_idx";
    ALTER TABLE "licenses" DROP COLUMN "planId";
  END IF;
END $$;
