import JSZip from "jszip";
import { buildCsvDocument, escapeCsvCell } from "@/lib/csv-utils";
import { prisma, withTenantRls } from "@/lib/db";
import { decryptWelfareText } from "@/lib/welfare-crypto";

export { buildCsvDocument, escapeCsvCell };

export interface SchoolPortabilityPayload {
    filename: string;
    zipBuffer: Uint8Array;
    manifest: Record<string, any>;
}

async function collectSchoolArchiveDataset(schoolId: string) {
    const school = await prisma.school.findUnique({
        where: { id: schoolId },
        select: {
            id: true,
            groupId: true,
            campusName: true,
            name: true,
            subdomain: true,
            email: true,
            status: true,
            suspensionReason: true,
            requireAdmin2FA: true,
            deletionRequestedAt: true,
            deletionScheduledFor: true,
            createdAt: true,
            updatedAt: true,
            deletedAt: true,
        },
    });
    if (!school) return null;

    const [
        users,
        adminProfiles,
        teacherProfiles,
        teacherSubjects,
        classTeachers,
        studentProfiles,
        parentProfiles,
        sessions,
        terms,
        classes,
        classArms,
        subjects,
        scores,
        scoreSubmissions,
        subjectExclusions,
        gradingSystems,
        gradeRules,
        reportSettings,
        reportSheetSessions,
        studentReportData,
        studentReportStatuses,
        termlyReportSubmissions,
        mockExams,
        mockScores,
        mockSubmissions,
        commentCategories,
        commentTemplates,
        schoolClubs,
        prefectPositions,
        classPositionTitles,
        promotionRecords,
        exams,
        questions,
        options,
        examSubmissions,
        examAnswers,
        eNotes,
        schoolBills,
        billItems,
        parentMessages,
        parentMessageReads,
        storedAssets,
        parentalConsentEvents,
        auditLogs,
        welfare,
        academicDepartments,
        lessonNoteSettings,
        lessonNoteTemplates,
        lessonNotes,
        lessonNoteReviews,
        lessonNoteRevisions,
    ] = await Promise.all([
        prisma.user.findMany({
            where: { schoolId },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                mustChangePassword: true,
                totpEnabled: true,
                totpVerifiedAt: true,
                createdAt: true,
                updatedAt: true,
            },
        }),
        prisma.adminProfile.findMany({ where: { schoolId } }),
        prisma.teacherProfile.findMany({ where: { schoolId } }),
        prisma.teacherSubject.findMany({ where: { schoolId } }),
        prisma.classTeacher.findMany({ where: { schoolId } }),
        prisma.studentProfile.findMany({ where: { schoolId } }),
        prisma.parentProfile.findMany({ where: { schoolId } }),
        prisma.academicSession.findMany({ where: { schoolId } }),
        prisma.academicTerm.findMany({ where: { schoolId } }),
        prisma.class.findMany({ where: { schoolId } }),
        prisma.classArm.findMany({ where: { schoolId } }),
        prisma.subject.findMany({ where: { schoolId } }),
        prisma.score.findMany({ where: { schoolId } }),
        prisma.scoreSubmission.findMany({ where: { schoolId } }),
        prisma.studentSubjectExclusion.findMany({ where: { schoolId } }),
        prisma.gradingSystem.findMany({ where: { schoolId } }),
        prisma.gradeRule.findMany({ where: { schoolId } }),
        prisma.reportSettings.findMany({ where: { schoolId } }),
        prisma.reportSheetSession.findMany({ where: { schoolId } }),
        prisma.studentReportData.findMany({ where: { schoolId } }),
        prisma.studentReportStatus.findMany({ where: { schoolId } }),
        prisma.termlyReportSubmission.findMany({ where: { schoolId } }),
        prisma.mockExam.findMany({ where: { schoolId } }),
        prisma.mockScore.findMany({ where: { schoolId } }),
        prisma.mockSubmission.findMany({ where: { schoolId } }),
        prisma.commentCategory.findMany({ where: { schoolId } }),
        prisma.commentTemplate.findMany({ where: { schoolId } }),
        prisma.schoolClub.findMany({ where: { schoolId } }),
        prisma.prefectPosition.findMany({ where: { schoolId } }),
        prisma.classPositionTitle.findMany({ where: { schoolId } }),
        prisma.promotionRecord.findMany({ where: { schoolId } }),
        prisma.exam.findMany({ where: { schoolId } }),
        prisma.question.findMany({ where: { schoolId } }),
        prisma.option.findMany({ where: { schoolId } }),
        prisma.examSubmission.findMany({ where: { schoolId } }),
        prisma.examAnswer.findMany({ where: { schoolId } }),
        prisma.eNote.findMany({ where: { schoolId } }),
        prisma.schoolBill.findMany({ where: { schoolId } }),
        prisma.billItem.findMany({ where: { schoolId } }),
        prisma.parentMessage.findMany({ where: { schoolId } }),
        prisma.parentMessageRead.findMany({ where: { schoolId } }),
        prisma.storedAsset.findMany({
            where: { schoolId },
            select: {
                id: true,
                schoolId: true,
                assetScope: true,
                mimeType: true,
                size: true,
                createdAt: true,
            },
        }),
        prisma.parentalConsentEvent.findMany({
            where: { schoolId },
            orderBy: { createdAt: "desc" },
        }),
        prisma.auditLog.findMany({
            where: { schoolId },
            orderBy: { createdAt: "desc" },
            take: 10_000,
        }),
        withTenantRls(schoolId, async (tx) => {
            const [health, notes] = await Promise.all([
                tx.studentHealthRecord.findMany({ where: { schoolId } }),
                tx.studentDisciplinaryNote.findMany({ where: { schoolId } }),
            ]);
            return { health, notes };
        }),
        prisma.academicDepartment.findMany({ where: { schoolId } }),
        prisma.lessonNoteSettings.findMany({ where: { schoolId } }),
        prisma.lessonNoteTemplate.findMany({ where: { schoolId } }),
        prisma.lessonNote.findMany({ where: { schoolId } }),
        prisma.lessonNoteReview.findMany({ where: { schoolId } }),
        prisma.lessonNoteRevision.findMany({ where: { schoolId } }),
    ]);

    const decryptedHealth = welfare.health.map((h) => ({
        id: h.id,
        studentId: h.studentId,
        schoolId: h.schoolId,
        bloodGroup: h.bloodGroup,
        genotype: h.genotype,
        allergies: decryptWelfareText(h.allergiesEncrypted),
        medicalConditions: decryptWelfareText(h.medicalConditionsEncrypted),
        emergencyContactName: h.emergencyContactName,
        emergencyContactPhone: h.emergencyContactPhone,
        emergencyInstructions: decryptWelfareText(h.emergencyInstructionsEncrypted),
        shareAllergyBannerWithClassTeacher: h.shareAllergyBannerWithClassTeacher,
        hasAllergyFlag: h.hasAllergyFlag,
        updatedAt: h.updatedAt,
        createdAt: h.createdAt,
    }));

    const decryptedDisciplinaryNotes = welfare.notes.map((n) => ({
        id: n.id,
        studentId: n.studentId,
        schoolId: n.schoolId,
        category: n.category,
        severity: n.severity,
        title: n.title,
        summary: decryptWelfareText(n.summaryEncrypted),
        actionTaken: decryptWelfareText(n.actionTakenEncrypted),
        visibleToParent: n.visibleToParent,
        visibleToClassTeacher: n.visibleToClassTeacher,
        recordedByName: n.recordedByName,
        incidentDate: n.incidentDate,
        createdAt: n.createdAt,
    }));

    const exportedAt = new Date().toISOString();
    const dataset = {
        school,
        users,
        adminProfiles,
        teacherProfiles,
        teacherSubjects,
        classTeachers,
        studentProfiles,
        parentProfiles,
        sessions,
        terms,
        classes,
        classArms,
        subjects,
        scores,
        scoreSubmissions,
        subjectExclusions,
        gradingSystems,
        gradeRules,
        reportSettings,
        reportSheetSessions,
        studentReportData,
        studentReportStatuses,
        termlyReportSubmissions,
        mockExams,
        mockScores,
        mockSubmissions,
        commentCategories,
        commentTemplates,
        schoolClubs,
        prefectPositions,
        classPositionTitles,
        promotionRecords,
        exams,
        questions,
        options,
        examSubmissions,
        examAnswers,
        eNotes,
        schoolBills,
        billItems,
        parentMessages,
        parentMessageReads,
        storedAssets,
        parentalConsentEvents,
        auditLogs,
        decryptedHealth,
        decryptedDisciplinaryNotes,
        academicDepartments,
        lessonNoteSettings,
        lessonNoteTemplates,
        lessonNotes,
        lessonNoteReviews,
        lessonNoteRevisions,
    };

    const manifest = {
        exportFormat: "SchMgtPortal NDPA Portability Archive v2.0",
        exportedAt,
        school: {
            id: school.id,
            name: school.name,
            campusName: school.campusName,
            subdomain: school.subdomain,
            status: school.status,
            registeredAt: school.createdAt,
        },
        recordCounts: Object.fromEntries(
            Object.entries(dataset).map(([k, v]) => [k, Array.isArray(v) ? v.length : v ? 1 : 0])
        ),
    };

    return { school, dataset, manifest, exportedAt };
}

function packSchoolFolder(
    folder: JSZip,
    collected: NonNullable<Awaited<ReturnType<typeof collectSchoolArchiveDataset>>>
) {
    const { dataset, manifest } = collected;
    const addJson = (name: string, data: unknown) =>
        folder.file(name, JSON.stringify(data, null, 2));

    addJson("_manifest.json", manifest);
    addJson("school.json", dataset.school);
    addJson("users.json", dataset.users);
    addJson("admin-profiles.json", dataset.adminProfiles);
    addJson("teachers.json", dataset.teacherProfiles);
    addJson("teacher-subjects.json", dataset.teacherSubjects);
    addJson("class-teachers.json", dataset.classTeachers);
    addJson("students.json", dataset.studentProfiles);
    addJson("parents.json", dataset.parentProfiles);
    addJson("academic-sessions.json", dataset.sessions);
    addJson("academic-terms.json", dataset.terms);
    addJson("classes.json", dataset.classes);
    addJson("class-arms.json", dataset.classArms);
    addJson("subjects.json", dataset.subjects);
    addJson("scores.json", dataset.scores);
    addJson("score-submissions.json", dataset.scoreSubmissions);
    addJson("student-subject-exclusions.json", dataset.subjectExclusions);
    addJson("grading-systems.json", dataset.gradingSystems);
    addJson("grade-rules.json", dataset.gradeRules);
    addJson("report-settings.json", dataset.reportSettings);
    addJson("report-sheet-sessions.json", dataset.reportSheetSessions);
    addJson("student-report-data.json", dataset.studentReportData);
    addJson("student-report-statuses.json", dataset.studentReportStatuses);
    addJson("termly-report-submissions.json", dataset.termlyReportSubmissions);
    addJson("mock-exams.json", dataset.mockExams);
    addJson("mock-scores.json", dataset.mockScores);
    addJson("mock-submissions.json", dataset.mockSubmissions);
    addJson("comment-categories.json", dataset.commentCategories);
    addJson("comment-templates.json", dataset.commentTemplates);
    addJson("school-clubs.json", dataset.schoolClubs);
    addJson("prefect-positions.json", dataset.prefectPositions);
    addJson("class-position-titles.json", dataset.classPositionTitles);
    addJson("promotion-records.json", dataset.promotionRecords);
    addJson("exams.json", dataset.exams);
    addJson("questions.json", dataset.questions);
    addJson("options.json", dataset.options);
    addJson("exam-submissions.json", dataset.examSubmissions);
    addJson("exam-answers.json", dataset.examAnswers);
    addJson("e-notes.json", dataset.eNotes);
    addJson("school-bills.json", dataset.schoolBills);
    addJson("bill-items.json", dataset.billItems);
    addJson("announcements.json", dataset.parentMessages);
    addJson("announcement-reads.json", dataset.parentMessageReads);
    addJson("stored-assets-manifest.json", dataset.storedAssets);
    addJson("parental-consent-events.json", dataset.parentalConsentEvents);
    addJson("audit-logs.json", dataset.auditLogs);
    addJson("welfare-health-records.json", dataset.decryptedHealth);
    addJson("welfare-disciplinary-notes.json", dataset.decryptedDisciplinaryNotes);

    // Human-readable CSV bundle
    const csvFolder = folder.folder("csv")!;
    const classMap = new Map(dataset.classes.map((c) => [c.id, c.name]));
    const armMap = new Map(dataset.classArms.map((a) => [a.id, a.name]));
    const subjectMap = new Map(dataset.subjects.map((s) => [s.id, s.name]));
    const termMap = new Map(dataset.terms.map((t) => [t.id, t.name]));
    const sessionMap = new Map(dataset.sessions.map((s) => [s.id, s.name]));
    const userMap = new Map(dataset.users.map((u) => [u.id, u]));

    csvFolder.file(
        "students.csv",
        buildCsvDocument(
            [
                { key: "admissionNumber", label: "Admission No." },
                { key: "firstName", label: "First Name" },
                { key: "lastName", label: "Last Name" },
                { key: "middleName", label: "Middle Name" },
                { key: "gender", label: "Gender" },
                { key: "className", label: "Class" },
                { key: "armName", label: "Arm" },
                { key: "status", label: "Status" },
                { key: "parentName", label: "Parent Name" },
                { key: "parentPhone", label: "Parent Phone" },
                { key: "parentEmail", label: "Parent Email" },
                { key: "consentCoreProcessing", label: "Consent Core" },
                { key: "consentAcademicAnalytics", label: "Consent Analytics" },
                { key: "consentMediaPublicity", label: "Consent Media" },
                { key: "consentThirdPartyEdtech", label: "Consent EdTech" },
            ],
            dataset.studentProfiles.map((s) => ({
                ...s,
                className: classMap.get(s.classId) || s.classId,
                armName: s.classArmId ? armMap.get(s.classArmId) || "" : "",
            }))
        )
    );

    csvFolder.file(
        "teachers.csv",
        buildCsvDocument(
            [
                { key: "firstName", label: "First Name" },
                { key: "lastName", label: "Last Name" },
                { key: "email", label: "Email" },
                { key: "phone", label: "Phone" },
                { key: "gender", label: "Gender" },
            ],
            dataset.teacherProfiles.map((t) => ({
                ...t,
                email: userMap.get(t.userId)?.email || "",
            }))
        )
    );

    csvFolder.file(
        "scores.csv",
        buildCsvDocument(
            [
                { key: "studentId", label: "Student ID" },
                { key: "session", label: "Session" },
                { key: "term", label: "Term" },
                { key: "subject", label: "Subject" },
                { key: "caScore", label: "CA Score" },
                { key: "examScore", label: "Exam Score" },
                { key: "totalScore", label: "Total Score" },
            ],
            dataset.scores.map((sc) => ({
                ...sc,
                session: sessionMap.get(sc.sessionId) || sc.sessionId,
                term: termMap.get(sc.termId) || sc.termId,
                subject: subjectMap.get(sc.subjectId) || sc.subjectId,
            }))
        )
    );

    csvFolder.file(
        "bills.csv",
        buildCsvDocument(
            [
                { key: "id", label: "Bill ID" },
                { key: "title", label: "Title" },
                { key: "status", label: "Status" },
                { key: "className", label: "Class" },
                { key: "totalAmount", label: "Total Amount" },
                { key: "createdAt", label: "Created At" },
            ],
            dataset.schoolBills.map((b) => ({
                ...b,
                className: classMap.get(b.classId) || b.classId,
            }))
        )
    );

    csvFolder.file(
        "parental-consents.csv",
        buildCsvDocument(
            [
                { key: "createdAt", label: "Timestamp" },
                { key: "studentId", label: "Student ID" },
                { key: "actorName", label: "Actor" },
                { key: "actorRole", label: "Role" },
                { key: "method", label: "Method" },
                { key: "consentCoreProcessing", label: "Core" },
                { key: "consentAcademicAnalytics", label: "Analytics" },
                { key: "consentMediaPublicity", label: "Media" },
                { key: "consentThirdPartyEdtech", label: "EdTech" },
            ],
            dataset.parentalConsentEvents
        )
    );

    csvFolder.file(
        "audit-logs.csv",
        buildCsvDocument(
            [
                { key: "createdAt", label: "Timestamp" },
                { key: "action", label: "Action" },
                { key: "resourceType", label: "Resource" },
                { key: "resourceId", label: "Resource ID" },
                { key: "actorRole", label: "Actor Role" },
                { key: "actorEmail", label: "Actor Email" },
                { key: "ipAddress", label: "IP" },
            ],
            dataset.auditLogs
        )
    );
}

export async function buildSchoolPortabilityArchive(
    schoolId: string
): Promise<SchoolPortabilityPayload | null> {
    const collected = await collectSchoolArchiveDataset(schoolId);
    if (!collected) return null;

    const zip = new JSZip();
    const folder = zip.folder(`${collected.school.subdomain}-export`)!;
    packSchoolFolder(folder, collected);

    const nodeBuffer = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
    });
    const dateTag = collected.exportedAt.slice(0, 10);
    return {
        filename: `${collected.school.subdomain}-portability-export-${dateTag}.zip`,
        zipBuffer: new Uint8Array(nodeBuffer),
        manifest: collected.manifest,
    };
}

export async function buildSchoolGroupPortabilityArchive(
    groupId: string
): Promise<SchoolPortabilityPayload | null> {
    const group = await prisma.schoolGroup.findUnique({
        where: { id: groupId },
        include: {
            campuses: { orderBy: { createdAt: "asc" }, select: { id: true, subdomain: true, campusName: true } },
            directors: {
                include: {
                    user: {
                        select: { id: true, name: true, email: true, role: true, createdAt: true },
                    },
                },
            },
            directorAnnouncements: true,
        },
    });
    if (!group) return null;

    const exportedAt = new Date().toISOString();
    const zip = new JSZip();
    const rootFolder = zip.folder(`${group.subdomain}-group-export`)!;

    const groupAuditLogs = await prisma.auditLog.findMany({
        where: { groupId },
        orderBy: { createdAt: "desc" },
        take: 10_000,
    });

    const campusManifests: Record<string, any> = {};
    for (const c of group.campuses) {
        const collected = await collectSchoolArchiveDataset(c.id);
        if (!collected) continue;
        const folderName = (c.subdomain || c.id).replace(/[^a-zA-Z0-9_-]/g, "_");
        packSchoolFolder(rootFolder.folder(`campuses/${folderName}`)!, collected);
        campusManifests[c.subdomain] = collected.manifest.recordCounts;
    }

    const manifest = {
        exportFormat: "SchMgtPortal NDPA Multi-Campus Archive v2.0",
        exportedAt,
        group: {
            id: group.id,
            name: group.name,
            subdomain: group.subdomain,
            status: group.status,
            campusCount: group.campuses.length,
        },
        campuses: campusManifests,
    };

    rootFolder.file("_manifest.json", JSON.stringify(manifest, null, 2));
    rootFolder.file(
        "group.json",
        JSON.stringify(
            {
                id: group.id,
                name: group.name,
                subdomain: group.subdomain,
                email: group.email,
                maxCampuses: group.maxCampuses,
                status: group.status,
                directors: group.directors,
                directorAnnouncements: group.directorAnnouncements,
            },
            null,
            2
        )
    );
    rootFolder.file("group-audit-logs.json", JSON.stringify(groupAuditLogs, null, 2));

    const nodeBuffer = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
    });
    const dateTag = exportedAt.slice(0, 10);
    return {
        filename: `${group.subdomain}-institution-export-${dateTag}.zip`,
        zipBuffer: new Uint8Array(nodeBuffer),
        manifest,
    };
}

