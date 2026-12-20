import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { cn, formatStudentFullName, formatStudentListName } from "@/lib/utils";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";

function ScoreBadge({ score, max = 100 }: { score: number | null; max?: number }) {
    if (score === null || score === undefined) {
        return <span className="text-slate-400 font-bold text-sm">—</span>;
    }
    const pct = (score / max) * 100;
    const color =
        pct >= 70
            ? "text-emerald-800 bg-emerald-50 border-emerald-200"
            : pct >= 50
              ? "text-amber-800 bg-amber-50 border-amber-200"
              : "text-rose-800 bg-rose-50 border-rose-200";
    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-lg font-black text-sm border tabular-nums ${color}`}>
            {score.toFixed(1)}
        </span>
    );
}

export default async function SubjectScoresPage({
    params,
}: {
    params: Promise<{ subjectId: string }> | { subjectId: string };
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { subjectId } = await Promise.resolve(params);

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const { classId, classArmId, class: assignedClass, classArm } = classTeacherRole;

    const [subject, activeSession, activeTerm] = await Promise.all([
        (prisma as any).subject.findFirst({
            where: {
                id: subjectId,
                classId,
                ...(classArmId ? { OR: [{ classArmId: null }, { classArmId }] } : {}),
            },
        }),
        (prisma as any).academicSession.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
        (prisma as any).academicTerm.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
    ]);

    if (!subject) redirect("/class/subjects");

    const [submission, allStudents, exclusions, scores] = await Promise.all([
        (prisma as any).scoreSubmission.findFirst({
            where: {
                subjectId: subject.id,
                classId,
                classArmId: classArmId ?? null,
                sessionId: activeSession?.id,
                termId: activeTerm?.id,
            },
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId,
                ...(classArmId ? { classArmId } : {}),
                status: "ACTIVE",
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                passportPhoto: true,
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
        (prisma as any).studentSubjectExclusion.findMany({
            where: { subjectId: subject.id },
        }),
        (prisma as any).score.findMany({
            where: {
                subjectId: subject.id,
                sessionId: activeSession?.id,
                termId: activeTerm?.id,
                student: {
                    classId,
                    ...(classArmId ? { classArmId } : {}),
                },
            },
        }),
    ]);

    const status = submission?.status ?? "DRAFT";
    const isApproved = status === "APPROVED";

    const excludedStudentIds = new Set(exclusions.map((e: any) => e.studentId));
    const students = await hydrateStudentsPassportPhotos(
        allStudents.filter((s: any) => !excludedStudentIds.has(s.id)),
        user.schoolId
    );

    const scoreMap: Record<string, any> = {};
    scores.forEach((sc: any) => {
        scoreMap[sc.studentId] = sc;
    });

    const scoredStudents = students.filter((s: any) => scoreMap[s.id]);
    const totalStudents = students.length;
    const avgTotal =
        scoredStudents.length > 0
            ? scoredStudents.reduce((sum: number, s: any) => sum + (scoreMap[s.id]?.totalScore ?? 0), 0) /
              scoredStudents.length
            : null;
    const highest =
        scoredStudents.length > 0
            ? Math.max(...scoredStudents.map((s: any) => scoreMap[s.id]?.totalScore ?? 0))
            : null;
    const lowest =
        scoredStudents.length > 0
            ? Math.min(...scoredStudents.map((s: any) => scoreMap[s.id]?.totalScore ?? 0))
            : null;

    const statusConfig = {
        APPROVED: { label: "Approved", color: "bg-emerald-50 text-emerald-800 border-emerald-200" },
        PENDING: { label: "Pending Review", color: "bg-amber-50 text-amber-800 border-amber-200" },
        REJECTED: { label: "Rejected", color: "bg-rose-50 text-rose-800 border-rose-200" },
        DRAFT: { label: "Not Submitted", color: "bg-slate-100 text-slate-700 border-slate-200" },
    } as const;
    const cfg = (statusConfig as any)[status] ?? statusConfig.DRAFT;

    return (
        <div className="space-y-6 pb-12">
            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                <Link href="/class/subjects" className="text-primary hover:underline">
                    Class Subjects
                </Link>
                <span className="text-slate-400">/</span>
                <span className="text-slate-900">{subject.name}</span>
            </div>

            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Subject Score Register
                        </span>
                        <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase border ${cfg.color}`}
                        >
                            {cfg.label}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 uppercase">
                        {subject.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium">
                        {assignedClass.name} {classArm?.name ?? "All Arms"} &bull; {activeSession?.name ?? "No Active Session"} &bull; {activeTerm?.name ?? "No Active Term"}
                    </p>
                </div>

                <Button
                    variant="outline"
                    asChild
                    className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50 self-start lg:self-center shrink-0"
                >
                    <Link href="/class/subjects">← Back to Subjects</Link>
                </Button>
            </div>

            {/* Submission Notice */}
            {!isApproved && status !== "DRAFT" && (
                <div
                    className={cn(
                        "p-4 rounded-2xl border text-xs sm:text-sm font-bold",
                        status === "PENDING"
                            ? "bg-amber-50 border-amber-200 text-amber-800"
                            : "bg-rose-50 border-rose-200 text-rose-800"
                    )}
                >
                    {status === "PENDING"
                        ? "Scores are awaiting school administrator review. They can be previewed here but are not yet published to report cards."
                        : "This submission was rejected by the administrator. The subject teacher must revise and re-submit scores."}
                </div>
            )}

            {!isApproved && status === "DRAFT" && scores.length > 0 && (
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700">
                    Draft scores have been saved for this subject but not yet submitted for approval. The subject teacher can submit them via{" "}
                    <Link href="/teacher/scores" className="underline text-primary font-bold">
                        Upload Scores
                    </Link>
                    .
                </div>
            )}

            {/* Semantic KPI Stat Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600">
                        Applicable Students
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1 tabular-nums">
                        {totalStudents}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Enrolled in subject</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-sky-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-sky-700">
                        Scores Recorded
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-sky-800 mt-1 tabular-nums">
                        {scoredStudents.length}
                        <span className="text-base font-bold text-slate-500"> / {totalStudents}</span>
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Entries present</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-indigo-700">
                        Class Mean Score
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-indigo-800 mt-1 tabular-nums">
                        {avgTotal !== null ? avgTotal.toFixed(1) : "—"}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Across scored students</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Score Range
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-800 mt-1 tabular-nums">
                        {highest !== null ? highest.toFixed(0) : "—"}
                        <span className="text-base font-bold text-slate-500">
                            {" "}
                            / {lowest !== null ? lowest.toFixed(0) : "—"}
                        </span>
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Highest / Lowest total</p>
                </div>
            </div>

            {/* Scores Sheet */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                            Student Score Sheet
                        </h2>
                        <p className="text-xs sm:text-sm font-medium text-slate-600">
                            Showing CA (40), Exam (60), and Total (100) breakdown.
                        </p>
                    </div>
                    <span className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg self-start sm:self-auto">
                        {scoredStudents.length}/{totalStudents} scored
                    </span>
                </div>

                {students.length === 0 ? (
                    <div className="py-16 px-6 text-center">
                        <p className="text-base font-bold text-slate-900">No students assigned to this subject</p>
                        <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                            Check class roster or subject exemptions on the subjects management page.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Mobile Cards */}
                        <div className="md:hidden divide-y divide-slate-200">
                            {students.map((student: any, i: number) => {
                                const sc = scoreMap[student.id];
                                const hasScore = !!sc;
                                const listName = formatStudentListName(
                                    student.lastName,
                                    student.firstName,
                                    student.middleName
                                );
                                const fullName = formatStudentFullName(
                                    student.lastName,
                                    student.firstName,
                                    student.middleName
                                );

                                return (
                                    <div key={student.id} className="p-4 space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                {student.passportPhoto ? (
                                                    <div className="relative h-10 w-10 rounded-xl overflow-hidden shrink-0 border border-slate-200">
                                                        <Image
                                                            src={student.passportPhoto}
                                                            alt={fullName}
                                                            fill
                                                            className="object-cover"
                                                            sizes="40px"
                                                            unoptimized={student.passportPhoto.startsWith("data:")}
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-black text-xs shrink-0 uppercase">
                                                        {student.firstName?.[0]}
                                                        {student.lastName?.[0]}
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <p
                                                        title={fullName}
                                                        className="font-bold text-slate-900 text-sm uppercase leading-tight truncate"
                                                    >
                                                        {i + 1}. {listName}
                                                    </p>
                                                    <p className="text-xs font-mono font-semibold text-slate-600 truncate">
                                                        {student.admissionNumber}
                                                    </p>
                                                </div>
                                            </div>

                                            <span
                                                className={cn(
                                                    "shrink-0 px-2.5 py-0.5 rounded-md text-[11px] font-bold border",
                                                    hasScore
                                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                                )}
                                            >
                                                {hasScore ? "Scored" : "Pending"}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 pt-1">
                                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                                                <span className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                                                    CA (40)
                                                </span>
                                                <ScoreBadge score={sc?.caScore ?? null} max={40} />
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                                                <span className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                                                    Exam (60)
                                                </span>
                                                <ScoreBadge score={sc?.examScore ?? null} max={60} />
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                                                <span className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                                                    Total (100)
                                                </span>
                                                <ScoreBadge score={sc?.totalScore ?? null} max={100} />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-primary/[0.05] border-b border-primary/15">
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary w-14">
                                            #
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary">
                                            Student
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            CA Score (40)
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Exam Score (60)
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Total (100)
                                        </th>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Status
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200/70 bg-white">
                                    {students.map((student: any, i: number) => {
                                        const sc = scoreMap[student.id];
                                        const hasScore = !!sc;
                                        const listName = formatStudentListName(
                                            student.lastName,
                                            student.firstName,
                                            student.middleName
                                        );
                                        const fullName = formatStudentFullName(
                                            student.lastName,
                                            student.firstName,
                                            student.middleName
                                        );

                                        return (
                                            <tr key={student.id} className="hover:bg-primary/[0.02] transition-colors">
                                                <td className="px-5 py-3.5 text-xs font-bold text-slate-600 tabular-nums">
                                                    {i + 1}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        {student.passportPhoto ? (
                                                            <div className="relative h-9 w-9 rounded-xl overflow-hidden shrink-0 border border-slate-200">
                                                                <Image
                                                                    src={student.passportPhoto}
                                                                    alt={fullName}
                                                                    fill
                                                                    className="object-cover"
                                                                    sizes="36px"
                                                                    unoptimized={student.passportPhoto.startsWith("data:")}
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-black text-xs shrink-0 uppercase">
                                                                {student.firstName?.[0]}
                                                                {student.lastName?.[0]}
                                                            </div>
                                                        )}
                                                        <div>
                                                            <p
                                                                title={fullName}
                                                                className="font-bold text-slate-900 text-sm uppercase leading-tight"
                                                            >
                                                                {listName}
                                                            </p>
                                                            <p className="text-xs font-mono text-slate-600 font-semibold">
                                                                {student.admissionNumber}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 text-center">
                                                    <ScoreBadge score={sc?.caScore ?? null} max={40} />
                                                </td>
                                                <td className="px-4 py-3.5 text-center">
                                                    <ScoreBadge score={sc?.examScore ?? null} max={60} />
                                                </td>
                                                <td className="px-4 py-3.5 text-center">
                                                    <ScoreBadge score={sc?.totalScore ?? null} max={100} />
                                                </td>
                                                <td className="px-5 py-3.5 text-center">
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border",
                                                            hasScore
                                                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                                : "bg-slate-100 text-slate-700 border-slate-200"
                                                        )}
                                                    >
                                                        {hasScore ? "Scored" : "Pending"}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
