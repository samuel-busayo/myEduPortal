import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { StakeholderCurriculumView } from "@/components/curriculum/StakeholderCurriculumView";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Curriculum & Syllabus | Parent Portal",
    description:
        "Review your children's approved weekly syllabus topics, verified dates, and learning progress across terms.",
};

export default async function ParentCurriculumPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "PARENT" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }

    return <StakeholderCurriculumView audience="PARENT" />;
}

