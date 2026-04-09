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

    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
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
    });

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
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                    <BookOpen className="h-3.5 w-3.5" /> Subject Management
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">My Classes & Subjects</h1>
                <p className="text-slate-400 font-medium italic text-xs">Access student scores and record academic performance metrics.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {assignments.map((assignment: any) => (
                    <Card key={assignment.id} className="overflow-hidden border-slate-100 border hover:border-indigo-600 transition-all group shadow-sm hover:shadow-md bg-white rounded-xl">
                        <div className="p-4 space-y-3">
                            <div className="flex items-start justify-between">
                                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                                    <BookOpen className="h-4 w-4" />
                                </div>
                                <span className="text-[10px] font-black uppercase text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md">
                                    {assignment.class.name}
                                </span>
                            </div>
                            
                            <div>
                                <h3 className="text-base font-black text-slate-900 group-hover:text-indigo-600 transition-colors uppercase leading-tight truncate">
                                    {assignment.subject.name}
                                </h3>
                                <p className="text-slate-400 font-bold text-[10px] uppercase mt-1 flex items-center gap-1.5 tracking-tighter">
                                    <Users className="h-3.5 w-3.5" /> 
                                    Arm: <span className="text-slate-900 font-black">{assignment.classArm?.name || "Global"}</span>
                                </p>
                            </div>

                            <Button asChild className="w-full bg-slate-900 hover:bg-indigo-600 text-white rounded-lg h-9 font-bold transition-all mt-1 uppercase tracking-widest text-[9px]">
                                <Link href={`/teacher/scores/${assignment.id}`}>
                                    Begin Entry <ArrowRight className="ml-2 h-3.5 w-3.5" />
                                </Link>
                            </Button>
                        </div>
                    </Card>
                ))}

                {assignments.length === 0 && (
                    <div className="col-span-full bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                        <p className="text-slate-400 font-bold italic text-lg">No subjects have been assigned to your profile yet.</p>
                        <p className="text-slate-400 text-sm mt-2">Assignments are managed by the school administrator.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
