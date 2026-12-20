import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GraduationCap, BarChart3, BookOpenText, FileText, HeartPulse, ShieldCheck, UserCheck, UserCog } from "lucide-react";
import Link from "next/link";
import { LinkChildSelfWidget } from "./link-child-widget";
import { UniPortTryoutSection } from "@/components/uniport-tryout-section";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";

export default async function ParentDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "PARENT" && user.role !== "SUPERADMIN") redirect("/login");

    const [parent, school] = await Promise.all([
        db.parentProfile.findUnique({
            where: { userId: user.id },
            include: {
                students: {
                    include: {
                        school: { select: { id: true, name: true, campusName: true } },
                        class: {
                            include: {
                                classTeachers: {
                                    include: { teacher: true },
                                    where: { classArmId: null },
                                    take: 1,
                                }
                            }
                        },
                        classArm: {
                            include: {
                                classTeachers: {
                                    include: { teacher: true },
                                    take: 1,
                                }
                            }
                        },
                    }
                }
            }
        }),
        user.schoolId ? db.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null)
    ]);

    const schoolThemeColor = school?.themePrimary || "#0284c7";
    const students = await hydrateStudentsPassportPhotos(parent?.students || []);

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            {/* Greeting Hero (Left-to-Right) */}
            <PortalHeroHeader
                themeColor={school?.themePrimary || undefined}
                badge="Family Portal"
                badgeIcon={<GraduationCap className="h-3.5 w-3.5" />}
                title={<span className="uppercase">Parent Hub</span>}
                subtitle="Welcome back! Manage and monitor your children's academic activities and progress."
                metaPills={
                    <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200 inline-flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-primary" />
                        Registered Children: {students.length}
                    </span>
                }
                actions={
                    students.length > 0 ? (
                        <LinkChildSelfWidget parentId={parent?.id || ""} />
                    ) : undefined
                }
            />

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

                            // Resolve class teacher: prefer arm-specific, fall back to class-level
                            const armTeacher = (student.classArm as any)?.classTeachers?.[0]?.teacher;
                            const classLevelTeacher = (student.class as any)?.classTeachers?.[0]?.teacher;
                            const classTeacher = armTeacher ?? classLevelTeacher;
                            const classTeacherName = classTeacher
                                ? `${classTeacher.firstName} ${classTeacher.lastName}`.trim()
                                : null;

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
                                                {(student as any).school && (
                                                    <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                                                        {(student as any).school.campusName || (student as any).school.name}
                                                    </span>
                                                )}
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

                                        {/* Class Teacher Badge */}
                                        <div className={`flex items-center gap-3 rounded-2xl px-4 py-3 border ${classTeacherName ? "bg-indigo-50/60 border-indigo-100" : "bg-slate-50 border-slate-200"}`}>
                                            <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${classTeacherName ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-400"}`}>
                                                <UserCog className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none mb-0.5">Class Teacher</p>
                                                <p className={`text-sm font-black leading-tight ${classTeacherName ? "text-indigo-700" : "text-slate-400 italic font-medium"}`}>
                                                    {classTeacherName ?? "Not assigned yet"}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Action buttons */}
                                        <div className="grid grid-cols-2 gap-2.5">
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
                                            <Button asChild variant="outline" className="rounded-xl h-10 border-rose-200 text-rose-700 font-bold hover:bg-rose-50 active:scale-95 text-xs">
                                                <Link href={`/parent/dashboard/welfare?studentId=${student.id}`}>
                                                    <HeartPulse className="h-4 w-4 mr-1.5 shrink-0" /> Health &amp; Conduct
                                                </Link>
                                            </Button>
                                            <Button asChild variant="outline" className="col-span-2 rounded-xl h-10 border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-50 active:scale-95 text-xs">
                                                <Link href={`/parent/dashboard/consents?studentId=${student.id}`}>
                                                    <ShieldCheck className="h-4 w-4 mr-1.5 shrink-0" /> Privacy &amp; NDPA Consents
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

            <UniPortTryoutSection role="PARENT" />
        </div>
    );
}
