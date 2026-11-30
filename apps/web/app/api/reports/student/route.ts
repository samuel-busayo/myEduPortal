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
    const schoolId = auth.context.activeSchoolId || user.schoolId;

    if (user.role === "STUDENT" && user.studentProfileId !== studentId) {
        return portalJson({ error: "Forbidden" }, { status: 403 });
    }
    if (user.role === "PARENT") {
        const parentProfile = await db.parentProfile.findUnique({
            where: { userId: user.id },
            include: { students: { select: { id: true } } },
        });
        if (!parentProfile?.students.some(s => s.id === studentId)) {
            return portalJson({ error: "Forbidden" }, { status: 403 });
        }
    }
    if (!schoolId) {
        return portalJson({ error: "School context required" }, { status: 400 });
    }

    // 1. Fetch scores
    const scores = await db.score.findMany({
        where: { studentId, termId, sessionId },
        include: { subject: { select: { name: true } } }
    });

    // 2. Resolve grading system:
    //    Priority: reportSettings.gradingSystemId → school's isDefault grading system → null
    const reportSettings = await db.reportSettings.findUnique({
        where: { schoolId }
    });

    let gradingSystem: any = null;

    if (reportSettings?.gradingSystemId) {
        gradingSystem = await db.gradingSystem.findUnique({
            where: { id: reportSettings.gradingSystemId },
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
        const ca = Number(score.caScore) || 0;
        const exam = Number(score.examScore) || 0;
        const total = ca + exam;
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
                // Sum each classmate's total scores for this term+session
                const classmatesRaw = await db.score.groupBy({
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
