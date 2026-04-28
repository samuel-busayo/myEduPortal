-- CreateEnum
CREATE TYPE "SubmissionMethod" AS ENUM ('NORMAL', 'APP_EXIT', 'TIMEOUT');

-- AlterTable
ALTER TABLE "ExamSubmission" ADD COLUMN     "submissionMethod" "SubmissionMethod" NOT NULL DEFAULT 'NORMAL';
