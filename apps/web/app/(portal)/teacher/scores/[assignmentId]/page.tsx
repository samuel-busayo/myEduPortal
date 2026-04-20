import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ScoreEntryTable } from "./score-table";
import { BookOpen, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function ScoreEntryPage({ 
    params 
}: { 
    params: Promise<{ assignmentId: string }> 
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "TEACHER") redirect("/login");

    const { assignmentId } = await params;

    // 1. Fetch assignment details
    const assignment = await (prisma as any).teacherSubject.findUnique({
        where: { id: assignmentId },
        include: {
            subject: true,
            class: true,
            classArm: true,
            teacher: true
        }
    });

    if (!assignment || assignment.teacher.userId !== user.id) {
        return notFound();
    }

    // 2. Fetch Active Session & Term
    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        })
    ]);

    if (!activeSession || !activeTerm) {
        return (
            <div className="p-10 bg-amber-50 border-2 border-amber-200 rounded-3xl text-center shadow-sm">
                <h2 className="text-2xl font-black text-amber-800 uppercase tracking-tight">System Configuration Error</h2>
                <p className="text-amber-700 font-medium mt-2 max-w-md mx-auto">Either the Academic Session or Term is not set to "Active". Please contact the Admin to configure the current term before uploading scores.</p>
            </div>
        );
    }

    // 3. Fetch active Mocks for this term
    const activeMocks = await (prisma as any).mockExam.findMany({
        where: { termId: activeTerm.id, schoolId: user.schoolId, isActive: true },
        orderBy: { name: "asc" }
    });

    // 4. Fetch exclusions for this subject to filter out exempted students
    const exclusions = await (prisma as any).studentSubjectExclusion.findMany({
        where: { subjectId: assignment.subjectId }
    });
    const excludedStudentIds = new Set(exclusions.map((e: any) => e.studentId));

    // 5. Fetch Students for this Class/Arm
    const allStudents = await (prisma as any).studentProfile.findMany({
        where: {
            classId: assignment.classId,
            classArmId: assignment.classArmId || undefined,
            status: 'ACTIVE',
            schoolId: user.schoolId
        },
        include: {
            scores: {
                where: {
                    subjectId: assignment.subjectId,
                    sessionId: activeSession.id,
                    termId: activeTerm.id
                }
            },
            mockScores: {
                where: {
                    subjectId: assignment.subjectId,
                    mock: { termId: activeTerm.id }
                }
            }
        },
        orderBy: { lastName: 'asc' }
    });

    // 6. Filter out excluded students
    const students = allStudents.filter((s: any) => !excludedStudentIds.has(s.id));

    // 7. Fetch term submission status
    const submission = await (prisma as any).scoreSubmission.findUnique({
        where: {
            subjectId_classId_classArmId_termId_sessionId_schoolId: {
                subjectId: assignment.subjectId,
                classId: assignment.classId,
                classArmId: assignment.classArmId || null,
                termId: activeTerm.id,
                sessionId: activeSession.id,
                schoolId: user.schoolId
            }
        }
    });

    // 8. Fetch mock submission statuses
    const mockSubmissions = activeMocks.length > 0
        ? await (prisma as any).mockSubmission.findMany({
            where: {
                subjectId: assignment.subjectId,
                classId: assignment.classId,
                classArmId: assignment.classArmId || null,
                mockId: { in: activeMocks.map((m: any) => m.id) },
                schoolId: user.schoolId
            }
        })
        : [];

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                        <BookOpen className="h-3.5 w-3.5" /> {assignment.class.name} {assignment.classArm ? ` / ${assignment.classArm.name}` : ""}
                    </div>
                    <h1 className="flex items-center gap-3 text-2xl font-black tracking-tight text-slate-900 uppercase mt-0.5">
                        <Button asChild variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-900 shrink-0 -ml-2">
                            <Link href="/teacher/scores">
                                <ArrowLeft className="h-5 w-5" />
                            </Link>
                        </Button>
                        {assignment.subject.name} <span className="text-slate-900 font-black">RESULTS</span>
                    </h1>
                </div>
                <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl shadow-sm border border-slate-100">
                    <div className="h-9 w-9 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-bold text-sm">
                        {students.length}
                    </div>
                    <div className="text-[10px]">
                        <p className="text-slate-400 font-bold uppercase tracking-tighter leading-none">Total Students</p>
                        <p className="text-slate-900 font-black mt-0.5 uppercase">In Class</p>
                    </div>
                </div>
            </div>

            <ScoreEntryTable 
                initialStudents={students}
                subjectId={assignment.subjectId}
                classId={assignment.classId}
                classArmId={assignment.classArmId}
                sessionId={activeSession.id}
                termId={activeTerm.id}
                termName={activeTerm.name}
                teacherId={assignment.teacher.id}
                schoolId={user.schoolId}
                initialStatus={submission?.status || "DRAFT"}
                activeMocks={activeMocks}
                mockSubmissions={mockSubmissions}
            />
        </div>
    );
}
