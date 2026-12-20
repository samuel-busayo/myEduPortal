import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { resolveAssessmentCategory } from "@/lib/cbt-category";
import { portalJson, portalOptionsResponse, withPortalCors } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

// GET /api/cbt/export?examId=xxx
// Returns a CSV of all synced submissions for an exam
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const auth = await requireCampusPortalAuth(
        req,
        ["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"],
        searchParams.get("campusId") || undefined
    );
    if (!auth.ok) return auth.response;
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS", "COMPLIANCE_EXPORT"]);
    if (denied) return denied;
    const user = auth.context.user;
    const schoolId = auth.schoolId;

    const examId = searchParams.get("examId");
    if (!examId) return portalJson({ error: "examId required" }, { status: 400 });

    const exam = await (prisma as any).exam.findFirst({
        where: { id: examId, schoolId },
        include: {
            subject: { select: { name: true } },
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            questions: { select: { questionType: true } },
        },
    });
    if (!exam) return portalJson({ error: "Exam not found" }, { status: 404 });

    const classArmId = searchParams.get("classArmId");

    // Teacher scope check
    let submissionWhere: any = { examId, syncStatus: "SYNCED" };
    if (user.role === "TEACHER") {
        const teacherProfile = await (prisma as any).teacherProfile.findUnique({ where: { userId: user.id } });
        const assignments = teacherProfile && await (prisma as any).teacherSubject.findMany({
            where: { teacherId: teacherProfile.id, subjectId: exam.subjectId, classId: exam.classId },
        });
        if ((!assignments || assignments.length === 0) && exam.createdBy !== user.id) {
            return portalJson({ error: "Forbidden" }, { status: 403 });
        }

        if (assignments && assignments.length > 0) {
            const isAssigned = assignments.some((a: any) => {
                if (!a.classArmId) return true;
                if (exam.targetArmIds && exam.targetArmIds.length > 0) return exam.targetArmIds.includes(a.classArmId);
                if (exam.classArmId) return exam.classArmId === a.classArmId;
                return true;
            });
            if (!isAssigned && exam.createdBy !== user.id) {
                return portalJson({ error: "Forbidden" }, { status: 403 });
            }

            const hasFullClassAccess = assignments.some((a: any) => !a.classArmId);
            const assignedArmIds = assignments.map((a: any) => a.classArmId).filter(Boolean);

            if (!hasFullClassAccess && assignedArmIds.length > 0) {
                submissionWhere.student = {
                    classArmId: { in: assignedArmIds }
                };
            }
        }
    }

    if (classArmId) {
        if (!submissionWhere.student) {
            submissionWhere.student = {};
        }
        submissionWhere.student.classArmId = classArmId;
    }

    const submissions = await (prisma as any).examSubmission.findMany({
        where: submissionWhere,
        include: {
            student: {
                select: {
                    admissionNumber: true,
                    firstName: true,
                    lastName: true,
                    classArm: { select: { name: true } },
                },
            },
        },
        orderBy: { score: "desc" },
    });

    // Calculate ranks while sorted by score desc
    const submissionsWithRank = submissions.map((s: any, index: number) => ({
        ...s,
        rank: index + 1
    }));

    // Sort alphabetically by last name (A - Z)
    submissionsWithRank.sort((a: any, b: any) => {
        const lastNameA = (a.student?.lastName || "").trim().toLowerCase();
        const lastNameB = (b.student?.lastName || "").trim().toLowerCase();
        if (lastNameA !== lastNameB) {
            return lastNameA.localeCompare(lastNameB);
        }
        const firstNameA = (a.student?.firstName || "").trim().toLowerCase();
        const firstNameB = (b.student?.firstName || "").trim().toLowerCase();
        return firstNameA.localeCompare(firstNameB);
    });

    // Build CSV
    const headers = [
        "Rank", "Last Name", "First Name", "Admission No.",
        "Class Arm", "Score", "Total", "Percentage", "Submission Report", "Status", "Submitted At"
    ];

    const examCat = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions: exam.questions,
    });
    const isCbp = examCat === "CBP";
    const isCbe = examCat === "CBE";
    const hasManualGrading = isCbp || isCbe;

    const passMark = exam.passMark ?? 50;
    const rows = submissionsWithRank.map((s: any) => {
        const isGraded = hasManualGrading
            ? s.status === "GRADED" && s.score !== null && (isCbe ? s.percentage !== null : true)
            : s.score !== null || s.percentage !== null;

        const score = s.score ?? 0;
        const pct = s.percentage ?? (exam.totalScore > 0 ? (score / exam.totalScore) * 100 : 0);

        const scoreLabel = isGraded
            ? score.toFixed(2)
            : isCbe && s.score !== null
                ? `${score.toFixed(2)} (CBT Only)`
                : "Pending";
        const pctLabel = isGraded ? `${pct.toFixed(2)}%` : "Pending";
        const statusLabel = isGraded ? (pct >= passMark ? "Pass" : "Fail") : "Pending Grading";

        return [
            s.rank,
            s.student.lastName,
            s.student.firstName,
            s.student.admissionNumber ?? "",
            s.student.classArm?.name ?? "",
            scoreLabel,
            exam.totalScore,
            pctLabel,
            s.submissionMethod === "APP_EXIT" ? "Exiting CBT App" : "Normal Submission",
            statusLabel,
            s.submittedAt ? new Date(s.submittedAt).toLocaleString("en-GB") : "—",
        ];
    });

    const csvLines = [
        // Title row
        [`"${exam.title} — ${exam.subject.name} Results"`],
        [`"Class: ${exam.class.name}${exam.classArm ? " / " + exam.classArm.name : ""} | Total Score: ${exam.totalScore} | Pass Mark: ${passMark}%"`],
        [],
        headers.map(h => `"${h}"`),
        ...rows.map((row: (string | number)[]) => row.map(v => `"${v}"`)),
    ];

    const csv = csvLines.map(line => line.join(",")).join("\n");
    const filename = `${exam.title.replace(/[^a-zA-Z0-9]/g, "_")}_results.csv`;

    await recordAuditLog({
        schoolId,
        groupId: user.groupId,
        actorUserId: user.id,
        actorName: user.name,
        actorEmail: user.email,
        actorRole: user.role,
        action: "EXPORT_CBT_RESULTS_CSV",
        resourceType: "EXAM",
        resourceId: examId,
        ...extractRequestMeta(req),
        metadata: {
            title: exam.title,
            count: submissions.length,
            filename,
        },
    });

    return withPortalCors(
        new NextResponse(csv, {
            status: 200,
            headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": `attachment; filename="${filename}"`,
            },
        })
    );
}
