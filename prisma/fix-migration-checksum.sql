-- Remove the migration record so Prisma can re-apply it and store the new checksum
-- (the migration file was updated to be conditional for shadow DB support).
-- Run once: npx prisma db execute --file prisma/fix-migration-checksum.sql
-- Then run: npx prisma migrate deploy
DELETE FROM "_prisma_migrations"
WHERE migration_name = '20260313222908_remove_planid';
