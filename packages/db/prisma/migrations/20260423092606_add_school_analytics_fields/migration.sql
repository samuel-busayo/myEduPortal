-- AlterTable
ALTER TABLE "School" ADD COLUMN     "email" TEXT,
ADD COLUMN     "suspensionCount" INTEGER NOT NULL DEFAULT 0;
