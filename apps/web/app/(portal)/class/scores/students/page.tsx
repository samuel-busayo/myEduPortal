import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { GraduationCap, TableProperties, Eye, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { StudentSearchInput } from "./student-search-input";
import { resolveActiveClassTeacher } from "@/lib/active-class";

export const dynamic = "force-dynamic";

export default async function ClassScoresStudentsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);

    if (!classTeacherRole) redirect("/class");


    // Parallelize school identity, activeSession, activeTerm, students, and fetchedSubjects
    const [school, activeSession, activeTerm, students, fetchedSubjects] = await Promise.all([
        (prisma as any).school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }).catch(() => null),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE"
            },
            include: {
                subjectExclusions: true
            },
            orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
        }),
        (prisma as any).subject.findMany({
            where: {
                classId: classTeacherRole.classId,
                status: "ACTIVE",
                ...(classTeacherRole.classArmId
                    ? { OR: [{ classArmId: null }, { classArmId: classTeacherRole.classArmId }] }
                    : {}),
            },
            orderBy: { name: 'asc' }
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

    // Deduplicate subjects by normalized name, prioritizing arm-specific over global
    const uniqueSubjectsMap = new Map();
    fetchedSubjects.forEach((sub: any) => {
        const normalizedName = sub.name.trim().toLowerCase();
        if (uniqueSubjectsMap.has(normalizedName)) {
            if (sub.classArmId && !uniqueSubjectsMap.get(normalizedName).classArmId) {
                uniqueSubjectsMap.set(normalizedName, sub);
            }
        } else {
            uniqueSubjectsMap.set(normalizedName, sub);
        }
    });
    const subjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) => a.name.localeCompare(b.name));

    // Parallelize score submissions and score presence queries
    const studentIds = students.map((s: any) => s.id);
    const [submissions, scores] = await Promise.all([
        (prisma as any).scoreSubmission.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                sessionId: activeSession?.id,
                termId: activeTerm?.id
            }
        }),
        (prisma as any).score.findMany({
            where: {
                studentId: { in: studentIds },
                sessionId: activeSession?.id,
                termId: activeTerm?.id
            },
            select: {
                studentId: true,
                subjectId: true
            }
        })
    ]);

    // Helper to determine status
    const getStatus = (studentId: string, subjectId: string) => {
        // Did the teacher submit scores for this subject?
        const submission = submissions.find((sub: any) => sub.subjectId === subjectId);
        
        if (submission) {
            return submission.status; // "PENDING", "APPROVED", etc.
        }

        // If no submission, check if there's any score record in Draft
        const hasScore = scores.some((s: any) => s.studentId === studentId && s.subjectId === subjectId);
        if (hasScore) return "DRAFT";

        return "NO_SCORE";
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                        <TableProperties className="h-3.5 w-3.5" /> Class Scores Management
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">Student Scores Progress</h1>
                    <p className="text-slate-400 font-medium italic text-xs">
                        Monitor individual score upload progress across all subjects.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <Button variant="outline" size="sm" asChild className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-9 gap-2 border-slate-200 shadow-sm">
                        <Link href="/class/scores/broadsheet">
                            <TableProperties className="h-4 w-4" /> View Broadsheet
                        </Link>
                    </Button>
                </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <StudentSearchInput />
                </div>

                <div className="divide-y divide-slate-100">
                    {students.map((student: any) => {
                        // Filter applicable subjects for this student (excluding opt-outs)
                        const applicableSubjects = subjects.filter((subject: any) => 
                            !student.subjectExclusions.some((excl: any) => excl.subjectId === subject.id)
                        );

                        // Check if ALL applicable subjects are APPROVED
                        const allApproved = applicableSubjects.length > 0 && applicableSubjects.every((subject: any) => {
                            const subStatus = getStatus(student.id, subject.id);
                            return subStatus === "APPROVED";
                        });

                        const totalCount = applicableSubjects.length;
                        let uploadedCount = 0;
                        applicableSubjects.forEach((subject: any) => {
                            if (getStatus(student.id, subject.id) !== "NO_SCORE") {
                                uploadedCount++;
                            }
                        });
                        const progressPercentage = totalCount === 0 ? 0 : Math.round((uploadedCount / totalCount) * 100);

                        return (
                            <div key={student.id} className="p-5 flex flex-col xl:flex-row xl:items-start gap-6 hover:bg-slate-50/50 transition-colors group">
                                {/* Student Info */}
                                <div className="flex items-center gap-4 xl:w-72 shrink-0">
                                    <div className="h-12 w-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 relative flex items-center justify-center">
                                        {student.passportPhoto ? (
                                            <Image 
                                                src={student.passportPhoto} 
                                                alt="Passport"
                                                fill
                                                className="object-cover"
                                            />
                                        ) : (
                                            <GraduationCap className="h-5 w-5 text-slate-400" />
                                        )}
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-black text-slate-900 uppercase">
                                            {student.lastName}, {student.firstName}
                                        </h3>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100 px-1.5 py-0.5 rounded">
                                                {student.admissionNumber}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Uploaded Progress */}
                                <div className="flex-1 xl:px-8 flex flex-col justify-center min-w-[200px]">
                                    {applicableSubjects.length > 0 ? (
                                        <div className="flex flex-col gap-2">
                                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-500">
                                                <span>Upload Progress</span>
                                                <span className={cn(
                                                    uploadedCount === totalCount ? "text-emerald-600" : "text-primary"
                                                )}>
                                                    {uploadedCount} / {totalCount} Subjects
                                                </span>
                                            </div>
                                            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                <div 
                                                    className={cn(
                                                        "h-full transition-all duration-500 rounded-full",
                                                        uploadedCount === totalCount ? "bg-emerald-500" : "bg-primary"
                                                    )}
                                                    style={{ width: `${progressPercentage}%` }}
                                                />
                                            </div>
                                            {totalCount > 0 && uploadedCount === totalCount && !allApproved && (
                                                <p className="text-[9px] font-bold text-amber-500 uppercase tracking-widest mt-0.5 text-right flex justify-end items-center gap-1">
                                                    Pending Admin Approval
                                                </p>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="text-xs font-medium italic text-slate-400">No applicable subjects.</span>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="shrink-0 flex items-center xl:justify-end xl:w-40 pt-2 xl:pt-0 border-t border-slate-100 xl:border-0 mt-2 xl:mt-0">
                                    <Button 
                                        asChild
                                        variant="outline"
                                        size="sm" 
                                        className="rounded-lg font-bold text-[10px] uppercase tracking-widest h-9 w-full xl:w-auto hover:bg-slate-100 hover:text-primary transition-all border-slate-200"
                                    >
                                        <Link href={`/class/scores/students/${student.id}`}>
                                            <Eye className="mr-1.5 h-3.5 w-3.5" /> View Details
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        );
                    })}

                    {students.length === 0 && (
                        <div className="p-16 text-center text-slate-500 font-medium italic bg-slate-50">
                            No students found in this class.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

