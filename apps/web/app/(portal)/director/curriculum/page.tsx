import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CurriculumHubWorkspace } from "@/components/curriculum/CurriculumHubWorkspace";
import { DirectorCurriculumOversight } from "@/components/curriculum/DirectorCurriculumOversight";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Curriculum & Scheme Hub | Director Portal",
    description:
        "Executive oversight across campuses for approved Schemes of Work, Week 1 instructional commencements, delivery pacing, and deviations.",
};

export default async function DirectorCurriculumPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "DIRECTOR" && user.role !== "SUPERADMIN") redirect("/login");

    const campuses = user.groupId
        ? await prisma.school.findMany({
              where: { groupId: user.groupId, deletedAt: null },
              select: { id: true, name: true, campusName: true },
              orderBy: { createdAt: "asc" },
          })
        : user.schoolId
          ? await prisma.school.findMany({
                where: { id: user.schoolId },
                select: { id: true, name: true, campusName: true },
            })
          : [];

    if (campuses.length === 0) {
        return (
            <div className="p-8 max-w-3xl mx-auto mt-10 rounded-2xl border border-amber-200 bg-amber-50 text-amber-800 text-sm font-bold">
                No active campuses found under this Director workspace yet.
            </div>
        );
    }

    if (user.groupId) {
        return (
            <DirectorCurriculumOversight
                campuses={campuses}
                initialCampusId={campuses[0]!.id}
            />
        );
    }

    return (
        <CurriculumHubWorkspace
            roleLabel="Director"
            campuses={campuses}
            initialCampusId={campuses[0]!.id}
        />
    );
}

