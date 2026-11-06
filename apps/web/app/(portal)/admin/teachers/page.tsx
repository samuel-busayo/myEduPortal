import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BulkUploadButton } from "./bulk-upload";
import { TeacherExportPdf } from "./teacher-export-pdf";
import { TeacherDirectoryTable } from "./teacher-directory-table";

export default async function TeachersDirectoryPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) {
        return (
            <div className="p-8 rounded-xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-700">
                Admin account is not bound to an active school.
            </div>
        );
    }

    const [school, teachers, availableClasses] = await Promise.all([
        db.school.findUnique({
            where: { id: user.schoolId },
            select: { name: true, themePrimary: true },
        }),
        (db as any).teacherProfile.findMany({
            where: { user: { schoolId: user.schoolId } },
            include: {
                user: { select: { id: true, name: true, email: true, createdAt: true } },
                subjectAssignments: {
                    include: {
                        subject: { select: { id: true, name: true } },
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                },
                classTeacherRoles: {
                    include: {
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                },
            },
            orderBy: { user: { name: "asc" } },
        }),
        db.class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            select: { id: true, name: true },
            orderBy: { name: "asc" },
        }),
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

    const totalTeachers = teachers.length;
    const classTeachersCount = teachers.filter(
        (t: any) => (t.classTeacherRoles || []).length > 0
    ).length;
    const subjectTeachersCount = teachers.filter(
        (t: any) => (t.subjectAssignments || []).length > 0
    ).length;
    const unassignedCount = teachers.filter(
        (t: any) =>
            (t.classTeacherRoles || []).length === 0 &&
            (t.subjectAssignments || []).length === 0
    ).length;

    return (
        <div className="space-y-6 pb-12">
            {/* Clean Page Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        School Personnel
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                        Teachers &amp; Academic Staff
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Manage faculty accounts, class teacher appointments, and subject allocations for{" "}
                        <span className="font-semibold text-slate-700">{school?.name || "your school"}</span>.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <TeacherExportPdf
                        teachers={teachers}
                        schoolName={school?.name || "School Portal"}
                        themePrimary={schoolThemeColor}
                    />
                    <BulkUploadButton />
                    <Button
                        asChild
                        className="h-10 px-4 rounded-lg text-sm font-semibold text-white shadow-xs"
                        style={{ backgroundColor: schoolThemeColor }}
                    >
                        <Link href="/admin/teachers/new">Add Teacher</Link>
                    </Button>
                </div>
            </div>

            {/* Staff Overview Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Total Staff</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {totalTeachers}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Class Teachers</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {classTeachersCount}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Subject Teachers</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {subjectTeachersCount}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Unassigned Staff</p>
                    <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                        {unassignedCount}
                    </p>
                </div>
            </div>

            {/* Filter Mechanism + Staff Table */}
            <TeacherDirectoryTable
                teachers={teachers}
                availableClasses={availableClasses}
                themePrimary={schoolThemeColor}
            />
        </div>
    );
}
