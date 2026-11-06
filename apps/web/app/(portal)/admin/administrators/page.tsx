import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CreateAdminForm } from "./create-admin-form";
import { AdministratorsTable } from "./administrators-table";

export const dynamic = "force-dynamic";

export default async function AdministratorsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }

    if (!user.schoolId) {
        return (
            <div className="p-8 rounded-xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-700">
                Admin account is not bound to an active school database.
            </div>
        );
    }

    const schoolId = user.schoolId;

    const [school, admins] = await Promise.all([
        db.school.findUnique({
            where: { id: schoolId },
            select: {
                name: true,
                campusName: true,
                groupId: true,
                themePrimary: true,
            },
        }),
        db.user.findMany({
            where: {
                schoolId,
                role: "ADMIN",
            },
            include: {
                adminProfile: true,
            },
            orderBy: {
                createdAt: "asc",
            },
        }),
    ]);

    const isMultiCampus = Boolean(school?.groupId);
    const themePrimary = school?.themePrimary || "#1d4ed8";

    const totalAdmins = admins.length;
    const approvedAdmins = admins.filter((a) => a.adminProfile?.isApproved !== false).length;
    const pendingAdmins = admins.filter((a) => a.adminProfile?.isApproved === false).length;
    const passwordResetPending = admins.filter((a) => a.mustChangePassword).length;

    const serializedAdmins = admins.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        roleTitle: a.adminProfile?.roleTitle || "Administrator",
        isApproved: a.adminProfile?.isApproved !== false,
        mustChangePassword: Boolean(a.mustChangePassword),
        createdAt: a.createdAt.toISOString(),
    }));

    return (
        <div className="space-y-6 pb-12">
            {/* Clean Page Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        School Personnel
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                        Administrators
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Manage administrative accounts, leadership designations, and portal access for{" "}
                        <span className="font-semibold text-slate-700">
                            {school?.name || "your school"}
                            {school?.campusName ? ` (${school.campusName})` : ""}
                        </span>
                        .
                    </p>
                </div>

                {isMultiCampus && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-600 self-start lg:self-center">
                        <span className="font-semibold text-slate-800">Multi-Campus Governance:</span>{" "}
                        New co-administrators require School Director approval before signing in.
                    </div>
                )}
            </div>

            {/* 4-Card Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Total Administrators</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {totalAdmins}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Approved &amp; Active</p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                        {approvedAdmins}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Pending Director Approval</p>
                    <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                        {pendingAdmins}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">First-Login Reset Pending</p>
                    <p className="text-2xl font-bold text-slate-700 mt-1 tabular-nums">
                        {passwordResetPending}
                    </p>
                </div>
            </div>

            {/* Main Grid: Add Form + Administrators Directory */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-4">
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-6">
                        <div className="px-6 py-4 border-b border-slate-200">
                            <h2 className="text-base font-bold text-slate-900">
                                Add Administrator
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Issue administrative credentials and assign an official title.
                            </p>
                        </div>
                        <div className="p-6">
                            <CreateAdminForm
                                isMultiCampus={isMultiCampus}
                                themePrimary={themePrimary}
                            />
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-8">
                    <AdministratorsTable
                        admins={serializedAdmins}
                        currentUserId={user.id}
                        isMultiCampus={isMultiCampus}
                        themePrimary={themePrimary}
                    />
                </div>
            </div>
        </div>
    );
}
