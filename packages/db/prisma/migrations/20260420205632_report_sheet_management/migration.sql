-- CreateTable
CREATE TABLE "ReportSheetSession" (
    "id" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "classArmId" TEXT,
    "termId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "daysOpened" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReportSheetSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentReportData" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "daysPresent" INTEGER,
    "psyNeatness" INTEGER,
    "psyPoliteness" INTEGER,
    "psyPunctuality" INTEGER,
    "psyCreativity" INTEGER,
    "psySports" INTEGER,
    "psyHandwriting" INTEGER,
    "psyVerbalFluency" INTEGER,
    "affAttentiveness" INTEGER,
    "affHonesty" INTEGER,
    "affCooperation" INTEGER,
    "affPerseverance" INTEGER,
    "clubs" TEXT[],
    "prefectRoles" TEXT[],
    "classPosition" TEXT,
    "teacherComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentReportData_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolClub" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchoolClub_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrefectPosition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrefectPosition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassPositionTitle" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassPositionTitle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReportSheetSession_classId_classArmId_termId_sessionId_scho_key" ON "ReportSheetSession"("classId", "classArmId", "termId", "sessionId", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentReportData_studentId_termId_sessionId_key" ON "StudentReportData"("studentId", "termId", "sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolClub_name_schoolId_key" ON "SchoolClub"("name", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "PrefectPosition_name_schoolId_key" ON "PrefectPosition"("name", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassPositionTitle_name_schoolId_key" ON "ClassPositionTitle"("name", "schoolId");

-- AddForeignKey
ALTER TABLE "ReportSheetSession" ADD CONSTRAINT "ReportSheetSession_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportSheetSession" ADD CONSTRAINT "ReportSheetSession_classArmId_fkey" FOREIGN KEY ("classArmId") REFERENCES "ClassArm"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportSheetSession" ADD CONSTRAINT "ReportSheetSession_termId_fkey" FOREIGN KEY ("termId") REFERENCES "AcademicTerm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportSheetSession" ADD CONSTRAINT "ReportSheetSession_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AcademicSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportSheetSession" ADD CONSTRAINT "ReportSheetSession_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentReportData" ADD CONSTRAINT "StudentReportData_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentReportData" ADD CONSTRAINT "StudentReportData_termId_fkey" FOREIGN KEY ("termId") REFERENCES "AcademicTerm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentReportData" ADD CONSTRAINT "StudentReportData_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AcademicSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentReportData" ADD CONSTRAINT "StudentReportData_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolClub" ADD CONSTRAINT "SchoolClub_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrefectPosition" ADD CONSTRAINT "PrefectPosition_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassPositionTitle" ADD CONSTRAINT "ClassPositionTitle_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
