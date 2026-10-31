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

    // 1. Initial parallel batch: assignment, school, active session, active term
    const [assignment, school, activeSession, activeTerm] = await Promise.all([
        (prisma as any).teacherSubject.findUnique({
            where: { id: assignmentId },
            include: {
                subject: true,
                class: true,
                classArm: true,
                teacher: true
            }
        }),
        user.schoolId ? prisma.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#0284c7";

    if (!assignment || assignment.teacher.userId !== user.id) {
        return notFound();
    }

    if (!activeSession || !activeTerm) {
        return (
            <div className="p-10 bg-amber-50 border-2 border-amber-200 rounded-3xl text-center shadow-sm">
                <h2 className="text-2xl font-black text-amber-800 uppercase tracking-tight">System Configuration Error</h2>
                <p className="text-amber-700 font-medium mt-2 max-w-md mx-auto">Either the Academic Session or Term is not set to "Active". Please contact the Admin to configure the current term before uploading scores.</p>
            </div>
        );
    }

    // 2. Secondary parallel batch: active mocks, subject exclusions, students with scores, and submission status
    const [activeMocks, exclusions, allStudents, submission] = await Promise.all([
        (prisma as any).mockExam.findMany({
            where: { termId: activeTerm.id, schoolId: user.schoolId, isActive: true },
            orderBy: { name: "asc" }
        }),
        (prisma as any).studentSubjectExclusion.findMany({
            where: { subjectId: assignment.subjectId }
        }),
        (prisma as any).studentProfile.findMany({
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
        }),
        (prisma as any).scoreSubmission.findFirst({
            where: {
                subjectId: assignment.subjectId,
                classId: assignment.classId,
                classArmId: assignment.classArmId ?? null,
                termId: activeTerm.id,
                sessionId: activeSession.id,
                schoolId: user.schoolId
            }
        })
    ]);

    const excludedStudentIds = new Set(exclusions.map((e: any) => e.studentId));
    const students = allStudents.filter((s: any) => !excludedStudentIds.has(s.id));

    // 3. Fetch mock submission statuses if mocks exist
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
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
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
                <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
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
