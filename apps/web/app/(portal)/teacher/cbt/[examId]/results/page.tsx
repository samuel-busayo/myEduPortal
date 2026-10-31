import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ResultsClient } from "@/app/(portal)/admin/cbt/[examId]/results/results-client";
import { Monitor, ChevronRight } from "lucide-react";
import Link from "next/link";

import { resolveAssessmentCategory } from "@/lib/cbt-category";

export default async function TeacherExamResultsPage({ params }: { params: Promise<{ examId: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const { examId } = await params;

    const [teacherProfile, exam] = await Promise.all([
        (prisma as any).teacherProfile.findUnique({ where: { userId: user.id } }),
        (prisma as any).exam.findFirst({
            where: { id: examId, schoolId: user.schoolId },
            include: {
                subject: { select: { name: true } },
                class: { select: { name: true } },
                classArm: { select: { name: true } },
                questions: { select: { id: true, questionType: true, scoreValue: true } },
                _count: { select: { questions: true } },
            },
        })
    ]);

    if (!teacherProfile) redirect("/teacher");
    if (!exam) notFound();
 
    const examCategory = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions: exam.questions,
    });
    const isCbe = examCategory === "CBE";
    const isCbp = examCategory === "CBP";
    const isCbt = examCategory === "CBT";
    const hasManualGrading = isCbp || isCbe;

    // For pure CBT ONLY: Auto-heal any legacy submissions that were marked as SUBMITTED instead of GRADED
    // NEVER touch CBP or CBE submissions — they require manual teacher rubric evaluation!
    if (isCbt) {
        try {
            await (prisma as any).examSubmission.updateMany({
                where: {
                    examId,
                    status: "SUBMITTED",
                    score: { not: null },
                },
                data: { status: "GRADED" },
            });
        } catch (e) {
            console.warn("Auto-heal legacy CBT submissions skipped:", e);
        }
    } else if (isCbp) {
        // Auto-heal CBP submissions falsely marked as GRADED by the auto-heal bug with score 0
        try {
            await (prisma as any).examSubmission.updateMany({
                where: {
                    examId,
                    status: "GRADED",
                    OR: [
                        { score: null },
                        { score: 0, percentage: 0 },
                    ],
                },
                data: {
                    status: "SUBMITTED",
                    score: null,
                    percentage: null,
                    grade: null,
                },
            });
        } catch (e) {
            console.warn("CBP auto-reset error:", e);
        }
    } else if (isCbe) {
        // Auto-heal CBE submissions falsely marked as GRADED when practical portion is still ungraded (percentage is null)
        try {
            await (prisma as any).examSubmission.updateMany({
                where: {
                    examId,
                    status: "GRADED",
                    percentage: null,
                },
                data: {
                    status: "SUBMITTED",
                },
            });
        } catch (e) {
            console.warn("CBE auto-reset error:", e);
        }
    }

    // Verify teacher assignment and get assigned arms
    const assignments = await (prisma as any).teacherSubject.findMany({
        where: { teacherId: teacherProfile.id, subjectId: exam.subjectId, classId: exam.classId },
    });
    if (assignments.length === 0) redirect("/teacher/cbt");

    const isAssigned = assignments.some((a: any) => {
        if (!a.classArmId) return true; // Assigned to whole class
        if (exam.targetArmIds && exam.targetArmIds.length > 0) {
            return exam.targetArmIds.includes(a.classArmId);
        }
        if (exam.classArmId) {
            return exam.classArmId === a.classArmId;
        }
        return true; 
    });
    if (!isAssigned) redirect("/teacher/cbt");

    const hasFullClassAccess = assignments.some((a: any) => !a.classArmId);
    const assignedArmIds = assignments.map((a: any) => a.classArmId).filter(Boolean);

    const submissionWhere: any = {
        examId,
        OR: [
            { syncStatus: "SYNCED" },
            { rejectionReason: { not: null } }
        ]
    };
    if (!hasFullClassAccess && assignedArmIds.length > 0) {
        submissionWhere.student = {
            classArmId: { in: assignedArmIds }
        };
    }

    const submissions = await (prisma as any).examSubmission.findMany({
        where: submissionWhere,
        include: {
            student: {
                select: {
                    id: true, admissionNumber: true,
                    firstName: true, lastName: true,
                    classArm: { select: { id: true, name: true } },
                },
            },
            answers: {
                include: {
                    question: {
                        select: {
                            id: true,
                            body: true,
                            questionType: true,
                            scoreValue: true,
                            filePrompt: true,
                            orderIndex: true,
                        },
                    },
                    selectedOption: {
                        select: {
                            id: true,
                            label: true,
                            body: true,
                        },
                    },
                },
                orderBy: { question: { orderIndex: "asc" } },
            },
        },
        orderBy: hasManualGrading
            ? [{ status: "asc" }, { score: "desc" }]
            : [{ score: "desc" }],
    });

    // Auto-calculate any pure CBT submission missing score/percentage from objective answers
    // STRICT GUARD: Practical (CBP) and Combined (CBE) coursework MUST NEVER be auto-graded here
    if (isCbt) {
        for (const sub of submissions) {
            const subHasPractical = sub.answers?.some((a: any) => (a.question?.questionType || "").toUpperCase() === "PRACTICAL" || !!a.openAnswer || !!a.fileUploadUrl);
            if (subHasPractical) continue;

            if (sub.score === null && sub.answers && sub.answers.length > 0) {
                let computed = 0;
                for (const ans of sub.answers) {
                    if (ans.isCorrect) computed += (ans.question?.scoreValue ?? 0);
                }
                const pct = exam.totalScore > 0 ? (computed / exam.totalScore) * 100 : 0;
                sub.score = computed;
                sub.percentage = parseFloat(pct.toFixed(2));
                sub.status = "GRADED";
                (prisma as any).examSubmission.update({
                    where: { id: sub.id },
                    data: { score: computed, percentage: parseFloat(pct.toFixed(2)), status: "GRADED" },
                }).catch(() => {});
            } else if (sub.status !== "GRADED" && sub.score !== null) {
                sub.status = "GRADED";
            }
        }
    }

    const passMark = exam.passMark ?? 50;
    let stats;
    if (hasManualGrading) {
        const gradedSubmissions = submissions.filter((s: any) => s.status === "GRADED" && s.score !== null && (isCbe ? s.percentage !== null : true));
        const ungradedCount = submissions.filter((s: any) => s.status !== "GRADED" || s.score === null || (isCbe && s.percentage === null)).length;
        const scores = gradedSubmissions.map((s: any) => s.score ?? 0);
        stats = {
            total: submissions.length,
            ungraded: ungradedCount,
            graded: gradedSubmissions.length,
            passed: gradedSubmissions.filter((s: any) => (s.percentage ?? 0) >= passMark).length,
            failed: gradedSubmissions.filter((s: any) => (s.percentage ?? 0) < passMark).length,
            avgScore: scores.length
                ? parseFloat((scores.reduce((a: number, b: number) => a + b, 0) / scores.length).toFixed(2))
                : 0,
            highestScore: scores.length ? Math.max(...scores) : 0,
            lowestScore: scores.length ? Math.min(...scores) : 0,
        };
    } else {
        const scores = submissions.map((s: any) => s.score ?? 0);
        stats = {
            total: submissions.length,
            ungraded: 0,
            graded: submissions.length,
            passed: submissions.filter((s: any) => (s.percentage ?? 0) >= passMark).length,
            failed: submissions.filter((s: any) => (s.percentage ?? 0) < passMark).length,
            avgScore: scores.length
                ? parseFloat((scores.reduce((a: number, b: number) => a + b, 0) / scores.length).toFixed(2))
                : 0,
            highestScore: scores.length ? Math.max(...scores) : 0,
            lowestScore: scores.length ? Math.min(...scores) : 0,
        };
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <Monitor className="h-3 w-3 text-primary" />
                <Link href="/teacher/cbt" className="text-primary hover:underline">My CBT Exams</Link>
                <ChevronRight className="h-3 w-3" />
                <Link href={`/teacher/cbt/${examId}`} className="text-primary hover:underline truncate max-w-[140px]">{exam.title}</Link>
                <ChevronRight className="h-3 w-3" />
                <span className="text-slate-600">Results</span>
            </div>
            <ResultsClient exam={exam} submissions={submissions} stats={stats} role={user.role} />
        </div>
    );
}
