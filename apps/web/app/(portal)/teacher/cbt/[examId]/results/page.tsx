import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ResultsClient } from "@/app/(portal)/admin/cbt/[examId]/results/results-client";
import { Monitor, ChevronRight } from "lucide-react";
import Link from "next/link";

export default async function TeacherExamResultsPage({ params }: { params: Promise<{ examId: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const { examId } = await params;

    const teacherProfile = await (prisma as any).teacherProfile.findUnique({ where: { userId: user.id } });
    if (!teacherProfile) redirect("/teacher");

    const exam = await (prisma as any).exam.findFirst({
        where: { id: examId, schoolId: user.schoolId },
        include: {
            subject: { select: { name: true } },
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            _count: { select: { questions: true } },
        },
    });

    if (!exam) notFound();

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
        orderBy: [{ status: "asc" }, { score: "desc" }],
    });

    const gradedSubmissions = submissions.filter((s: any) => s.status === "GRADED" && s.score !== null);
    const ungradedCount = submissions.filter((s: any) => s.status !== "GRADED" || s.score === null).length;
    const scores = gradedSubmissions.map((s: any) => s.score ?? 0);
    const passMark = exam.passMark ?? 50;
    const stats = {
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
