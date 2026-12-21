import { createHash } from "crypto";
import { prisma } from "@/lib/db";
import { resolveParentScope } from "@/lib/parent-workspace";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest, portalAuthErrorResponse } from "@/lib/portal-token";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

function hashDigest(parts: unknown): string {
    return createHash("sha1").update(JSON.stringify(parts)).digest("hex").slice(0, 16);
}

function toMs(d?: Date | null): number {
    return d ? d.getTime() : 0;
}

/**
 * GET /api/portal/sync/digest
 * Ultra-lightweight role/campus change-detection probe (~150-350 bytes) for WhatsApp-style
 * silent background delta synchronization in UniPort.
 */
export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const requestedCampusId = searchParams.get("campusId") || undefined;
        const clientDigest = searchParams.get("digest") || req.headers.get("if-none-match") || "";

        const auth = await authenticatePortalApiRequest(
            req,
            ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT", "PARENT"],
            requestedCampusId
        );
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const { user, activeSchoolId, requestedActiveClassId } = auth.context;
        const sectionDigests: Record<string, string> = {};

        if (user.role === "DIRECTOR" && user.groupId) {
            const groupId = user.groupId;
            const campuses = await prisma.school.findMany({
                where: { groupId },
                select: { id: true, updatedAt: true },
            });
            const campusIds = campuses.map((c) => c.id);

            const [
                adminsAgg,
                teachersAgg,
                teacherAssignCount,
                examsAgg,
                enotesAgg,
                termlyAgg,
                reportStatusCount,
                dirNotifsAgg,
                lessonNotesAgg,
                schemesDirAgg,
            ] = await Promise.all([
                prisma.adminProfile.aggregate({
                    where: { schoolId: { in: campusIds } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.user.aggregate({
                    where: { schoolId: { in: campusIds }, role: "TEACHER" },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.classTeacher.count({
                    where: { class: { schoolId: { in: campusIds } } },
                }),
                prisma.exam.aggregate({
                    where: { schoolId: { in: campusIds } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                (prisma as any).eNote.aggregate({
                    where: { schoolId: { in: campusIds } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.termlyReportSubmission.aggregate({
                    where: { schoolId: { in: campusIds } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.studentReportStatus.count({
                    where: { student: { schoolId: { in: campusIds } } },
                }),
                prisma.directorAnnouncement.aggregate({
                    where: { groupId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.lessonNote.aggregate({
                    where: { schoolId: { in: campusIds } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.schemeOfWork.aggregate({
                    where: { schoolId: { in: campusIds } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
            ]);

            const maxCampusTs = campuses.reduce((m, c) => Math.max(m, toMs(c.updatedAt)), 0);
            sectionDigests.bootstrap = hashDigest([
                campuses.length,
                maxCampusTs,
                adminsAgg._count,
                toMs(adminsAgg._max.updatedAt),
                dirNotifsAgg._count,
                toMs(dirNotifsAgg._max.updatedAt),
            ]);
            sectionDigests.admins_directory = hashDigest([
                adminsAgg._count,
                toMs(adminsAgg._max.updatedAt),
            ]);
            sectionDigests.teachers_directory = hashDigest([
                teachersAgg._count,
                toMs(teachersAgg._max.updatedAt),
                teacherAssignCount,
            ]);
            sectionDigests.exams = hashDigest([examsAgg._count, toMs(examsAgg._max.updatedAt)]);
            sectionDigests.enotes = hashDigest([enotesAgg._count, toMs(enotesAgg._max.updatedAt)]);
            sectionDigests.lesson_notes = hashDigest([
                lessonNotesAgg._count,
                toMs(lessonNotesAgg._max.updatedAt),
            ]);
            sectionDigests.curriculum = hashDigest([
                schemesDirAgg._count,
                toMs(schemesDirAgg._max.updatedAt),
            ]);
            sectionDigests.report_cards = hashDigest([
                termlyAgg._count,
                toMs(termlyAgg._max.updatedAt),
                reportStatusCount,
            ]);
            sectionDigests.notifications = hashDigest([
                dirNotifsAgg._count,
                toMs(dirNotifsAgg._max.updatedAt),
            ]);
        } else if (user.role === "ADMIN" && activeSchoolId) {
            const schoolId = activeSchoolId;
            const [
                schoolRow,
                studentsAgg,
                teachersAgg,
                parentsAgg,
                adminsAgg,
                classCount,
                subAgg,
                mockSubAgg,
                termlyAgg,
                reportStatusCount,
                billsAgg,
                examsAgg,
                enotesAgg,
                commentsAgg,
                gradingAgg,
                msgsAgg,
                dirNotifsAgg,
                lessonNotesAgg,
                schemesAgg,
                currFrameworksAgg,
                termCalAgg,
            ] = await Promise.all([
                prisma.school.findUnique({ where: { id: schoolId }, select: { updatedAt: true, groupId: true } }),
                prisma.studentProfile.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.user.aggregate({
                    where: { schoolId, role: "TEACHER" },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.parentProfile.aggregate({
                    where: { students: { some: { schoolId } } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.adminProfile.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.class.count({ where: { schoolId } }),
                prisma.scoreSubmission.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.mockSubmission.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.termlyReportSubmission.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.studentReportStatus.count({
                    where: { student: { schoolId } },
                }),
                prisma.schoolBill.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.exam.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                (prisma as any).eNote.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.commentCategory.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.gradingSystem.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.parentMessage.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.directorAnnouncement.aggregate({
                    where: schoolRowWhereForDir(user.groupId),
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.lessonNote.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.schemeOfWork.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.curriculumFramework.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.academicTermCalendar.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
            ]);

            sectionDigests.bootstrap = hashDigest([
                toMs(schoolRow?.updatedAt),
                studentsAgg._count,
                toMs(studentsAgg._max.updatedAt),
                teachersAgg._count,
                toMs(teachersAgg._max.updatedAt),
                classCount,
                billsAgg._count,
                toMs(billsAgg._max.updatedAt),
                gradingAgg._count,
                toMs(gradingAgg._max.updatedAt),
                msgsAgg._count,
                toMs(msgsAgg._max.updatedAt),
            ]);
            sectionDigests.submissions = hashDigest([
                subAgg._count,
                toMs(subAgg._max.updatedAt),
                mockSubAgg._count,
                toMs(mockSubAgg._max.updatedAt),
            ]);
            sectionDigests.parents = hashDigest([
                parentsAgg._count,
                toMs(parentsAgg._max.updatedAt),
            ]);
            sectionDigests.admins = hashDigest([
                adminsAgg._count,
                toMs(adminsAgg._max.updatedAt),
            ]);
            sectionDigests.cbt = hashDigest([examsAgg._count, toMs(examsAgg._max.updatedAt)]);
            sectionDigests.enotes = hashDigest([enotesAgg._count, toMs(enotesAgg._max.updatedAt)]);
            sectionDigests.lesson_notes = hashDigest([
                lessonNotesAgg._count,
                toMs(lessonNotesAgg._max.updatedAt),
            ]);
            sectionDigests.curriculum = hashDigest([
                schemesAgg._count,
                toMs(schemesAgg._max.updatedAt),
                currFrameworksAgg._count,
                toMs(currFrameworksAgg._max.updatedAt),
                termCalAgg._count,
                toMs(termCalAgg._max.updatedAt),
            ]);
            sectionDigests.comments = hashDigest([
                commentsAgg._count,
                toMs(commentsAgg._max.updatedAt),
            ]);
            sectionDigests.report_sheets = hashDigest([
                termlyAgg._count,
                toMs(termlyAgg._max.updatedAt),
                reportStatusCount,
            ]);
            sectionDigests.notifications = hashDigest([
                msgsAgg._count,
                toMs(msgsAgg._max.updatedAt),
                subAgg._count,
                toMs(subAgg._max.updatedAt),
                dirNotifsAgg._count,
                toMs(dirNotifsAgg._max.updatedAt),
            ]);
        } else if (user.role === "TEACHER" && activeSchoolId) {
            const schoolId = activeSchoolId;
            const [
                scoresAgg,
                subAgg,
                reportDataAgg,
                termlyAgg,
                examsAgg,
                enotesAgg,
                msgsAgg,
                dirNotifsAgg,
                lessonNotesAgg,
                tSchemesAgg,
                tProgressAgg,
            ] = await Promise.all([
                prisma.score.aggregate({
                    where: { student: { schoolId } },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.scoreSubmission.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.studentReportData.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.termlyReportSubmission.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.exam.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                (prisma as any).eNote.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.parentMessage.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.directorAnnouncement.aggregate({
                    where: schoolRowWhereForDir(user.groupId),
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.lessonNote.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.schemeOfWork.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
                prisma.teachingProgress.aggregate({
                    where: { schoolId },
                    _count: true,
                    _max: { updatedAt: true },
                }),
            ]);

            sectionDigests.bootstrap = hashDigest([
                requestedActiveClassId || "default",
                scoresAgg._count,
                toMs(scoresAgg._max.updatedAt),
                subAgg._count,
                toMs(subAgg._max.updatedAt),
                reportDataAgg._count,
                toMs(reportDataAgg._max.updatedAt),
            ]);
            sectionDigests.reports_summary = hashDigest([
                termlyAgg._count,
                toMs(termlyAgg._max.updatedAt),
                subAgg._count,
                toMs(subAgg._max.updatedAt),
            ]);
            sectionDigests.cbt = hashDigest([examsAgg._count, toMs(examsAgg._max.updatedAt)]);
            sectionDigests.enotes = hashDigest([enotesAgg._count, toMs(enotesAgg._max.updatedAt)]);
            sectionDigests.lesson_notes = hashDigest([
                lessonNotesAgg._count,
                toMs(lessonNotesAgg._max.updatedAt),
            ]);
            sectionDigests.curriculum = hashDigest([
                tSchemesAgg._count,
                toMs(tSchemesAgg._max.updatedAt),
                tProgressAgg._count,
                toMs(tProgressAgg._max.updatedAt),
            ]);
            sectionDigests.notifications = hashDigest([
                msgsAgg._count,
                toMs(msgsAgg._max.updatedAt),
                subAgg._count,
                toMs(subAgg._max.updatedAt),
                dirNotifsAgg._count,
                toMs(dirNotifsAgg._max.updatedAt),
            ]);
        } else if (user.role === "STUDENT" && activeSchoolId && user.studentProfileId) {
            const schoolId = activeSchoolId;
            const [examsAgg, subAgg, reportStatusCount, enotesAgg, msgsAgg, dirNotifsAgg, pubSchemesAgg, pubProgAgg] =
                await Promise.all([
                    prisma.exam.aggregate({
                        where: { schoolId, status: "PUBLISHED" },
                        _count: true,
                        _max: { updatedAt: true },
                    }),
                    prisma.examSubmission.aggregate({
                        where: { studentId: user.studentProfileId },
                        _count: true,
                        _max: { updatedAt: true },
                    }),
                    prisma.studentReportStatus.count({
                        where: { studentId: user.studentProfileId, isPublished: true },
                    }),
                    (prisma as any).eNote.aggregate({
                        where: { schoolId },
                        _count: true,
                        _max: { updatedAt: true },
                    }),
                    prisma.parentMessage.aggregate({
                        where: { schoolId },
                        _count: true,
                        _max: { updatedAt: true },
                    }),
                    prisma.directorAnnouncement.aggregate({
                        where: schoolRowWhereForDir(user.groupId),
                        _count: true,
                        _max: { updatedAt: true },
                    }),
                    prisma.schemeOfWork.aggregate({
                        where: { schoolId, status: "APPROVED", publishedToStudents: true },
                        _count: true,
                        _max: { updatedAt: true },
                    }),
                    prisma.teachingProgress.aggregate({
                        where: { schoolId },
                        _count: true,
                        _max: { updatedAt: true },
                    }),
                ]);

            sectionDigests.bootstrap = hashDigest([
                reportStatusCount,
                msgsAgg._count,
                toMs(msgsAgg._max.updatedAt),
                subAgg._count,
                toMs(subAgg._max.updatedAt),
            ]);
            sectionDigests.assessments = hashDigest([
                examsAgg._count,
                toMs(examsAgg._max.updatedAt),
                subAgg._count,
                toMs(subAgg._max.updatedAt),
            ]);
            sectionDigests.enotes = hashDigest([enotesAgg._count, toMs(enotesAgg._max.updatedAt)]);
            sectionDigests.curriculum = hashDigest([
                pubSchemesAgg._count,
                toMs(pubSchemesAgg._max.updatedAt),
                pubProgAgg._count,
                toMs(pubProgAgg._max.updatedAt),
            ]);
            sectionDigests.notifications = hashDigest([
                msgsAgg._count,
                toMs(msgsAgg._max.updatedAt),
                examsAgg._count,
                toMs(examsAgg._max.updatedAt),
                reportStatusCount,
                dirNotifsAgg._count,
                toMs(dirNotifsAgg._max.updatedAt),
            ]);
        } else if (user.role === "PARENT") {
            const scope = await resolveParentScope(user.id);
            const wardIds = scope?.students.map((s) => s.id) ?? [];
            const schoolIds =
                scope && scope.accessibleSchoolIds.length > 0
                    ? scope.accessibleSchoolIds
                    : activeSchoolId
                      ? [activeSchoolId]
                      : [];

            const [
                reportStatusCount,
                billsAgg,
                enotesAgg,
                msgsAgg,
                readsCount,
                scoresAgg,
                examSubAgg,
                parentSchemesAgg,
            ] = await Promise.all([
                wardIds.length > 0
                    ? prisma.studentReportStatus.count({
                          where: { studentId: { in: wardIds }, isPublished: true },
                      })
                    : Promise.resolve(0),
                schoolIds.length > 0
                    ? prisma.schoolBill.aggregate({
                          where: { schoolId: { in: schoolIds }, status: "PUBLISHED" },
                          _count: true,
                          _max: { updatedAt: true },
                      })
                    : Promise.resolve({ _count: 0, _max: { updatedAt: null } }),
                schoolIds.length > 0
                    ? (prisma as any).eNote.aggregate({
                          where: { schoolId: { in: schoolIds } },
                          _count: true,
                          _max: { updatedAt: true },
                      })
                    : Promise.resolve({ _count: 0, _max: { updatedAt: null } }),
                schoolIds.length > 0
                    ? prisma.parentMessage.aggregate({
                          where: { schoolId: { in: schoolIds } },
                          _count: true,
                          _max: { updatedAt: true },
                      })
                    : Promise.resolve({ _count: 0, _max: { updatedAt: null } }),
                scope?.parentId
                    ? prisma.parentMessageRead.count({
                          where: { parentId: scope.parentId },
                      })
                    : Promise.resolve(0),
                wardIds.length > 0
                    ? prisma.score.aggregate({
                          where: { studentId: { in: wardIds } },
                          _count: true,
                          _max: { updatedAt: true },
                      })
                    : Promise.resolve({ _count: 0, _max: { updatedAt: null } }),
                wardIds.length > 0
                    ? prisma.examSubmission.aggregate({
                          where: { studentId: { in: wardIds } },
                          _count: true,
                          _max: { updatedAt: true },
                      })
                    : Promise.resolve({ _count: 0, _max: { updatedAt: null } }),
                schoolIds.length > 0
                    ? prisma.schemeOfWork.aggregate({
                          where: {
                              schoolId: { in: schoolIds },
                              status: "APPROVED",
                              publishedToParents: true,
                          },
                          _count: true,
                          _max: { updatedAt: true },
                      })
                    : Promise.resolve({ _count: 0, _max: { updatedAt: null } }),
            ]);

            sectionDigests.bootstrap = hashDigest([
                wardIds.length,
                reportStatusCount,
                billsAgg._count,
                toMs(billsAgg._max.updatedAt),
                msgsAgg._count,
                toMs(msgsAgg._max.updatedAt),
                readsCount,
            ]);
            sectionDigests.enotes = hashDigest([enotesAgg._count, toMs(enotesAgg._max.updatedAt)]);
            sectionDigests.curriculum = hashDigest([
                parentSchemesAgg._count,
                toMs(parentSchemesAgg._max.updatedAt),
            ]);
            sectionDigests.notifications = hashDigest([
                msgsAgg._count,
                toMs(msgsAgg._max.updatedAt),
                reportStatusCount,
                billsAgg._count,
                toMs(billsAgg._max.updatedAt),
                readsCount,
            ]);
            for (const wid of wardIds) {
                sectionDigests[`perf:${wid}`] = hashDigest([
                    scoresAgg._count,
                    toMs(scoresAgg._max.updatedAt),
                    examSubAgg._count,
                    toMs(examSubAgg._max.updatedAt),
                    reportStatusCount,
                ]);
            }
        }

        const overallDigest = hashDigest(sectionDigests);
        if (clientDigest && clientDigest === overallDigest) {
            return portalJson({
                unchanged: true,
                overallDigest,
                serverTime: Date.now(),
            });
        }

        return portalJson({
            unchanged: false,
            overallDigest,
            sectionDigests,
            serverTime: Date.now(),
        });
    } catch (error) {
        console.error("[portal/sync/digest GET] Error:", error);
        return portalJson({ error: "Failed to compute sync digest" }, { status: 500 });
    }
}

function schoolRowWhereForDir(groupId?: string | null) {
    return groupId ? { groupId } : { id: "__none__" };
}

