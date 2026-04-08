import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, User, BookOpen, School as SchoolIcon, Layout } from "lucide-react";
import Link from "next/link";
import { SubjectAssignmentSection } from "./subject-assignment-section";
import { ClassTeacherSection } from "./class-teacher-section";

export default async function TeacherAssignmentPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const teacher = await db.teacherProfile.findUnique({
        where: { id },
        include: {
            user: { select: { name: true, email: true, schoolId: true } },
            subjectAssignments: {
                include: {
                    subject: true,
                    class: true,
                    classArm: true
                }
            },
            classTeacherRoles: {
                include: {
                    class: true,
                    classArm: true
                }
            }
        }
    });

    if (!teacher || (teacher as any).user.schoolId !== user.schoolId && user.role !== "SUPERADMIN") {
        return notFound();
    }

    const [allClasses, allSubjects] = await Promise.all([
        db.class.findMany({
            where: { schoolId: user.schoolId },
            include: { arms: true },
            orderBy: { name: "asc" }
        }),
        db.subject.findMany({
            where: { class: { schoolId: user.schoolId } },
            orderBy: { name: "asc" }
        })
    ]);

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-16 max-w-5xl mx-auto">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 border-slate-200 text-slate-500 hover:text-slate-900 shadow-sm" asChild>
                    <Link href="/admin/teachers">
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                </Button>
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">Manage Assignments</h1>
                    <p className="text-slate-500 mt-1 font-medium">Assign subjects and class teacher roles to {teacher.user.name}.</p>
                </div>
            </div>

            {/* Teacher Info Card */}
            <Card className="shadow-sm border-slate-100 bg-white overflow-hidden rounded-2xl">
                <CardContent className="p-6">
                    <div className="flex items-center gap-4">
                        <div className="h-14 w-14 bg-primary/10 text-primary rounded-full flex items-center justify-center font-black text-xl">
                            {teacher.user.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">{teacher.user.name}</h2>
                            <p className="text-slate-500 text-sm font-medium">{teacher.user.email}</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <div className="grid gap-8 lg:grid-cols-1">
                {/* Section A: Subjects */}
                <SubjectAssignmentSection 
                    teacherProfileId={teacher.id}
                    existingAssignments={teacher.subjectAssignments}
                    allClasses={allClasses}
                    allSubjects={allSubjects}
                />

                {/* Section B: Class Teacher Role */}
                <ClassTeacherSection 
                    teacherProfileId={teacher.id}
                    teacherName={teacher.user.name}
                    existingRoles={teacher.classTeacherRoles}
                    allClasses={allClasses}
                />
            </div>
        </div>
    );
}
