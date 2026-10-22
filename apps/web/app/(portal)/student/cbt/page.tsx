import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { StudentCBTClient } from "./student-cbt-client";
import { Sparkles, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function StudentCBTPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "STUDENT") redirect("/login");

    const studentProfile = await (prisma as any).studentProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, classId: true, classArmId: true, firstName: true, lastName: true },
    });
    if (!studentProfile) redirect("/student");

    const now = new Date();

    // Exams published/active for student's class.
    // OR logic: show class-wide exams (classArmId=null) AND exams for the student's specific arm.
    // This fixes two bugs:
    //   1. Students couldn't see PUBLISHED exams — the old exact-match on classArmId excluded class-wide exams
    //      for students who have an arm assigned, and arm-specific exams for students without an arm.
    //   2. Arm-leak bug — students in arm-B were seeing exams created only for arm-A, because the query
    //      was using a plain equality filter (classArmId: studentProfile.classArmId ?? null) which matched
    //      null on both sides when the student had no arm, showing all exams regardless of target arm.
    const armFilter = studentProfile.classArmId
        ? {
            OR: [
                { targetArmIds: { has: studentProfile.classArmId } },
                {
                    AND: [
                        { targetArmIds: { equals: [] } },
                        { classArmId: null }
                    ]
                },
                { classArmId: studentProfile.classArmId }
            ]
          }
        : {
            AND: [
                { targetArmIds: { equals: [] } },
                { classArmId: null }
            ]
          };

    const exams = await (prisma as any).exam.findMany({
        where: {
            schoolId: user.schoolId,
            classId: studentProfile.classId,
            ...armFilter,
            status: { in: ["PUBLISHED", "ACTIVE", "CLOSED"] },
        },
        include: {
            subject: { select: { name: true } },
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            _count: { select: { questions: true } },
        },
        orderBy: { startAt: "asc" },
    });

    // Student's completed submissions (synced from CBT app or rejected for retake)
    const submissions = await (prisma as any).examSubmission.findMany({
        where: {
            studentId: studentProfile.id,
            OR: [
                { syncStatus: "SYNCED" },
                { rejectionReason: { not: null } }
            ]
        },
        include: {
            exam: {
                include: {
                    subject: { select: { name: true } },
                    class: { select: { name: true } },
                    questions: {
                        include: { options: { orderBy: { label: "asc" } } },
                        orderBy: { orderIndex: "asc" },
                    },
                },
            },
            answers: {
                include: {
                    question: { select: { id: true, body: true, questionType: true, scoreValue: true, filePrompt: true } },
                    selectedOption: { select: { id: true, label: true, body: true } },
                },
            },
        },
        orderBy: { submittedAt: "desc" },
    });

    // Map submission state onto exam list
    const submissionMap = new Map(submissions.map((s: any) => [s.examId, s]));

    const examsWithStatus = exams.map((exam: any) => ({
        ...exam,
        submission: submissionMap.get(exam.id) ?? null,
        isUpcoming: new Date(exam.startAt) > now,
        isActive: new Date(exam.startAt) <= now && new Date(exam.endAt) >= now,
        isClosed: new Date(exam.endAt) < now,
    }));

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                        <Sparkles className="h-3.5 w-3.5 text-primary" /> Comprehensive Coursework & Examination Portal
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Assessment Hub</h1>
                    <p className="text-slate-500 font-medium text-xs">
                        View assignments and coursework, track deadlines, sit CBT exams, and review detailed question-by-question analytics.
                    </p>
                </div>

                <Button asChild variant="outline" size="sm" className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-9 gap-2 border-slate-200 self-start sm:self-center shadow-sm">
                    <Link href="/student">
                        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
                    </Link>
                </Button>
            </div>
            <StudentCBTClient exams={examsWithStatus} submissions={submissions} studentName={`${studentProfile.firstName} ${studentProfile.lastName}`} />
        </div>
    );
}
