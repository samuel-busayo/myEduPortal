import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { isNoteRelevantToTeacher } from "@/lib/enotes-targeting";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest, portalAuthErrorResponse } from "@/lib/portal-token";
import {
    hydrateCommentCategoriesSignatures,
    hydrateStudentsPassportPhotos,
} from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const user = auth.context.user;
        const schoolId = auth.context.activeSchoolId || user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No school bound to teacher account" }, { status: 400 });
        }

        const requestedTermId = searchParams.get("termId") || undefined;
        const requestedSessionId = searchParams.get("sessionId") || undefined;

        const [
            rawSchool,
            sessions,
            activeSession,
            teacherProfile,
            activeClassResolution,
        ] = await Promise.all([
            prisma.school.findUnique({
                where: { id: schoolId },
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    groupId: true,
                    subdomain: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    offlineAuthMaxDays: true,
                    group: {
                        select: {
                            name: true,
                            subdomain: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                            offlineAuthMaxDays: true,
                        },
                    },
                },
            }),
            prisma.academicSession.findMany({
                where: { schoolId },
                include: { terms: { orderBy: { startDate: "asc" } } },
                orderBy: { startDate: "desc" },
            }),
            prisma.academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: { terms: { where: { isActive: true }, take: 1 } },
            }),
            prisma.teacherProfile.findUnique({
                where: { userId: user.id },
                include: {
                    subjectAssignments: {
                        include: {
                            subject: { select: { id: true, name: true, classId: true, classArmId: true } },
                            class: { select: { id: true, name: true } },
                            classArm: { select: { id: true, name: true } },
                        },
                        orderBy: { createdAt: "asc" },
                    },
                },
            }),
            resolveActiveClassTeacher(
                user.id,
                searchParams.get("activeClassId") || auth.context.requestedActiveClassId
            ),
        ]);

        const [
            gradingSystems,
            reportSettings,
            clubs,
            prefectPositions,
            classPositionTitles,
            rawAnnouncements,
        ] = await Promise.all([
            prisma.gradingSystem.findMany({
                where: { schoolId },
                include: { rules: { orderBy: { minScore: "desc" } } },
            }),
            prisma.reportSettings.findUnique({ where: { schoolId } }),
            prisma.schoolClub.findMany({
                where: { schoolId },
                orderBy: [{ isDefault: "desc" }, { name: "asc" }],
            }),
            prisma.prefectPosition.findMany({
                where: { schoolId },
                orderBy: [{ isDefault: "desc" }, { name: "asc" }],
            }),
            prisma.classPositionTitle.findMany({
                where: { schoolId },
                orderBy: [{ isDefault: "desc" }, { name: "asc" }],
            }),
            prisma.parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
                take: 30,
            }),
        ]);

        if (!teacherProfile) {
            return portalJson({ error: "Teacher profile not found" }, { status: 404 });
        }

        const effectiveSessionId = requestedSessionId || activeSession?.id || sessions[0]?.id || null;
        const activeTermObj =
            activeSession?.terms?.[0] ||
            sessions.find((s) => s.id === effectiveSessionId)?.terms?.[0] ||
            null;
        const effectiveTermId = requestedTermId || activeTermObj?.id || null;

        const subjectAssignments = teacherProfile.subjectAssignments || [];
        const classTeacherAssignments = activeClassResolution.allAssignments || [];
        const activeClassTeacher = activeClassResolution.active || null;

        // Gather all classIds relevant to this teacher (subject + class teacher roles)
        const relevantClassIds = Array.from(
            new Set<string>([
                ...subjectAssignments.map((a) => a.classId),
                ...classTeacherAssignments.map((ct: any) => ct.classId),
            ])
        );

        const [
            classes,
            students,
            allClassSubjects,
            mockExams,
            scores,
        ] = await Promise.all([
            relevantClassIds.length
                ? prisma.class.findMany({
                    where: { id: { in: relevantClassIds }, schoolId },
                    include: {
                        arms: { orderBy: { name: "asc" } },
                        subjects: {
                            where: { status: "ACTIVE" },
                            orderBy: { name: "asc" },
                        },
                    },
                })
                : Promise.resolve([]),
            relevantClassIds.length
                ? prisma.studentProfile.findMany({
                    where: { schoolId, classId: { in: relevantClassIds }, status: "ACTIVE" },
                    select: {
                        id: true,
                        admissionNumber: true,
                        firstName: true,
                        lastName: true,
                        middleName: true,
                        gender: true,
                        dateOfBirth: true,
                        passportPhoto: true,
                        classId: true,
                        classArmId: true,
                        parentName: true,
                        parentPhone: true,
                        parentEmail: true,
                        parentAddress: true,
                        address: true,
                        user: { select: { email: true } },
                        subjectExclusions: { select: { subjectId: true } },
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
                })
                : Promise.resolve([]),
            relevantClassIds.length
                ? prisma.subject.findMany({
                    where: { classId: { in: relevantClassIds }, status: "ACTIVE" },
                    select: { id: true, name: true, classId: true, classArmId: true },
                    orderBy: { name: "asc" },
                })
                : Promise.resolve([]),
            effectiveTermId && effectiveSessionId
                ? prisma.mockExam.findMany({
                    where: {
                        schoolId,
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                    },
                    orderBy: { createdAt: "desc" },
                })
                : Promise.resolve([]),
            relevantClassIds.length && effectiveTermId && effectiveSessionId
                ? prisma.score.findMany({
                    where: {
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                        student: { schoolId, classId: { in: relevantClassIds } },
                    },
                    select: {
                        id: true,
                        studentId: true,
                        subjectId: true,
                        termId: true,
                        sessionId: true,
                        caScore: true,
                        examScore: true,
                        totalScore: true,
                        updatedAt: true,
                    },
                })
                : Promise.resolve([]),
        ]);

        const [
            scoreSubmissions,
            mockScores,
            mockSubmissions,
            reportSheetSessions,
            studentReportData,
            termlyReportSubmissions,
            commentCategories,
            rawNotes,
        ] = await Promise.all([
            relevantClassIds.length && effectiveTermId && effectiveSessionId
                ? prisma.scoreSubmission.findMany({
                    where: {
                        schoolId,
                        classId: { in: relevantClassIds },
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                    },
                    include: {
                        teacher: { include: { user: { select: { name: true } } } },
                    },
                })
                : Promise.resolve([]),
            relevantClassIds.length && effectiveTermId && effectiveSessionId
                ? prisma.mockScore.findMany({
                    where: {
                        student: { schoolId, classId: { in: relevantClassIds } },
                        mock: { termId: effectiveTermId, sessionId: effectiveSessionId },
                    },
                })
                : Promise.resolve([]),
            relevantClassIds.length && effectiveTermId && effectiveSessionId
                ? prisma.mockSubmission.findMany({
                    where: {
                        schoolId,
                        classId: { in: relevantClassIds },
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                    },
                })
                : Promise.resolve([]),
            relevantClassIds.length && effectiveTermId && effectiveSessionId
                ? prisma.reportSheetSession.findMany({
                    where: {
                        schoolId,
                        classId: { in: relevantClassIds },
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                    },
                })
                : Promise.resolve([]),
            relevantClassIds.length && effectiveTermId && effectiveSessionId
                ? prisma.studentReportData.findMany({
                    where: {
                        schoolId,
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                        student: { classId: { in: relevantClassIds } },
                    },
                })
                : Promise.resolve([]),
            relevantClassIds.length && effectiveTermId && effectiveSessionId
                ? prisma.termlyReportSubmission.findMany({
                    where: {
                        schoolId,
                        classId: { in: relevantClassIds },
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                    },
                })
                : Promise.resolve([]),
            prisma.commentCategory.findMany({
                where: { schoolId },
                include: {
                    templates: {
                        orderBy: [
                            { minPercentage: "desc" },
                            { maxPercentage: "desc" },
                            { createdAt: "asc" },
                        ],
                    },
                },
                orderBy: { createdAt: "asc" },
            }),
            subjectAssignments.length
                ? prisma.eNote.findMany({
                    where: {
                        schoolId,
                        subjectId: {
                            in: Array.from(
                                new Set<string>(
                                    subjectAssignments.map((a) => a.subjectId)
                                )
                            ),
                        },
                    },
                    include: {
                        subject: {
                            select: {
                                id: true,
                                name: true,
                                classArmId: true,
                                class: {
                                    select: {
                                        id: true,
                                        name: true,
                                        arms: { select: { id: true, name: true } },
                                    },
                                },
                            },
                        },
                        uploader: { select: { name: true } },
                    },
                    orderBy: { createdAt: "desc" },
                    take: 80,
                })
                : Promise.resolve([]),
        ]);

        const assignmentScope = subjectAssignments.map((a: any) => ({
            subjectId: a.subjectId,
            classArmId: a.classArmId,
        }));
        const eNotes = rawNotes.filter((n: any) =>
            isNoteRelevantToTeacher(n, assignmentScope, user.id)
        );

        const isClassTeacher = classTeacherAssignments.length > 0;
        const announcements = rawAnnouncements
            .map((m: any) => {
                const parsed = parseAnnouncementContent(m.content);
                const matchesTeacher =
                    parsed.targets.length === 0 ||
                    parsed.targets.includes("TEACHERS") ||
                    (isClassTeacher && parsed.targets.includes("CLASS_TEACHERS"));
                if (!matchesTeacher) return null;
                return {
                    id: m.id,
                    title: m.title,
                    body: parsed.body,
                    senderName: parsed.senderName || "School Administration",
                    attachment: parsed.attachment,
                    createdAt: m.createdAt,
                };
            })
            .filter(Boolean);

        const school = rawSchool
            ? {
                id: rawSchool.id,
                name: rawSchool.campusName
                    ? `${rawSchool.group?.name || rawSchool.name} — ${rawSchool.campusName}`
                    : rawSchool.name,
                campusName: rawSchool.campusName || null,
                groupId: rawSchool.groupId || null,
                subdomain: rawSchool.group?.subdomain || rawSchool.subdomain,
                logoUrl: rawSchool.logoUrl || rawSchool.group?.logoUrl || null,
                themePrimary: rawSchool.themePrimary || rawSchool.group?.themePrimary || null,
                themeSecondary: rawSchool.themeSecondary || rawSchool.group?.themeSecondary || null,
                offlineAuthMaxDays: Number(
                    rawSchool.offlineAuthMaxDays || rawSchool.group?.offlineAuthMaxDays || 0
                ),
            }
            : null;

        const [hydratedStudents, hydratedCommentCategories] = await Promise.all([
            hydrateStudentsPassportPhotos(students, schoolId),
            hydrateCommentCategoriesSignatures(commentCategories, schoolId),
        ]);

        return portalJson({
            teacher: {
                id: teacherProfile.id,
                userId: user.id,
                name: user.name,
                email: user.email,
                isClassTeacher,
            },
            school,
            sessions,
            activeSession: activeSession
                ? { id: activeSession.id, name: activeSession.name }
                : null,
            activeTerm: activeTermObj
                ? { id: activeTermObj.id, name: activeTermObj.name }
                : null,
            selectedTermId: effectiveTermId,
            selectedSessionId: effectiveSessionId,
            subjectAssignments,
            classTeacherAssignments,
            activeClassTeacher,
            classes,
            subjects: allClassSubjects,
            students: hydratedStudents,
            mockExams,
            scores,
            scoreSubmissions,
            mockScores,
            mockSubmissions,
            reportSheetSessions,
            studentReportData,
            termlyReportSubmissions,
            gradingSystems,
            reportSettings,
            commentCategories: hydratedCommentCategories,
            lookups: {
                clubs,
                prefectPositions,
                classPositionTitles,
            },
            eNotes,
            announcements,
            snapshotAt: new Date().toISOString(),
        });
    } catch (error) {
        console.error("[portal/teacher/bootstrap] Error:", error);
        return portalJson(
            { error: "Failed to load teacher portal workspace" },
            { status: 500 }
        );
    }
}

