import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AcademicsTabs } from "./academics-tabs";

export const dynamic = "force-dynamic";

export default async function AcademicsPage() {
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

    const schoolId = user.schoolId;

    const [school, sessions, classes, subjects, gradingSystems] = await Promise.all([
        db.school.findUnique({
            where: { id: schoolId },
            select: { name: true, campusName: true, themePrimary: true },
        }),
        (db as any).academicSession.findMany({
            where: { schoolId },
            include: {
                terms: {
                    orderBy: { startDate: "asc" },
                    include: {
                        mockExams: {
                            orderBy: { name: "asc" },
                            include: { gradingSystem: { select: { id: true, name: true } } },
                        },
                    },
                },
            },
            orderBy: { name: "desc" },
        }),
        db.class.findMany({
            where: { schoolId },
            include: {
                arms: { orderBy: { name: "asc" } },
                _count: { select: { students: true } },
            },
            orderBy: { name: "asc" },
        }),
        (db as any).subject.findMany({
            where: { class: { schoolId } },
            include: { class: true, classArm: true },
            orderBy: { name: "asc" },
        }),
        db.gradingSystem.findMany({
            where: { schoolId },
            select: { id: true, name: true, isDefault: true },
            orderBy: { name: "asc" },
        }),
    ]);

    const activeSession = sessions.find((s: any) => s.isActive);
    const activeTerm = sessions
        .flatMap((s: any) => s.terms || [])
        .find((t: any) => t.isActive);

    const activeClassesCount = classes.filter((c: any) => c.status === "ACTIVE").length;
    const totalArmsCount = classes.reduce((sum: number, c: any) => sum + (c.arms?.length || 0), 0);

    const uniqueSubjectGroupsCount = new Set(
        subjects.map((s: any) => String(s.name || "").toLowerCase().trim())
    ).size;

    const totalMocksCount = sessions.reduce(
        (sum: number, s: any) =>
            sum +
            (s.terms || []).reduce(
                (tSum: number, t: any) => tSum + (t.mockExams?.length || 0),
                0
            ),
        0
    );

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

    return (
        <div className="space-y-6 pb-12">
            {/* Clean Page Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Academics
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                        Academic Setup &amp; Curriculum
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Configure academic sessions, term calendars, class structures, and subject allocations for{" "}
                        <span className="font-semibold text-slate-700">
                            {school?.name || "your school"}
                            {school?.campusName ? ` (${school.campusName})` : ""}
                        </span>
                        .
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
                    <span
                        className={`inline-flex items-center rounded-md border px-3 py-1 text-xs font-semibold ${
                            activeSession
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-amber-50 border-amber-200 text-amber-800"
                        }`}
                    >
                        Session: {activeSession ? activeSession.name : "None Active"}
                    </span>
                    <span
                        className={`inline-flex items-center rounded-md border px-3 py-1 text-xs font-semibold ${
                            activeTerm
                                ? "bg-blue-50 border-blue-200 text-blue-800"
                                : "bg-slate-100 border-slate-200 text-slate-600"
                        }`}
                    >
                        Term: {activeTerm ? activeTerm.name : "None Active"}
                    </span>
                </div>
            </div>

            {/* 4-Card Structural Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Academic Sessions</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {sessions.length}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        {activeSession ? `Active: ${activeSession.name}` : "No active session"}
                    </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Classes &amp; Arms</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {classes.length}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        {activeClassesCount} active • {totalArmsCount} arm{totalArmsCount === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Curriculum Subjects</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {uniqueSubjectGroupsCount}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        {subjects.length} class/arm allocation{subjects.length === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Mock Exam Windows</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {totalMocksCount}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        Across configured academic terms
                    </p>
                </div>
            </div>

            <AcademicsTabs
                sessions={sessions}
                classes={classes}
                subjects={subjects}
                gradingSystems={gradingSystems}
                themePrimary={schoolThemeColor}
            />
        </div>
    );
}
