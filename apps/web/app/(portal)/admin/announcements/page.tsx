import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { parseAnnouncementContent, FormattedAnnouncement } from "@/lib/announcements";
import { AdminAnnouncementsClient } from "./announcements-client";

export const dynamic = "force-dynamic";

export default async function AdminAnnouncementsPage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");
  const user = session.user as any;
  if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

  if (!user.schoolId) {
    return (
      <div className="p-8 rounded-xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-700">
        Admin account is not bound to an active school.
      </div>
    );
  }

  const schoolId = user.schoolId as string;

  const [
    school,
    classTeachersCount,
    teachersCount,
    studentsCount,
    parentsCount,
    rawMessages,
  ] = await Promise.all([
    db.school.findUnique({
      where: { id: schoolId },
      select: {
        name: true,
        campusName: true,
        themePrimary: true,
      },
    }),
    db.teacherProfile
      .count({
        where: {
          user: { schoolId },
          classTeacherRoles: { some: {} },
        },
      })
      .catch(() => 0),
    db.teacherProfile
      .count({
        where: {
          user: { schoolId },
        },
      })
      .catch(() => 0),
    db.studentProfile
      .count({
        where: {
          schoolId,
          status: "ACTIVE",
        },
      })
      .catch(() => 0),
    db.parentProfile
      .count({
        where: {
          schoolId,
        },
      })
      .catch(() => 0),
    db.parentMessage
      .findMany({
        where: { schoolId },
        include: {
          _count: { select: { reads: true } },
        },
        orderBy: { createdAt: "desc" },
      })
      .catch(() => []),
  ]);

  const announcements: FormattedAnnouncement[] = rawMessages.map((msg) => {
    const parsed = parseAnnouncementContent(msg.content);
    return {
      id: msg.id,
      title: msg.title,
      body: parsed.body,
      targets: parsed.targets,
      attachment: parsed.attachment,
      senderName: parsed.senderName,
      createdAt: msg.createdAt.toISOString(),
      readCount: msg._count?.reads ?? 0,
    };
  });

  return (
    <div className="space-y-6 pb-12">
      <AdminAnnouncementsClient
        schoolName={school?.name || "School Portal"}
        campusName={school?.campusName || null}
        themePrimary={school?.themePrimary || "#1d4ed8"}
        audienceCounts={{
          CLASS_TEACHERS: classTeachersCount,
          TEACHERS: teachersCount,
          STUDENTS: studentsCount,
          PARENTS: parentsCount,
        }}
        initialAnnouncements={announcements}
      />
    </div>
  );
}

