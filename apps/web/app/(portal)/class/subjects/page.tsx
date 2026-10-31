import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BarChart3 } from "lucide-react";
import { ClassSubjectClient } from "./client";
import { resolveActiveClassTeacher } from "@/lib/active-class";

export default async function ClassSubjectManagementPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    // Verify class teacher assignment (respects class switcher cookie)
    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const { classId, classArmId, class: assignedClass, classArm } = classTeacherRole;


    // Parallelize school identity, activeSession, activeTerm, rawSubjects, and students
    const [school, activeSession, activeTerm, rawSubjects, students] = await Promise.all([
        (prisma as any).school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }).catch(() => null),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).subject.findMany({
            where: {
                classId,
                status: "ACTIVE",
                ...(classArmId
                    ? { OR: [{ classArmId: null }, { classArmId }] }
                    : {}),
            },
            orderBy: { name: "asc" },
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId,
                ...(classArmId ? { classArmId } : {}),
                status: "ACTIVE",
            },
            orderBy: { lastName: "asc" },
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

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
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none">
                        <BarChart3 className="h-3.5 w-3.5" /> Class Subject Management
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                        {assignedClass.name} <span className="text-slate-900 font-black">{classArm?.name ?? "All Arms"}</span>
                    </h1>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
                        {activeSession?.name ?? "No Active Session"} &bull; {activeTerm?.name ?? "No Active Term"}
                        &bull; {subjects.length} subjects &bull; {students.length} students
                    </p>
                </div>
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
