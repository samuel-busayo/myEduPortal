import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { CurriculumHubWorkspace } from "@/components/curriculum/CurriculumHubWorkspace";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Curriculum & Schemes | Teacher Portal",
    description:
        "Inspect approved subject Schemes of Work, prepare departmental Schemes as HOD, and update weekly classroom delivery status.",
};

export default async function TeacherCurriculumPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (!["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"].includes(user.role)) {
        redirect("/login");
    }

    return (
        <CurriculumHubWorkspace
            roleLabel="Teacher / HOD"
            initialCampusId={user.schoolId || undefined}
        />
    );
}

