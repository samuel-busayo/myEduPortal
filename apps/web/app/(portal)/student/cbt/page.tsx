import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { StudentCBTClient } from "./student-cbt-client";
import { Monitor } from "lucide-react";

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

    // Exams published/active for student's class
    const exams = await (prisma as any).exam.findMany({
        where: {
            schoolId: user.schoolId,
            classId: studentProfile.classId,
            classArmId: studentProfile.classArmId ?? null,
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

    // Student's completed submissions (synced from CBT app)
    const submissions = await (prisma as any).examSubmission.findMany({
        where: {
            studentId: studentProfile.id,
            syncStatus: "SYNCED",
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
                    question: { select: { id: true, body: true } },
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
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                    <Monitor className="h-3.5 w-3.5" /> Computer-Based Tests
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">CBT Exams</h1>
                <p className="text-slate-400 font-medium italic text-xs">View your upcoming exams and results.</p>
            </div>
            <StudentCBTClient exams={examsWithStatus} submissions={submissions} studentName={`${studentProfile.firstName} ${studentProfile.lastName}`} />
        </div>
    );
}
