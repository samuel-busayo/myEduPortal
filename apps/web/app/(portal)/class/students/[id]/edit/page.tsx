import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { StudentEditForm } from "./edit-form";
import { StudentWelfarePanel } from "@/components/welfare/student-welfare-panel";
import { getAuthorizedStudentWelfare } from "@/lib/welfare-service";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { formatStudentFullName } from "@/lib/utils";
import { resolveProtectedMediaUrl } from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";

export default async function StudentEditPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    // Verify class teacher assignment
    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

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

    student.passportPhoto = await resolveProtectedMediaUrl(student.passportPhoto, {
        schoolId: classTeacherRole.class.schoolId,
    });

    const welfareRes = await getAuthorizedStudentWelfare(
        {
            userId: String(user.id),
            name: String(user.name || "Class Teacher"),
            role: "TEACHER",
            schoolId: classTeacherRole.class.schoolId,
            groupId: user.groupId ? String(user.groupId) : null,
        },
        student.id
    );

    const fullName = formatStudentFullName(
        student.lastName,
        student.firstName,
        student.middleName
    );

    return (
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                <Link href="/class/students" className="text-primary hover:underline">
                    Class Roster
                </Link>
                <span className="text-slate-400">/</span>
                <span className="text-slate-900 truncate max-w-[240px]">{fullName}</span>
            </div>

            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Edit Student Profile
                        </span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-slate-100 text-slate-800 border border-slate-200 font-mono">
                            {student.admissionNumber}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 uppercase break-words">
                        {fullName}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium">
                        {classTeacherRole.class.name}{" "}
                        {student.classArm?.name || classTeacherRole.classArm?.name || "All Arms"} &bull; Update student biodata, guardian contact details, and passport photograph.
                    </p>
                </div>

                <Button
                    variant="outline"
                    asChild
                    className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50 self-start sm:self-center shrink-0"
                >
                    <Link href="/class/students">← Back to Roster</Link>
                </Button>
            </div>

            <StudentEditForm student={student} />

            {welfareRes.ok && (
                <StudentWelfarePanel initialData={welfareRes.data} />
            )}
        </div>
    );
}
