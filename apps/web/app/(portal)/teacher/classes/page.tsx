import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { BookOpen, Users, ArrowRight, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function TeacherClassesPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    
    // We allow both TEACHER and CLASS_TEACHER to use this subject management page
    if (user.role !== "TEACHER") {
        // Double check if they are an admin, redirect them back
        if (user.role === "ADMIN" || user.role === "SUPERADMIN") redirect("/admin");
    }

    const [teacherProfile, school] = await Promise.all([
        (prisma as any).teacherProfile.findUnique({
            where: { userId: user.id },
            include: {
                subjectAssignments: {
                    include: {
                        subject: true,
                        class: true,
                        classArm: true
                    }
                }
            }
        }),
        user.schoolId ? prisma.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null)
    ]);

    const schoolThemeColor = school?.themePrimary || "#0284c7";

    if (!teacherProfile) {
        return (
            <div className="p-10 text-center flex flex-col items-center gap-4 bg-white rounded-3xl shadow-xl mt-10">
                <div className="h-16 w-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center">
                    <ShieldAlert className="h-8 w-8" />
                </div>
                <div>
                    <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">No Teacher Profile Found</h2>
                    <p className="text-slate-500 font-medium mt-1">Please contact your administrator to set up your profile.</p>
                </div>
                <Button asChild variant="outline" className="mt-4 rounded-xl font-bold">
                    <Link href="/teacher">Back to Dashboard</Link>
                </Button>
            </div>
        );
    }

    const assignments = teacherProfile.subjectAssignments;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                        <BookOpen className="h-3.5 w-3.5" /> Subject Management
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">My Subjects</h1>
                    <p className="text-slate-500 font-medium text-xs">Access student scores and record academic performance metrics.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" asChild className="rounded-xl font-bold h-9 text-xs">
                        <Link href="/teacher/scores">View Score Sheets</Link>
                    </Button>
                </div>
            </div>

            <div className="space-y-3">
                {assignments.map((assignment: any) => (
                    <Card key={assignment.id} className="overflow-hidden border-slate-100 border hover:border-primary transition-all group shadow-sm hover:shadow-md bg-white rounded-2xl">
                        <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                                <div className="h-12 w-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition-all">
                                    <BookOpen className="h-6 w-6" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <h3 className="text-base font-black text-slate-900 group-hover:text-primary transition-colors uppercase leading-tight">
                                            {assignment.subject.name}
                                        </h3>
                                        <span className="text-[9px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                                            {assignment.class.name}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <p className="text-slate-400 font-bold text-[10px] uppercase flex items-center gap-1.5 tracking-tight">
                                            <Users className="h-3 w-3" /> 
                                            Arm: <span className="text-slate-900 font-black">{assignment.classArm?.name || "Global"}</span>
                                        </p>
                                        <div className="h-1 w-1 rounded-full bg-slate-200" />
                                        <p className="text-slate-400 font-bold text-[10px] uppercase tracking-tight">
                                            Category: <span className="text-slate-600 font-black">{assignment.class.name}</span>
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <Button asChild className="bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[10px] shadow-sm shadow-slate-200">
                                    <Link href={`/teacher/scores/${assignment.id}`}>
                                        Begin Entry <ArrowRight className="ml-2 h-4 w-4" />
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </Card>
                ))}

                {assignments.length === 0 && (
                    <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                        <p className="text-slate-400 font-bold italic text-lg">No subjects have been assigned to your profile yet.</p>
                        <p className="text-slate-400 text-sm mt-2">Assignments are managed by the school administrator.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
