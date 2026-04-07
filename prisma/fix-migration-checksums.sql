-- Re-sync _prisma_migrations.checksum with current migration files (SHA-256 of migration.sql).
-- Run after legitimately editing migrations that were already applied: `npx prisma db execute --file prisma/fix-migration-checksums.sql`
-- Regenerate with: shasum -a 256 prisma/migrations/<name>/migration.sql

UPDATE "_prisma_migrations" SET "checksum" = 'aaa61332a98f2ac1d2d6c3fb947506c652742565e91435331a674cb0024304da' WHERE "migration_name" = '20260314000000_license_activated';
UPDATE "_prisma_migrations" SET "checksum" = '5c8d2cabb8b65fdc7fa70b09ee9809286ddd5043f1aa5d90de20f704269d5fb6' WHERE "migration_name" = '20260326120000_staff_fcm_tokens';
UPDATE "_prisma_migrations" SET "checksum" = '0eab76c34b60734c4655f0321c09c8f5977e1379ecc1217a3e139eb9fdfabd49' WHERE "migration_name" = '20260326183000_add_plain_password_to_users';
UPDATE "_prisma_migrations" SET "checksum" = '1fb610a03655a8dae94b32cbbc59b98814669c7badd1aee42698d087d5f32682' WHERE "migration_name" = '20260326194000_shop_push_control';
UPDATE "_prisma_migrations" SET "checksum" = '51480eed1725d04db81720a4d8fed4810548b26d971febaca7f3beac98ec26d6' WHERE "migration_name" = '20260327120000_shop_is_demo';
