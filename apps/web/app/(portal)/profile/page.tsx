import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ProfileForm } from "./profile-form";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<string, string> = {
    SUPERADMIN: "Platform SuperAdmin",
    DIRECTOR: "School Director",
    ADMIN: "School Administrator",
    TEACHER: "Academic Staff",
    CLASS_TEACHER: "Class Teacher",
    STUDENT: "Student Account",
    PARENT: "Parent / Guardian",
};

export default async function ProfilePage() {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
        redirect("/login");
    }

    const sessionUser = session.user as any;

    let isDemo = false;
    let roleTitle: string | undefined = undefined;
    let institutionName = "SchMgtPortal";
    let themePrimary = "#1d4ed8";
    let createdAtStr = "—";
    let mustChangePassword = false;
    let contextItems: { label: string; value: string; badgeTone?: "emerald" | "amber" | "slate" }[] = [];

    if (sessionUser.id) {
        const dbUser = await (prisma as any).user.findUnique({
            where: { id: sessionUser.id },
            select: {
                createdAt: true,
                mustChangePassword: true,
                role: true,
                school: {
                    select: {
                        name: true,
                        campusName: true,
                        subdomain: true,
                        themePrimary: true,
                        group: { select: { name: true } },
                    },
                },
                directorProfile: {
                    select: {
                        group: {
                            select: {
                                name: true,
                                subdomain: true,
                                themePrimary: true,
                                _count: { select: { campuses: true } },
                            },
                        },
                    },
                },
                adminProfile: {
                    select: { roleTitle: true, isApproved: true },
                },
                teacherProfile: {
                    select: {
                        phone: true,
                        gender: true,
                        _count: {
                            select: {
                                subjectAssignments: true,
                                classTeacherRoles: true,
                            },
                        },
                    },
                },
                studentProfile: {
                    select: {
                        admissionNumber: true,
                        status: true,
                        gender: true,
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                    },
                },
                parentProfile: {
                    select: {
                        phone: true,
                        _count: { select: { students: true } },
                    },
                },
            },
        });

        if (dbUser) {
            isDemo =
                dbUser.school?.subdomain === "demo" ||
                dbUser.directorProfile?.group?.subdomain === "demo";

            mustChangePassword = Boolean(dbUser.mustChangePassword);

            if (dbUser.createdAt) {
                createdAtStr = new Date(dbUser.createdAt).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                });
            }

            if (dbUser.school) {
                institutionName = dbUser.school.campusName
                    ? `${dbUser.school.name} (${dbUser.school.campusName})`
                    : dbUser.school.name;
                if (dbUser.school.themePrimary) themePrimary = dbUser.school.themePrimary;
            } else if (dbUser.directorProfile?.group) {
                institutionName = dbUser.directorProfile.group.name;
                if (dbUser.directorProfile.group.themePrimary) {
                    themePrimary = dbUser.directorProfile.group.themePrimary;
                }
            }

            if (dbUser.adminProfile) {
                roleTitle = dbUser.adminProfile.roleTitle || undefined;
                contextItems = [
                    {
                        label: "Designation",
                        value: dbUser.adminProfile.roleTitle || "Administrator",
                    },
                    {
                        label: "Access Status",
                        value: dbUser.adminProfile.isApproved === false ? "Pending Approval" : "Approved",
                        badgeTone: dbUser.adminProfile.isApproved === false ? "amber" : "emerald",
                    },
                ];
            } else if (dbUser.directorProfile?.group) {
                contextItems = [
                    {
                        label: "Institution Group",
                        value: dbUser.directorProfile.group.name,
                    },
                    {
                        label: "Active Campuses",
                        value: String(dbUser.directorProfile.group._count?.campuses ?? 0),
                    },
                ];
            } else if (dbUser.teacherProfile) {
                const tp = dbUser.teacherProfile;
                contextItems = [
                    {
                        label: "Subject Allocations",
                        value: `${tp._count?.subjectAssignments ?? 0} assigned`,
                    },
                    {
                        label: "Class Teacher Roles",
                        value: `${tp._count?.classTeacherRoles ?? 0} class${tp._count?.classTeacherRoles === 1 ? "" : "es"}`,
                    },
                    ...(tp.phone ? [{ label: "Phone Number", value: tp.phone }] : []),
                ];
            } else if (dbUser.studentProfile) {
                const sp = dbUser.studentProfile;
                const placement = `${sp.class?.name || "Unassigned"}${sp.classArm?.name ? ` • ${sp.classArm.name}` : ""}`;
                contextItems = [
                    { label: "Admission No.", value: sp.admissionNumber },
                    { label: "Academic Placement", value: placement },
                    {
                        label: "Enrollment Status",
                        value: sp.status,
                        badgeTone: sp.status === "ACTIVE" ? "emerald" : "slate",
                    },
                ];
            } else if (dbUser.parentProfile) {
                const pp = dbUser.parentProfile;
                contextItems = [
                    {
                        label: "Linked Wards",
                        value: `${pp._count?.students ?? 0} student${pp._count?.students === 1 ? "" : "s"}`,
                    },
                    ...(pp.phone ? [{ label: "Registered Phone", value: pp.phone }] : []),
                ];
            }
        }
    }

    const roleKey = String(sessionUser.role || "STUDENT").toUpperCase();
    const roleDisplay = ROLE_LABELS[roleKey] || roleKey;
    const displayName = sessionUser.name || "Portal User";
    const initials = displayName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part: string) => part[0]?.toUpperCase() || "")
        .join("") || "U";

    return (
        <div className="space-y-6 pb-12 max-w-5xl mx-auto">
            {/* Clean Page Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Account Settings
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                        My Profile &amp; Security
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Manage your personal details, login email, and password credentials for{" "}
                        <span className="font-semibold text-slate-700">{institutionName}</span>.
                    </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                    <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                        {roleDisplay}
                    </span>
                    {mustChangePassword && (
                        <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
                            Password Update Required
                        </span>
                    )}
                </div>
            </div>

            {mustChangePassword && !isDemo && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <p className="text-sm font-semibold text-amber-900">
                        First-time security action required
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                        Your account is currently using a temporary system-issued password. Please set a new personal password below to clear this notice.
                    </p>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Identity Overview Card */}
                <div className="lg:col-span-4 space-y-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                        <div className="flex items-center gap-3.5">
                            <div
                                className="h-12 w-12 rounded-full flex items-center justify-center text-white font-bold text-base shrink-0"
                                style={{ backgroundColor: themePrimary }}
                            >
                                {initials}
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-base font-bold text-slate-900 truncate">
                                    {displayName}
                                </h2>
                                <p className="text-xs text-slate-500 truncate mt-0.5">
                                    {sessionUser.email}
                                </p>
                            </div>
                        </div>

                        <div className="border-t border-slate-100 pt-4 space-y-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Portal Role</span>
                                <span className="font-semibold text-slate-800">{roleDisplay}</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Institution</span>
                                <span className="font-semibold text-slate-800 text-right truncate max-w-[180px]">
                                    {institutionName}
                                </span>
                            </div>
                            {contextItems.map((item) => (
                                <div
                                    key={item.label}
                                    className="flex items-center justify-between gap-2"
                                >
                                    <span className="text-slate-500">{item.label}</span>
                                    {item.badgeTone ? (
                                        <span
                                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${item.badgeTone === "emerald"
                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                    : item.badgeTone === "amber"
                                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                                }`}
                                        >
                                            {item.value}
                                        </span>
                                    ) : (
                                        <span className="font-semibold text-slate-800 text-right">
                                            {item.value}
                                        </span>
                                    )}
                                </div>
                            ))}
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Security State</span>
                                <span
                                    className={`font-semibold ${mustChangePassword ? "text-amber-700" : "text-emerald-700"
                                        }`}
                                >
                                    {mustChangePassword ? "Reset Required" : "Verified"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Member Since</span>
                                <span className="font-medium text-slate-700">{createdAtStr}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column: Editable Form */}
                <div className="lg:col-span-8">
                    <ProfileForm
                        initialData={{
                            name: sessionUser.name || "",
                            email: sessionUser.email || "",
                            role: roleKey,
                            roleTitle,
                        }}
                        isDemo={isDemo}
                        themePrimary={themePrimary}
                    />
                </div>
            </div>
        </div>
    );
}
