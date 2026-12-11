import { prisma as db } from "@/lib/db";
import { calculateGrade, type GradingSystem } from "@/lib/grading";
import {
    compileParentAssessmentAnalytics,
    formatSchoolCampusLabel,
} from "@/lib/parent-workspace";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

function getFallbackPerformanceGrade(total: number | null): { grade: string; remark: string } {
    if (total === null || total === undefined) return { grade: "N/A", remark: "Pending" };
    if (total >= 75) return { grade: "A", remark: "Excellent" };
    if (total >= 65) return { grade: "B", remark: "Good" };
    if (total >= 55) return { grade: "C", remark: "Credit" };
    if (total >= 45) return { grade: "D", remark: "Pass" };
    if (total >= 40) return { grade: "E", remark: "Weak Pass" };
    return { grade: "F", remark: "Fail" };
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["PARENT"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const parentProfile = await db.parentProfile.findUnique({
            where: { userId: auth.context.user.id },
            include: {
                students: {
                    where: { status: "ACTIVE" },
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        admissionNumber: true,
                        classId: true,
                        classArmId: true,
                        schoolId: true,
                        school: { select: { id: true, name: true, campusName: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                    },
                },
            },
        });

        const firstStudent = parentProfile?.students[0];
        if (!parentProfile || !firstStudent) {
            return portalJson({ error: "No linked wards found" }, { status: 404 });
        }

        const { searchParams } = new URL(req.url);
        const requestedStudentId = searchParams.get("studentId") || firstStudent.id;
        const activeStudent = parentProfile.students.find((s) => s.id === requestedStudentId);

        if (!activeStudent) {
            return portalJson({ error: "Selected ward does not belong to this parent account" }, { status: 403 });
        }

        const [scores, classTeacher, reportSettings, gradingSystems, assessmentAnalytics] =
            await Promise.all([
                db.score.findMany({
                    where: { studentId: activeStudent.id },
                    include: {
                        subject: { select: { id: true, name: true } },
                        session: { select: { id: true, name: true, startDate: true } },
                        term: { select: { id: true, name: true, startDate: true } },
                    },
                    orderBy: [{ session: { startDate: "desc" } }, { term: { startDate: "desc" } }],
                }),
                db.classTeacher.findFirst({
                    where: {
                        classId: activeStudent.classId,
                        OR: activeStudent.classArmId
                            ? [{ classArmId: activeStudent.classArmId }, { classArmId: null }]
                            : [{ classArmId: null }],
                    },
                    include: { teacher: { include: { user: { select: { name: true, email: true } } } } },
                }),
                db.reportSettings.findUnique({ where: { schoolId: activeStudent.schoolId } }),
                db.gradingSystem.findMany({
                    where: { schoolId: activeStudent.schoolId },
                    include: { rules: { orderBy: { minScore: "desc" } } },
                }),
                compileParentAssessmentAnalytics(activeStudent),
            ]);
        const preferredGrading: GradingSystem | null =
            gradingSystems.find((g) => g.id === reportSettings?.gradingSystemId) ??
            gradingSystems.find((g) => g.isDefault) ??
            gradingSystems[0] ??
            null;

        const groupsMap = new Map<
            string,
            {
                key: string;
                sessionId: string;
                sessionName: string;
                termId: string;
                termName: string;
                items: Array<{
                    subjectId: string;
                    subjectName: string;
                    caScore: number | null;
                    examScore: number | null;
                    totalScore: number | null;
                    grade: string;
                    remark: string;
                }>;
                average: number;
            }
        >();

        for (const sc of scores) {
            const key = `${sc.session.id}:${sc.term.id}`;
            if (!groupsMap.has(key)) {
                groupsMap.set(key, {
                    key,
                    sessionId: sc.session.id,
                    sessionName: sc.session.name,
                    termId: sc.term.id,
                    termName: sc.term.name,
                    items: [],
                    average: 0,
                });
            }
            const g = groupsMap.get(key)!;
            const total =
                sc.totalScore !== null
                    ? sc.totalScore
                    : sc.caScore !== null || sc.examScore !== null
                      ? (sc.caScore || 0) + (sc.examScore || 0)
                      : null;
            const graded =
                total !== null && preferredGrading
                    ? calculateGrade(total, preferredGrading)
                    : getFallbackPerformanceGrade(total);
            g.items.push({
                subjectId: sc.subject.id,
                subjectName: sc.subject.name,
                caScore: sc.caScore,
                examScore: sc.examScore,
                totalScore: total,
                grade: graded.grade,
                remark: graded.remark,
            });
        }

        const termGroups = Array.from(groupsMap.values()).map((g) => {
            const validItems = g.items.filter((it) => it.totalScore !== null);
            const validTotals = validItems.map((it) => it.totalScore as number);
            const avg = validTotals.length
                ? parseFloat((validTotals.reduce((a, b) => a + b, 0) / validTotals.length).toFixed(1))
                : 0;
            const bestItem = validItems.length
                ? [...validItems].sort((a, b) => (b.totalScore ?? 0) - (a.totalScore ?? 0))[0]
                : null;
            return {
                ...g,
                average: avg,
                bestSubject: bestItem
                    ? { subjectName: bestItem.subjectName, score: bestItem.totalScore }
                    : null,
            };
        });

        return portalJson({
            student: {
                ...activeStudent,
                campusName: formatSchoolCampusLabel(activeStudent.school),
            },
            classTeacher: classTeacher
                ? {
                      name: classTeacher.teacher.user.name,
                      email: classTeacher.teacher.user.email,
                  }
                : null,
            termGroups,
            assessmentAnalytics,
        });
    } catch (error) {
        console.error("[portal/parent/performance GET] Error:", error);
        return portalJson({ error: "Failed to load child academic performance" }, { status: 500 });
    }
}

