import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { StudentEditForm } from "./edit-form";
import { resolveActiveClassTeacher } from "@/lib/active-class";

export const dynamic = "force-dynamic";

export default async function StudentEditPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    // Verify class teacher assignment & fetch school theme in parallel
    const [{ active: classTeacherRole }, school] = await Promise.all([
        resolveActiveClassTeacher(user.id),
        user.schoolId ? prisma.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null)
    ]);
    if (!classTeacherRole) redirect("/class");

    const schoolThemeColor = school?.themePrimary || "#0284c7";

    // Fetch the student — must belong to teacher's class/arm
    const student = await (prisma as any).studentProfile.findFirst({
        where: {
            id,
            classId: classTeacherRole.classId,
            ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
        },
        include: {
            user: { select: { email: true } },
            classArm: true,
        },
    });

    if (!student) redirect("/class/students");

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10 max-w-4xl mx-auto">
            {/* Page Header */}
            <div 
                className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm space-y-3"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <Button variant="ghost" size="sm" asChild className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-900 -ml-2">
                    <Link href="/class/students">
                        <ArrowLeft className="h-4 w-4 mr-1" /> Back to Class
                    </Link>
                </Button>
                <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest leading-none">
                    <GraduationCap className="h-3.5 w-3.5" /> Edit Student Record
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
                    {student.lastName}, {student.firstName}
                    {student.middleName ? ` ${student.middleName}` : ""}
                </h1>
                <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">
                    Admission No: <span className="font-mono text-slate-800">{student.admissionNumber}</span> &bull; {classTeacherRole.class.name} {classTeacherRole.classArm?.name ?? "All Arms"}
                </p>
            </div>

            <StudentEditForm student={student} />
        </div>
    );
}
