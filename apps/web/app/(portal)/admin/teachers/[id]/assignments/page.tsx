import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { SubjectAssignmentSection } from "./subject-assignment-section";
import { ClassTeacherSection } from "./class-teacher-section";

export default async function TeacherAssignmentPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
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
                    classArm: true,
                },
            },
            classTeacherRoles: {
                include: {
                    class: true,
                    classArm: true,
                },
            },
        },
    });

    if (
        !teacher ||
        ((teacher as any).user.schoolId !== user.schoolId && user.role !== "SUPERADMIN")
    ) {
        return notFound();
    }

    const [school, allClasses, allSubjects] = await Promise.all([
        db.school.findUnique({
            where: { id: user.schoolId },
            select: { name: true, themePrimary: true },
        }),
        db.class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            include: { arms: { orderBy: { name: "asc" } } },
            orderBy: { name: "asc" },
        }),
        db.subject.findMany({
            where: { class: { schoolId: user.schoolId }, status: "ACTIVE" },
            orderBy: { name: "asc" },
        }),
    ]);

    const themePrimary = school?.themePrimary || "#1d4ed8";
    const initials = (teacher.user.name || "ST")
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    return (
        <div className="space-y-6 pb-16 max-w-5xl mx-auto">
            {/* Breadcrumb */}
            <div className="flex items-center justify-between">
                <Link
                    href="/admin/teachers"
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
                >
                    &larr; Back to Teachers Directory
                </Link>
                <span className="text-xs font-medium text-slate-400">
                    {school?.name || "School Portal"}
                </span>
            </div>

            {/* Teacher Summary Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm shrink-0">
                        {initials}
                    </div>
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Manage Staff Allocations
                        </p>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                            {teacher.user.name}
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {teacher.user.email}
                            {teacher.phone ? ` · ${teacher.phone}` : ""}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                    <div className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-center">
                        <p className="text-[11px] font-medium text-slate-500">Class Roles</p>
                        <p className="text-base font-bold text-slate-900 tabular-nums">
                            {teacher.classTeacherRoles.length}
                        </p>
                    </div>
                    <div className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-center">
                        <p className="text-[11px] font-medium text-slate-500">Subject Slots</p>
                        <p className="text-base font-bold text-slate-900 tabular-nums">
                            {teacher.subjectAssignments.length}
                        </p>
                    </div>
                </div>
            </div>

            {/* Allocations Workspace */}
            <div className="space-y-6">
                <ClassTeacherSection
                    teacherProfileId={teacher.id}
                    teacherName={teacher.user.name}
                    existingRoles={teacher.classTeacherRoles}
                    allClasses={allClasses}
                    themePrimary={themePrimary}
                />

                <SubjectAssignmentSection
                    teacherProfileId={teacher.id}
                    existingAssignments={teacher.subjectAssignments}
                    allClasses={allClasses}
                    allSubjects={allSubjects}
                    themePrimary={themePrimary}
                />
            </div>
        </div>
    );
}
