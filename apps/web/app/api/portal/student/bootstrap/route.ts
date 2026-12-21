import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { buildStudentENoteArmWhere } from "@/lib/enotes-targeting";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest, portalAuthErrorResponse } from "@/lib/portal-token";
import { filterAssessmentsByAcademicWindow, getAssessmentWindowState } from "@/lib/cbt-category";
import { resolveProtectedMediaUrl } from "@/lib/private-asset-urls";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["STUDENT"]);
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const userId = auth.context.user.id;
        const student = await prisma.studentProfile.findUnique({
            where: { userId },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                gender: true,
                status: true,
                passportPhoto: true,
                classId: true,
                classArmId: true,
                schoolId: true,
                user: { select: { name: true, email: true } },
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                school: {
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
                },
            },
        });

        if (!student) {
            return portalJson({ error: "Student profile not found" }, { status: 404 });
        }

        const schoolId = student.schoolId;

        const [
            sessions,
            activeSession,
            exclusions,
            allReportStatuses,
        ] = await Promise.all([
            prisma.academicSession.findMany({
                where: { schoolId },
                include: {
                    terms: { orderBy: { startDate: "asc" } },
                },
                orderBy: { startDate: "desc" },
            }),
            prisma.academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: { terms: { where: { isActive: true }, take: 1 } },
            }),
            prisma.studentSubjectExclusion.findMany({
                where: { studentId: student.id },
                select: { subjectId: true },
            }),
            prisma.studentReportStatus.findMany({
                where: { studentId: student.id },
                include: {
                    term: { select: { id: true, name: true, startDate: true, endDate: true } },
                    session: { select: { id: true, name: true } },
                },
                orderBy: [{ session: { startDate: "desc" } }, { term: { startDate: "desc" } }],
            }),
        ]);
        const publishedReports = allReportStatuses.filter((r) => Boolean(r.isPublished));

        const [rawAnnouncements, rawExams, submissions] = await Promise.all([
            prisma.parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
                take: 30,
            }),
            prisma.exam.findMany({
                where: {
                    schoolId,
                    classId: student.classId,
                    status: { in: ["ACTIVE", "PUBLISHED"] },
                },
                select: {
                    id: true,
                    title: true,
                    assessmentType: true,
                    duration: true,
                    totalScore: true,
                    startAt: true,
                    endAt: true,
                    status: true,
                    classArmId: true,
                    targetArmIds: true,
                    subject: { select: { id: true, name: true } },
                },
                orderBy: { startAt: "desc" },
            }),
            prisma.examSubmission.findMany({
                where: { studentId: student.id },
                select: {
                    id: true,
                    examId: true,
                    status: true,
                    score: true,
                    percentage: true,
                    grade: true,
                    submittedAt: true,
                    rejectionReason: true,
                },
            }),
        ]);

        const excludedIds = new Set<string>(exclusions.map((e) => e.subjectId));

        const subjectWhere: any = {
            classId: student.classId,
            status: "ACTIVE",
        };
        if (student.classArmId) {
            subjectWhere.OR = [{ classArmId: student.classArmId }, { classArmId: null }];
        }

        const allClassSubjects = await prisma.subject.findMany({
            where: subjectWhere,
            select: { id: true, name: true, classArmId: true },
            orderBy: { name: "asc" },
        });
        const enrolledSubjects = allClassSubjects.filter(
            (s) => !excludedIds.has(s.id)
        );
        const enrolledSubjectIds = enrolledSubjects.map((s) => s.id);

        const eNotes = enrolledSubjectIds.length
            ? await prisma.eNote.findMany({
                where: {
                    schoolId,
                    subjectId: { in: enrolledSubjectIds },
                    ...buildStudentENoteArmWhere(student.classArmId),
                },
                include: {
                    subject: { select: { id: true, name: true } },
                    uploader: { select: { name: true } },
                },
                orderBy: { createdAt: "desc" },
                take: 100,
            })
            : [];

        const submissionMap = new Map<string, any>(
            submissions.map((s: any) => [s.examId, s])
        );
        const nowMs = Date.now();
        const activeTerm = activeSession?.terms?.[0] || null;
        const examsAll = rawExams
            .filter((ex: any) => {
                if (excludedIds.has(ex.subject?.id)) return false;
                if (!student.classArmId) return true;
                const arms: string[] = Array.isArray(ex.targetArmIds) ? ex.targetArmIds : [];
                if (arms.length > 0) return arms.includes(student.classArmId);
                return !ex.classArmId || ex.classArmId === student.classArmId;
            })
            .map((ex: any) => {
                const win = getAssessmentWindowState(ex, nowMs);
                return {
                    ...ex,
                    submission: submissionMap.get(ex.id) || null,
                    isUpcoming: win.isUpcoming,
                    isActive: win.isLive,
                    isClosed: win.isClosed,
                };
            });
        const exams = activeTerm
            ? filterAssessmentsByAcademicWindow(examsAll, {
                  sessions: activeSession ? [activeSession] : sessions,
                  terms: [activeTerm],
                  selectedSessionId: activeSession?.id,
                  selectedTermId: activeTerm.id,
                  activeTermId: activeTerm.id,
                  now: nowMs,
              })
            : examsAll;

        const announcements = rawAnnouncements
            .map((m: any) => {
                const parsed = parseAnnouncementContent(m.content);
                if (parsed.targets.length > 0 && !parsed.targets.includes("STUDENTS")) {
                    return null;
                }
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

        const mockExams = activeTerm
            ? await prisma.mockExam
                  .findMany({
                      where: {
                          termId: activeTerm.id,
                          submissions: {
                              some: { classId: student.classId, status: "APPROVED" },
                          },
                      },
                      include: {
                          _count: { select: { submissions: true } },
                      },
                      orderBy: { createdAt: "desc" },
                  })
                  .catch(() => [])
            : [];
        const resolvedSchool = student.school
            ? {
                  id: student.school.id,
                  name: student.school.campusName
                      ? `${student.school.group?.name || student.school.name} — ${student.school.campusName}`
                      : student.school.name,
                  campusName: student.school.campusName || null,
                  groupId: student.school.groupId || null,
                  subdomain: student.school.group?.subdomain || student.school.subdomain,
                  logoUrl: student.school.logoUrl || student.school.group?.logoUrl || null,
                  themePrimary:
                      student.school.themePrimary || student.school.group?.themePrimary || null,
                  themeSecondary:
                      student.school.themeSecondary || student.school.group?.themeSecondary || null,
                  offlineAuthMaxDays: Number(
                      student.school.offlineAuthMaxDays ||
                          student.school.group?.offlineAuthMaxDays ||
                          0
                  ),
              }
            : null;

        const signedPassportPhoto = await resolveProtectedMediaUrl(
            student.passportPhoto,
            { schoolId: student.schoolId }
        );

        return portalJson({
            student: {
                ...student,
                passportPhoto: signedPassportPhoto,
                school: resolvedSchool,
            },
            school: resolvedSchool,
            activeSession: activeSession
                ? { id: activeSession.id, name: activeSession.name }
                : null,
            activeTerm: activeTerm
                ? { id: activeTerm.id, name: activeTerm.name }
                : null,
            sessions,
            subjects: enrolledSubjects,
            eNotes,
            publishedReports,
            allReportStatuses,
            mockExams,
            exams,
            announcements,
        });
    } catch (error) {
        console.error("[portal/student/bootstrap] Error:", error);
        return portalJson(
            { error: "Failed to load student portal workspace" },
            { status: 500 }
        );
    }
}

