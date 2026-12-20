import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import Link from "next/link";
import { HeartPulse, ShieldAlert } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import {
    StudentWelfareLockedBanner,
    StudentWelfarePanel,
} from "@/components/welfare/student-welfare-panel";
import { getAuthorizedStudentWelfare } from "@/lib/welfare-service";

export const dynamic = "force-dynamic";

export default async function ParentWelfarePage({
    searchParams,
}: {
    searchParams: Promise<{ studentId?: string }>;
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "PARENT" && user.role !== "SUPERADMIN") redirect("/login");

    const { studentId: requestedStudentId } = await searchParams;

    const parent = await db.parentProfile.findUnique({
        where: { userId: user.id },
        select: {
            id: true,
            students: {
                where: { status: "ACTIVE" },
                orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    admissionNumber: true,
                    schoolId: true,
                    class: { select: { name: true } },
                    school: { select: { name: true, campusName: true } },
                },
            },
        },
    });

    const wards = parent?.students || [];
    const activeWard =
        (requestedStudentId ? wards.find((w) => w.id === requestedStudentId) : wards[0]) ||
        wards[0] ||
        null;

    const welfare = activeWard
        ? await getAuthorizedStudentWelfare(
              {
                  userId: String(user.id),
                  name: String(user.name || "Parent"),
                  role: "PARENT",
                  schoolId: activeWard.schoolId,
                  groupId: user.groupId ? String(user.groupId) : null,
                  parentProfileId: parent?.id || null,
              },
              activeWard.id
          )
        : null;

    return (
        <div className="space-y-6 pb-12 max-w-5xl mx-auto">
            <div className="flex items-center justify-between">
                <Link
                    href="/parent/dashboard"
                    className="text-sm font-bold text-primary hover:underline"
                >
                    &larr; Back to Parent Hub
                </Link>
            </div>

            <PortalHeroHeader
                badge="Family Welfare & Conduct"
                badgeIcon={<HeartPulse className="h-3.5 w-3.5" />}
                title="Ward Health & Conduct"
                subtitle="View medical, allergy, emergency care, and parent-shared conduct updates filed by school welfare staff."
            />

            {wards.length > 1 && (
                <div className="flex flex-wrap gap-2">
                    {wards.map((w) => (
                        <Link
                            key={w.id}
                            href={`/parent/dashboard/welfare?studentId=${w.id}`}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                                activeWard?.id === w.id
                                    ? "bg-primary text-white border-primary shadow-xs"
                                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                        >
                            {w.firstName} {w.lastName} ({w.class.name})
                        </Link>
                    ))}
                </div>
            )}

            {!activeWard ? (
                <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-sm font-semibold text-slate-500 flex flex-col items-center gap-2">
                    <ShieldAlert className="w-6 h-6 text-slate-400" />
                    No active ward linked to your parent account yet.
                </div>
            ) : welfare && welfare.ok ? (
                <StudentWelfarePanel initialData={welfare.data} />
            ) : (
                <StudentWelfareLockedBanner
                    reason={welfare && !welfare.ok ? welfare.error : "Unable to load ward welfare records."}
                />
            )}
        </div>
    );
}

