import { prisma as db } from "@/lib/db";
import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { requireServerAdminScope } from "@/lib/admin-server-auth";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CreateAdminForm } from "./create-admin-form";
import { AdministratorsTable } from "./administrators-table";
import { PortalHeroHeader } from "@/components/portal-hero-header";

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

    await requireServerAdminScope(["FULL_ADMIN"]).catch(() => {
        redirect("/admin");
    });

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

    const activeAdminsList = admins.filter(
        (a) => !a.accessStatus || a.accessStatus === "ACTIVE"
    );
    const totalAdmins = activeAdminsList.length;
    const approvedAdmins = activeAdminsList.filter((a) => a.adminProfile?.isApproved !== false).length;
    const pendingAdmins = activeAdminsList.filter((a) => a.adminProfile?.isApproved === false).length;
    const passwordResetPending = activeAdminsList.filter((a) => a.mustChangePassword).length;

    const serializedAdmins = admins.map((a) => ({
        id: a.id,
        adminProfileId: a.adminProfile?.id || "",
        name: a.name,
        email: a.email,
        accessStatus: a.accessStatus || "ACTIVE",
        revokedReason: a.revokedReason ?? null,
        suspendedUntil: a.suspendedUntil?.toISOString() ?? null,
        roleTitle: a.adminProfile?.roleTitle || "Administrator",
        permissionScope: a.adminProfile?.permissionScope || "FULL_ADMIN",
        permissions: normalizeAdminPermissions(
            a.adminProfile?.permissions,
            a.adminProfile?.permissionScope
        ),
        isApproved: a.adminProfile?.isApproved !== false,
        mustChangePassword: Boolean(a.mustChangePassword),
        createdAt: a.createdAt.toISOString(),
    }));

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner */}
            <PortalHeroHeader
                badge="School Personnel"
                title="Administrators"
                subtitle={
                    <>
                        Manage administrative accounts, leadership designations, and portal access for{" "}
                        <span className="font-bold text-primary">
                            {school?.name || "your school"}
                            {school?.campusName ? ` (${school.campusName})` : ""}
                        </span>
                        .
                    </>
                }
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Total Administrators: {totalAdmins}
                        </span>
                        {isMultiCampus && (
                            <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary font-semibold">
                                Multi-Campus Governance: Co-admins require Director approval
                            </span>
                        )}
                    </>
                }
            />

            {/* 4-Card KPI Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Total Administrators
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary mt-2 tabular-nums">
                        {totalAdmins}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        Leadership &amp; admin accounts
                    </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Approved &amp; Active
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-700 mt-2 tabular-nums">
                        {approvedAdmins}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        Authorized portal access
                    </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Pending Approval
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-700 mt-2 tabular-nums">
                        {pendingAdmins}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        Awaiting director sign-off
                    </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Reset Pending
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-violet-700 mt-2 tabular-nums">
                        {passwordResetPending}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        First-login temp passwords
                    </p>
                </div>
            </div>

            {/* Main Grid: Add Form + Administrators Directory */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-4">
                    <div className="bg-white border border-slate-200 border-t-4 border-t-primary rounded-2xl shadow-sm overflow-hidden lg:sticky lg:top-6">
                        <div className="px-6 py-5 bg-primary/[0.04] border-b border-primary/15">
                            <h2 className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                                Add Administrator
                            </h2>
                            <p className="text-sm text-slate-700 font-medium mt-1">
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
