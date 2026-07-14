import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GraduationCap, BarChart3, BookOpenText, FileText, UserCheck } from "lucide-react";
import Link from "next/link";
import { LinkChildSelfWidget } from "./link-child-widget";

export default async function ParentDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "PARENT" && user.role !== "SUPERADMIN") redirect("/login");

    const parent = await db.parentProfile.findUnique({
        where: { userId: user.id },
        include: {
            students: {
                include: {
                    class: true,
                    classArm: true
                }
            }
        }
    });

    const students = parent?.students || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            {/* Greeting */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">Parent Hub</h1>
                    <p className="text-slate-500 mt-1 font-medium">Welcome back! Manage and monitor your children's academic activities and progress.</p>
                </div>
                {students.length > 0 && (
                    <div className="shrink-0">
                        <LinkChildSelfWidget parentId={parent?.id || ""} />
                    </div>
                )}
            </div>

            {students.length === 0 ? (
                <Card className="shadow-lg border-slate-100 overflow-hidden rounded-2xl bg-white text-slate-900 max-w-xl">
                    <CardContent className="p-8 text-center space-y-4">
                        <div className="mx-auto h-16 w-16 bg-amber-50 rounded-2xl flex items-center justify-center border-2 border-amber-100 text-amber-500">
                            <GraduationCap className="h-8 w-8" />
                        </div>
                        <h2 className="text-lg font-black text-slate-800">No Connected Child Profiles</h2>
                        <p className="text-sm text-slate-500 font-medium leading-relaxed">
                            Your account is not linked to any student profile. Please contact the school administrator or link your child profile using their Admission ID below.
                        </p>
                        <div className="pt-2">
                            <LinkChildSelfWidget parentId={parent?.id || ""} />
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-6">
                    <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-primary" /> Registered Children ({students.length})
                    </h2>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {students.map((student) => {
                            const className = student.classArm
                                ? `${student.class.name} ${student.classArm.name}`
                                : student.class.name;

                            return (
                                <Card key={student.id} className="shadow-lg border-slate-100 hover:border-primary/20 hover:shadow-xl transition-all rounded-3xl bg-white overflow-hidden text-slate-900 flex flex-col justify-between">
                                    <CardHeader className="bg-slate-50/50 border-b p-6">
                                        <div className="flex items-center gap-4">
                                            <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-lg border border-primary/20 uppercase overflow-hidden relative shrink-0">
                                                {student.passportPhoto ? (
                                                    <img src={student.passportPhoto} alt={`${student.firstName} ${student.lastName} Passport`} className="h-full w-full object-cover" />
                                                ) : (
                                                    <span>{student.firstName[0]}{student.lastName[0]}</span>
                                                )}
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-black text-slate-900">{student.firstName} {student.lastName}</h3>
                                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-0.5">
                                                    Admission: {student.admissionNumber}
                                                </p>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        {/* Roster details */}
                                        <div className="grid grid-cols-2 gap-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                                            <div className="bg-slate-50/50 border rounded-xl p-3">
                                                <span>Active Class</span>
                                                <p className="text-sm font-black text-slate-800 mt-1">{className}</p>
                                            </div>
                                            <div className="bg-slate-50/50 border rounded-xl p-3">
                                                <span>Gender</span>
                                                <p className="text-sm font-black text-slate-800 mt-1 capitalize">{student.gender.toLowerCase()}</p>
                                            </div>
                                        </div>

                                        {/* Action buttons */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <Button asChild variant="outline" className="rounded-xl h-10 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 active:scale-95 text-xs">
                                                <Link href={`/parent/dashboard/e-notes?studentId=${student.id}`}>
                                                    <BookOpenText className="h-4 w-4 mr-1.5 shrink-0" /> E-Notes
                                                </Link>
                                            </Button>
                                            <Button asChild variant="outline" className="rounded-xl h-10 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 active:scale-95 text-xs">
                                                <Link href={`/parent/dashboard/performance?studentId=${student.id}`}>
                                                    <BarChart3 className="h-4 w-4 mr-1.5 shrink-0" /> Performance
                                                </Link>
                                            </Button>
                                            <Button asChild variant="outline" className="rounded-xl h-10 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 active:scale-95 text-xs">
                                                <Link href={`/parent/dashboard/reports?studentId=${student.id}`}>
                                                    <FileText className="h-4 w-4 mr-1.5 shrink-0" /> Report Sheet
                                                </Link>
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
