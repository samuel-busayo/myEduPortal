import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ParentConsentsClient } from "@/components/parent/parent-consents-client";
import { getAuthorizedWardConsents } from "@/lib/parental-consent";

export const metadata = {
    title: "Privacy & Consents | Parent Portal",
    description:
        "Manage NDPA Section 31 parental consent flags for academic analytics, school publicity media, and third-party EdTech tools.",
};

export const dynamic = "force-dynamic";

export default async function ParentConsentsPage({
    searchParams,
}: {
    searchParams: Promise<{ studentId?: string }>;
}) {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const role = String(user.role || "").toUpperCase();
    if (role !== "PARENT" && role !== "SUPERADMIN") {
        redirect("/login");
    }

    const params = await searchParams;
    const studentId = params?.studentId ? String(params.studentId).trim() : undefined;

    const result = await getAuthorizedWardConsents({
        actor: {
            userId: String(user.id),
            name: String(user.name || "Parent / Guardian"),
            email: user.email ? String(user.email) : null,
            role,
            schoolId: user.schoolId ? String(user.schoolId) : null,
            groupId: user.groupId ? String(user.groupId) : null,
        },
        studentId: role === "SUPERADMIN" ? studentId : undefined,
    });

    if (!result.ok) {
        return (
            <div className="max-w-3xl mx-auto p-6">
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-800">
                    {result.error}
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto">
            <ParentConsentsClient
                initialWards={result.wards}
                initialStudentId={studentId}
            />
        </div>
    );
}

