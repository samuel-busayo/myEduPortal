-- Mark shuffleItems as already applied (it exists in the DB)
-- This was applied manually via db push previously
-- Add the column only if it doesn't exist to avoid errors
DO $$ BEGIN
  ALTER TABLE "Exam" ADD COLUMN "shuffleItems" BOOLEAN NOT NULL DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;
