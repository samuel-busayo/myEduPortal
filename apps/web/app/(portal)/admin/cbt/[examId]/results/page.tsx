import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ResultsClient } from "./results-client";
import { Monitor, ChevronRight } from "lucide-react";
import Link from "next/link";

export default async function ExamResultsPage({ params }: { params: Promise<{ examId: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const { examId } = await params;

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

    const submissions = await (prisma as any).examSubmission.findMany({
        where: {
            examId,
            OR: [
                { syncStatus: "SYNCED" },
                { rejectionReason: { not: null } }
            ]
        },
        include: {
            student: {
                select: {
                    id: true,
                    admissionNumber: true,
                    firstName: true,
                    lastName: true,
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

    // Compute stats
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
            {/* Breadcrumb */}
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <Monitor className="h-3 w-3 text-primary" />
                <Link href="/admin/cbt" className="text-primary hover:underline">CBT Exams</Link>
                <ChevronRight className="h-3 w-3" />
                <Link href={`/admin/cbt/${examId}`} className="text-primary hover:underline truncate max-w-[140px]">{exam.title}</Link>
                <ChevronRight className="h-3 w-3" />
                <span className="text-slate-600">Results</span>
            </div>

            <ResultsClient exam={exam} submissions={submissions} stats={stats} role={user.role} />
        </div>
    );
}
