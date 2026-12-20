import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { ScoresStudentsClient, StudentScoreProgressRow } from "./scores-students-client";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";

export default async function ClassScoresStudentsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const [activeSession, activeTerm, students, fetchedSubjects] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE",
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                passportPhoto: true,
                subjectExclusions: { select: { subjectId: true } },
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
        (prisma as any).subject.findMany({
            where: {
                classId: classTeacherRole.classId,
                status: "ACTIVE",
                ...(classTeacherRole.classArmId
                    ? { OR: [{ classArmId: null }, { classArmId: classTeacherRole.classArmId }] }
                    : {}),
            },
            orderBy: { name: "asc" },
        }),
    ]);

    const uniqueSubjectsMap = new Map<string, any>();
    fetchedSubjects.forEach((sub: any) => {
        const normalizedName = sub.name.trim().toLowerCase();
        if (uniqueSubjectsMap.has(normalizedName)) {
            if (sub.classArmId && !uniqueSubjectsMap.get(normalizedName).classArmId) {
                uniqueSubjectsMap.set(normalizedName, sub);
            }
        } else {
            uniqueSubjectsMap.set(normalizedName, sub);
        }
    });
    const subjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) =>
        a.name.localeCompare(b.name)
    );

    const studentIds = students.map((s: any) => s.id);
    const [submissions, scores] = await Promise.all([
        (prisma as any).scoreSubmission.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                sessionId: activeSession?.id,
                termId: activeTerm?.id,
            },
        }),
        studentIds.length > 0
            ? (prisma as any).score.findMany({
                where: {
                    studentId: { in: studentIds },
                    sessionId: activeSession?.id,
                    termId: activeTerm?.id,
                },
                select: {
                    studentId: true,
                    subjectId: true,
                },
            })
            : Promise.resolve([]),
    ]);

    const submissionStatusMap = new Map<string, string>();
    submissions.forEach((sub: any) => submissionStatusMap.set(sub.subjectId, sub.status));

    const scoreSet = new Set<string>(
        scores.map((sc: any) => `${sc.studentId}::${sc.subjectId}`)
    );

    const getStatus = (studentId: string, subjectId: string) => {
        const submissionStatus = submissionStatusMap.get(subjectId);
        if (submissionStatus) return submissionStatus;
        if (scoreSet.has(`${studentId}::${subjectId}`)) return "DRAFT";
        return "NO_SCORE";
    };

    const hydratedStudents = await hydrateStudentsPassportPhotos(students, user.schoolId);
    const rows: StudentScoreProgressRow[] = hydratedStudents.map((student: any) => {
        const applicableSubjects = subjects.filter(
            (subject: any) => !student.subjectExclusions.some((excl: any) => excl.subjectId === subject.id)
        );
        let uploadedCount = 0;
        let approvedCount = 0;
        applicableSubjects.forEach((subject: any) => {
            const st = getStatus(student.id, subject.id);
            if (st !== "NO_SCORE") uploadedCount++;
            if (st === "APPROVED") approvedCount++;
        });
        const allApproved =
            applicableSubjects.length > 0 && approvedCount === applicableSubjects.length;

        return {
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
            middleName: student.middleName ?? null,
            admissionNumber: student.admissionNumber,
            passportPhoto: student.passportPhoto ?? null,
            applicableCount: applicableSubjects.length,
            uploadedCount,
            approvedCount,
            allApproved,
        };
    });

    const totalStudents = rows.length;
    const fullyApprovedCount = rows.filter((r) => r.allApproved).length;
    const fullyUploadedCount = rows.filter(
        (r) => r.applicableCount > 0 && r.uploadedCount === r.applicableCount
    ).length;
    const avgReadiness =
        totalStudents > 0
            ? Math.round(
                rows.reduce((sum, r) => {
                    if (r.applicableCount === 0) return sum;
                    return sum + (r.uploadedCount / r.applicableCount) * 100;
                }, 0) / totalStudents
            )
            : 0;

    return (
        <div className="space-y-6 pb-6">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Class Scores Management
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        Student Scores Progress
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-2xl">
                        {classTeacherRole.class.name} {classTeacherRole.classArm?.name ?? "All Arms"} &bull;{" "}
                        {activeSession?.name ?? "No Active Session"} · {activeTerm?.name ?? "No Active Term"} &bull; Track subject score uploads and approval status per student.
                    </p>
                </div>

                <Button
                    asChild
                    className="h-10 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm self-start lg:self-center shrink-0"
                >
                    <Link href="/class/scores/broadsheet">Open Class Broadsheet →</Link>
                </Button>
            </div>

            {/* Semantic KPI Stat Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600">
                        Total Students
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1 tabular-nums">
                        {totalStudents}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Active roster count</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Fully Approved
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-800 mt-1 tabular-nums">
                        {fullyApprovedCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">All subjects approved</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-indigo-700">
                        100% Uploaded
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-indigo-800 mt-1 tabular-nums">
                        {fullyUploadedCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Complete score entries</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700">
                        Upload Readiness
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-800 mt-1 tabular-nums">
                        {avgReadiness}%
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Class average completion</p>
                </div>
            </div>

            <ScoresStudentsClient rows={rows} />
        </div>
    );
}
