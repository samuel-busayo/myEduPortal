-- Assessment Management: Add assessmentType and allowFileUpload to Exam
-- Add questionType and filePrompt to Question
-- Add openAnswer, fileUploadUrl, fileUploadName to ExamAnswer

ALTER TABLE "Exam" ADD COLUMN IF NOT EXISTS "assessmentType" TEXT NOT NULL DEFAULT 'CBT';
ALTER TABLE "Exam" ADD COLUMN IF NOT EXISTS "allowFileUpload" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "questionType" TEXT NOT NULL DEFAULT 'MCQ';
ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "filePrompt" TEXT;

ALTER TABLE "ExamAnswer" ADD COLUMN IF NOT EXISTS "openAnswer" TEXT;
ALTER TABLE "ExamAnswer" ADD COLUMN IF NOT EXISTS "fileUploadUrl" TEXT;
ALTER TABLE "ExamAnswer" ADD COLUMN IF NOT EXISTS "fileUploadName" TEXT;