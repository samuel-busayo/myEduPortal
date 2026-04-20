import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BarChart3 } from "lucide-react";
import { ClassSubjectClient } from "./client";

export default async function ClassSubjectManagementPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    // Verify class teacher assignment
    const classTeacherRole = await (prisma as any).classTeacher.findFirst({
        where: { teacher: { userId: user.id } },
        include: { class: true, classArm: true },
    });
    if (!classTeacherRole) redirect("/class");

    const { classId, classArmId, class: assignedClass, classArm } = classTeacherRole;

    // Active session & term
    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
    ]);

    // Subjects for this class — includes class-wide subjects (classArmId = null)
    // PLUS any arm-specific subjects if the teacher is assigned to an arm.
    // This ensures students get all subjects in their class "category" by default.
    const rawSubjects = await (prisma as any).subject.findMany({
        where: {
            classId,
            status: "ACTIVE",
            ...(classArmId
                ? { OR: [{ classArmId: null }, { classArmId }] }
                : {}),
        },
        orderBy: { name: "asc" },
    });

    // Deduplicate subjects by name (case-insensitive) to prevent duplicates like 'CCA'
    // Prioritize arm-specific subjects over class-wide ones if duplicates exist
    const uniqueSubjectsMap = new Map();
    for (const sub of rawSubjects) {
        const key = sub.name.trim().toLowerCase();
        if (!uniqueSubjectsMap.has(key) || sub.classArmId) {
            uniqueSubjectsMap.set(key, sub);
        }
    }
    const subjects = Array.from(uniqueSubjectsMap.values());

    // Active students
    const students = await (prisma as any).studentProfile.findMany({
        where: {
            classId,
            ...(classArmId ? { classArmId } : {}),
            status: "ACTIVE",
        },
        orderBy: { lastName: "asc" },
    });

    // Fetch all exclusion records for students in this class
    const studentIds = students.map((s: any) => s.id);
    const exclusions = studentIds.length > 0
        ? await (prisma as any).studentSubjectExclusion.findMany({
            where: { studentId: { in: studentIds } },
            select: { studentId: true, subjectId: true },
          })
        : [];

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Header */}
            <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest">
                    <BarChart3 className="h-3.5 w-3.5" /> Class Subject Management
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                    {assignedClass.name} <span className="text-slate-900 font-black">{classArm?.name ?? "All Arms"}</span>
                </h1>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
                    {activeSession?.name ?? "No Active Session"} &bull; {activeTerm?.name ?? "No Active Term"}
                    &bull; {subjects.length} subjects &bull; {students.length} students
                </p>
            </div>

            {/* Client component handles the interactive table + sheet */}
            <ClassSubjectClient
                students={students}
                subjects={subjects}
                exclusions={exclusions}
                className={assignedClass.name}
                classArmName={classArm?.name ?? "All Arms"}
            />
        </div>
    );
}
