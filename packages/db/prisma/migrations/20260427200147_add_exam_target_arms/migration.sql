-- AlterTable
ALTER TABLE "Exam" ADD COLUMN     "targetArmIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
