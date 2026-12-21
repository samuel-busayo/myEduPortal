import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canUserManageCurriculumAsAdmin } from "@/lib/curriculum/access";
import { CurriculumHubWorkspace } from "@/components/curriculum/CurriculumHubWorkspace";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Curriculum & Scheme Hub | Admin Portal",
    description:
        "Manage curriculum repositories, term calendars, Scheme of Work approvals, acting planner delegations, and delivery compliance.",
};

export default async function AdminCurriculumPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (!["ADMIN", "DIRECTOR", "SUPERADMIN"].includes(user.role)) {
        redirect("/login");
    }

    if (!canUserManageCurriculumAsAdmin(user)) {
        return (
            <div className="p-8 max-w-3xl mx-auto mt-10 rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 text-sm font-bold">
                Access Restricted: Academics &amp; Exams administrator permission is required to access the Curriculum &amp; Scheme of Work Hub.
            </div>
        );
    }

    return (
        <CurriculumHubWorkspace
            roleLabel="Academic Admin"
            initialCampusId={user.schoolId || undefined}
        />
    );
}

