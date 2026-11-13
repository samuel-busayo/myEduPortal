import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ENoteUploader } from "@/app/(portal)/admin/e-notes/enote-uploader";
import { isNoteRelevantToTeacher } from "@/lib/enotes-targeting";

export default async function TeacherENotesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const user = session.user as any;

  // Query teacher's profile record + assignments
  const teacherProfile = await (prisma as any).teacherProfile.findUnique({
    where: { userId: user.id },
    include: {
      subjectAssignments: {
        include: {
          subject: true,
          class: {
            include: {
              arms: {
                select: { id: true, name: true },
                orderBy: { name: "asc" },
              },
            },
          },
          classArm: true,
        },
        orderBy: { class: { name: "asc" } },
      },
    },
  });

  if (!teacherProfile) redirect("/teacher");

  const assignments = teacherProfile.subjectAssignments || [];

  // Build classes -> arms & subjects map with teacher's allowed arm scope
  const classMap: Record<
    string,
    {
      id: string;
      name: string;
      armsMap: Map<string, { id: string; name: string }>;
      allClassArms: { id: string; name: string }[];
      subjectsMap: Map<
        string,
        {
          id: string;
          name: string;
          classArmId: string | null;
          hasWholeClassAccess: boolean;
          assignedArmIds: Set<string>;
        }
      >;
    }
  > = {};

  for (const a of assignments as any[]) {
    const classId: string = a.class?.id;
    const className: string = a.class?.name;
    const subjectId: string = a.subject?.id;
    const subjectName: string = a.subject?.name;
    if (!classId || !subjectId) continue;

    if (!classMap[classId]) {
      classMap[classId] = {
        id: classId,
        name: className,
        armsMap: new Map(),
        allClassArms: (a.class?.arms || []).map((arm: any) => ({
          id: arm.id,
          name: arm.name,
        })),
        subjectsMap: new Map(),
      };
    }

    const entry = classMap[classId];
    if (!a.classArmId) {
      for (const arm of entry.allClassArms) {
        entry.armsMap.set(arm.id, arm);
      }
    } else if (a.classArm) {
      entry.armsMap.set(a.classArm.id, {
        id: a.classArm.id,
        name: a.classArm.name,
      });
    }

    let subjEntry = entry.subjectsMap.get(subjectId);
    if (!subjEntry) {
      subjEntry = {
        id: subjectId,
        name: subjectName,
        classArmId: a.subject?.classArmId ?? null,
        hasWholeClassAccess: false,
        assignedArmIds: new Set<string>(),
      };
      entry.subjectsMap.set(subjectId, subjEntry);
    }

    if (!a.classArmId) {
      subjEntry.hasWholeClassAccess = true;
    } else {
      subjEntry.assignedArmIds.add(a.classArmId);
    }
  }

  const classes = Object.values(classMap).map((c) => {
    const arms = Array.from(c.armsMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const totalClassArmCount = c.allClassArms.length;
    const subjects = Array.from(c.subjectsMap.values())
      .map((s) => {
        const coversAllClassArms =
          s.hasWholeClassAccess ||
          (totalClassArmCount > 0 && s.assignedArmIds.size >= totalClassArmCount);
        return {
          id: s.id,
          name: s.name,
          classArmId: s.classArmId,
          allowedArmIds: coversAllClassArms
            ? null
            : Array.from(s.assignedArmIds),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      id: c.id,
      name: c.name,
      arms,
      subjects,
    };
  });

  const assignedSubjectIds = [
    ...new Set((assignments as any[]).map((a: any) => a.subject?.id).filter(Boolean)),
  ] as string[];

  // Notes only for teacher's assigned subjects (and matching assigned arms)
  const rawNotes =
    assignedSubjectIds.length > 0
      ? await (prisma as any).eNote.findMany({
        where: {
          schoolId: user.schoolId,
          subjectId: { in: assignedSubjectIds },
        },
        include: {
          subject: {
            select: {
              id: true,
              name: true,
              classArmId: true,
              class: {
                select: {
                  id: true,
                  name: true,
                  arms: {
                    select: { id: true, name: true },
                    orderBy: { name: "asc" },
                  },
                },
              },
            },
          },
          uploader: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      })
      : [];

  const notes = rawNotes
    .filter((n: any) => isNoteRelevantToTeacher(n, assignments, user.id))
    .map((n: any) => ({
      ...n,
      createdAt:
        n.createdAt instanceof Date ? n.createdAt.toISOString() : String(n.createdAt),
    }));

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Executive Hero Banner */}
      <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
            Assigned Teaching Materials
          </span>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
            E-Notes Repository
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
            Upload handouts, lesson summaries, and study materials for your assigned classes and subjects. Students can download resources directly from their portal.
          </p>
          {classes.length === 0 && (
            <p className="text-amber-700 font-bold text-xs pt-1">
              Notice: No subject assignments found. Ask your administrator to assign subjects to your profile.
            </p>
          )}
        </div>
      </div>

      <ENoteUploader
        classes={classes}
        initialNotes={notes}
        currentUserId={user.id}
        userRole={user.role}
      />
    </div>
  );
}
