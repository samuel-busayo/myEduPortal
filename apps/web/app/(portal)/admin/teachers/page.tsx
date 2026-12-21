import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BulkUploadButton } from "./bulk-upload";
import { TeacherExportPdf } from "./teacher-export-pdf";
import { TeacherDirectoryTable } from "./teacher-directory-table";
import { PortalHeroHeader } from "@/components/portal-hero-header";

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
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        accessStatus: true,
                        accessRevokedAt: true,
                        revokedReason: true,
                        suspendedUntil: true,
                        createdAt: true,
                    },
                },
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

    const activeTeachers = teachers.filter(
        (t: any) => !t.user?.accessStatus || t.user.accessStatus === "ACTIVE"
    );
    const totalTeachers = activeTeachers.length;
    const classTeachersCount = activeTeachers.filter(
        (t: any) => (t.classTeacherRoles || []).length > 0
    ).length;
    const subjectTeachersCount = activeTeachers.filter(
        (t: any) => (t.subjectAssignments || []).length > 0
    ).length;
    const unassignedCount = activeTeachers.filter(
        (t: any) =>
            (t.classTeacherRoles || []).length === 0 &&
            (t.subjectAssignments || []).length === 0
    ).length;

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner */}
            <PortalHeroHeader
                badge="School Faculty & Personnel"
                title="Teachers & Academic Staff"
                subtitle={
                    <>
                        Manage faculty accounts, class teacher appointments, and subject allocations for{" "}
                        <span className="font-bold text-primary">{school?.name || "your school"}</span>.
                    </>
                }
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Total Staff: {totalTeachers}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                            Class Teachers: {classTeachersCount}
                        </span>
                    </>
                }
                actions={
                    <>
                        <TeacherExportPdf
                            teachers={activeTeachers}
                            schoolName={school?.name || "School Portal"}
                            themePrimary={schoolThemeColor}
                        />
                        <BulkUploadButton />
                        <Button
                            asChild
                            className="bg-primary hover:bg-primary/90 text-white font-bold text-xs px-4 h-10 rounded-xl shadow-sm"
                        >
                            <Link href="/admin/teachers/new">Add Teacher</Link>
                        </Button>
                    </>
                }
            />

            {/* Staff Overview Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Staff</p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                        {totalTeachers}
                    </p>
                    <p className="text-xs font-semibold text-primary mt-1">Academic instructors</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Class Teachers</p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-2 tabular-nums">
                        {classTeachersCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">Managing class arms</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Subject Teachers</p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-2 tabular-nums">
                        {subjectTeachersCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">Active curriculum roles</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Unassigned Staff</p>
                    <p className="text-2xl sm:text-3xl font-black text-amber-800 mt-2 tabular-nums">
                        {unassignedCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">Awaiting allocations</p>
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
