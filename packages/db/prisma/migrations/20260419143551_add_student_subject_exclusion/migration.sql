-- CreateTable
CREATE TABLE "StudentSubjectExclusion" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentSubjectExclusion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentSubjectExclusion_studentId_subjectId_key" ON "StudentSubjectExclusion"("studentId", "subjectId");

-- AddForeignKey
ALTER TABLE "StudentSubjectExclusion" ADD CONSTRAINT "StudentSubjectExclusion_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentSubjectExclusion" ADD CONSTRAINT "StudentSubjectExclusion_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
