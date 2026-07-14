-- AlterEnum: only add 'PARENT' if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type typ INNER JOIN pg_enum enu ON typ.oid = enu.enumtypid WHERE typ.typname = 'Role' AND enu.enumlabel = 'PARENT') THEN
        ALTER TYPE "Role" ADD VALUE 'PARENT';
    END IF;
END
$$;

-- AlterTable: only add 'parentId' if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='StudentProfile' AND column_name='parentId') THEN
        ALTER TABLE "StudentProfile" ADD COLUMN "parentId" TEXT;
    END IF;
END
$$;

-- CreateTable: ParentProfile
CREATE TABLE IF NOT EXISTS "ParentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ParentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ParentProfile_userId_key" ON "ParentProfile"("userId");

-- AddForeignKey: StudentProfile_parentId_fkey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name='StudentProfile_parentId_fkey') THEN
        ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END
$$;

-- AddForeignKey: ParentProfile_userId_fkey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name='ParentProfile_userId_fkey') THEN
        ALTER TABLE "ParentProfile" ADD CONSTRAINT "ParentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$$;

-- AddForeignKey: ParentProfile_schoolId_fkey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name='ParentProfile_schoolId_fkey') THEN
        ALTER TABLE "ParentProfile" ADD CONSTRAINT "ParentProfile_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$$;
