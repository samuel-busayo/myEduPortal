import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { StakeholderCurriculumView } from "@/components/curriculum/StakeholderCurriculumView";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Curriculum & Syllabus | Student Portal",
    description:
        "View published weekly term syllabus topics, learning objectives, and classroom progress for your class.",
};

export default async function StudentCurriculumPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "STUDENT" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }

    return <StakeholderCurriculumView audience="STUDENT" />;
}

