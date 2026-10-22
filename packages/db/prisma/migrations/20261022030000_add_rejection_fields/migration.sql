-- AlterTable ExamSubmission: add rejection fields
ALTER TABLE "ExamSubmission" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
ALTER TABLE "ExamSubmission" ADD COLUMN IF NOT EXISTS "rejectedAt" TIMESTAMP(3);
ALTER TABLE "ExamSubmission" ADD COLUMN IF NOT EXISTS "rejectedBy" TEXT;
