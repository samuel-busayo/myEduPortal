import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { WebTeacherLessonNoteNotice } from "@/components/lesson-notes/WebTeacherLessonNoteNotice";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Lesson Note Studio | Teacher Portal",
    description:
        "Lesson Note Studio authoring is supported in SchMgt UniPort desktop and Android apps.",
};

export default async function TeacherLessonNotesPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "TEACHER") redirect("/login");

    const school = user.schoolId
        ? await prisma.school.findUnique({
              where: { id: user.schoolId },
              select: { name: true, campusName: true },
          })
        : null;

    const schoolLabel =
        [school?.name, school?.campusName].filter(Boolean).join(" — ") || "School Portal";

    return (
        <WebTeacherLessonNoteNotice
            schoolName={schoolLabel}
            teacherName={user.name || "Teacher"}
        />
    );
}

