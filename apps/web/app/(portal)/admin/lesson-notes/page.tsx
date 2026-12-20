import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hasAnyAdminScope } from "@/lib/admin-rbac";
import { LessonNoteOversightWorkspace } from "@/components/lesson-notes/LessonNoteOversightWorkspace";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Lesson Notes Supervision | Admin Portal",
    description:
        "Review teacher lesson notes, manage academic departments & HODs, configure Nigerian curriculum templates, and export compliance matrices.",
};

export default async function AdminLessonNotesPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (!["ADMIN", "SUPERADMIN"].includes(user.role)) redirect("/login");

    if (!hasAnyAdminScope(user, ["ACADEMICS_EXAMS"])) {
        return (
            <div className="p-8 max-w-3xl mx-auto mt-10 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-bold">
                Forbidden: Your administrator scope does not include Academics &amp; Exams supervision.
            </div>
        );
    }

    if (!user.schoolId) {
        return (
            <div className="p-8 max-w-3xl mx-auto mt-10 rounded-2xl border border-amber-200 bg-amber-50 text-amber-800 text-sm font-bold">
                No school workspace is associated with this administrator account.
            </div>
        );
    }

    const school = await prisma.school.findUnique({
        where: { id: user.schoolId },
        select: { id: true, name: true, campusName: true },
    });

    if (!school) {
        redirect("/login");
    }

    return (
        <LessonNoteOversightWorkspace
            roleLabel="Admin"
            campuses={[school]}
            initialCampusId={school.id}
        />
    );
}

