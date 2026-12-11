import { prisma as db } from "@/lib/db";
import { calculateGrade } from "@/lib/grading";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const termId = searchParams.get("termId");
    const sessionId = searchParams.get("sessionId");
    const mockId = searchParams.get("mockId");

    const auth = await authenticatePortalApiRequest(
        req,
        ["STUDENT", "PARENT", "ADMIN", "DIRECTOR", "TEACHER", "SUPERADMIN"],
        searchParams.get("campusId") || searchParams.get("schoolId") || undefined
    );
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    if (!studentId || !termId || !sessionId) {
        return portalJson({ error: "Missing parameters" }, { status: 400 });
    }

    const user = auth.context.user;
    let schoolId = auth.context.activeSchoolId || user.schoolId;

    if (user.role === "STUDENT" && user.studentProfileId !== studentId) {
        return portalJson({ error: "Forbidden" }, { status: 403 });
    }
    if (user.role === "PARENT") {
        const parentProfile = await db.parentProfile.findUnique({
            where: { userId: user.id },
            include: { students: { select: { id: true, schoolId: true } } },
        });
        const matchedChild = parentProfile?.students.find((s) => s.id === studentId);
        if (!matchedChild) {
            return portalJson({ error: "Forbidden" }, { status: 403 });
        }
        schoolId = matchedChild.schoolId;
    }
    if (!schoolId) {
        return portalJson({ error: "School context required" }, { status: 400 });
    }

    if ((user.role === "STUDENT" || user.role === "PARENT") && !mockId) {
        const publishRecord = await db.studentReportStatus.findUnique({
            where: { studentId_termId_sessionId: { studentId, termId, sessionId } },
            select: { isPublished: true },
        });
        if (!publishRecord?.isPublished) {
            return portalJson(
                { error: "This termly report card has not yet been published by your school." },
                { status: 403 }
            );
        }
    }

    // 1. Fetch scores (Termly vs Mock Exam)
    const scores: any[] = mockId
        ? await db.mockScore.findMany({
            where: { studentId, mockId, mock: { termId, sessionId } },
            include: { subject: { select: { name: true } } },
        })
        : await db.score.findMany({
            where: { studentId, termId, sessionId },
            include: { subject: { select: { name: true } } },
        });

    // 2. Resolve grading system:
    //    Priority: mock.gradingSystemId (when mockId) → reportSettings.gradingSystemId → school's isDefault grading system → null
    const [reportSettings, mockExam] = await Promise.all([
        db.reportSettings.findUnique({ where: { schoolId } }),
        mockId
            ? db.mockExam.findUnique({
                where: { id: mockId },
                select: { name: true, gradingSystemId: true },
            })
            : Promise.resolve(null),
    ]);

    let gradingSystem: any = null;
    const preferredGradingId = mockExam?.gradingSystemId || reportSettings?.gradingSystemId;

    if (preferredGradingId) {
        gradingSystem = await db.gradingSystem.findUnique({
            where: { id: preferredGradingId },
            include: { rules: { orderBy: { minScore: "desc" } } }
        });
    }

    if (!gradingSystem) {
        gradingSystem = await db.gradingSystem.findFirst({
            where: { schoolId, isDefault: true },
            include: { rules: { orderBy: { minScore: "desc" } } }
        });
    }

    // 3. Format breakdown
    const breakdown = scores.map(score => {
        const ca = mockId ? 0 : Number(score.caScore) || 0;
        const exam = Number(score.examScore) || 0;
        const total = mockId ? exam : ca + exam;
        const { grade, remark } = calculateGrade(total, gradingSystem);

        return {
            subject: (score as any).subject?.name || "Unknown",
            ca,
            exam,
            total,
            grade,
            remark
        };
    });

    // 4. Calculate summary stats
    const totalSubjects = breakdown.length;
    const totalScore = breakdown.reduce((acc, curr) => acc + curr.total, 0);
    const averageScore = totalSubjects > 0
        ? parseFloat((totalScore / totalSubjects).toFixed(2))
        : 0;

    // 5. Calculate class position/ranking
    let position: number | null = null;
    if (scores.length > 0) {
        try {
            const student = await db.studentProfile.findUnique({
                where: { id: studentId },
                select: { classId: true, classArmId: true }
            });

            if (student) {
                // Sum each classmate's total scores for this term+session (or mock exam)
                const classmatesRaw = mockId
                    ? await db.mockScore.groupBy({
                        by: ["studentId"],
                        where: {
                            mockId,
                            student: {
                                classId: student.classId,
                                classArmId: student.classArmId,
                                status: "ACTIVE"
                            }
                        },
                        _sum: { totalScore: true }
                    })
                    : await db.score.groupBy({
                        by: ["studentId"],
                        where: {
                            termId,
                            sessionId,
                            student: {
                                classId: student.classId,
                                classArmId: student.classArmId,
                                status: "ACTIVE"
                            }
                        },
                        _sum: { totalScore: true }
                    });

                const thisTotal = (classmatesRaw as any[]).find(s => s.studentId === studentId)?._sum?.totalScore ?? 0;
                const allTotals = (classmatesRaw as any[]).map(s => s._sum?.totalScore ?? 0).sort((a: number, b: number) => b - a);
                position = allTotals.findIndex((t: number) => t <= thisTotal) + 1;
            }
        } catch {
            // Position is optional — don't fail the request
        }
    }

    return portalJson({
        breakdown,
        summary: {
            totalScore,
            averageScore,
            totalSubjects,
            position,
            gradingSystemName: gradingSystem?.name || "School Default"
        }
    });
}
