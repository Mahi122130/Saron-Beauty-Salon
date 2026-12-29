-- AlterTable
ALTER TABLE "DatabaseInfo" ADD COLUMN     "lastBackupAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "SiteSettings" ADD COLUMN     "keepClientsMonths" INTEGER;
