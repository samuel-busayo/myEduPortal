import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AcademicsTabs } from "./academics-tabs";
import { PortalHeroHeader } from "@/components/portal-hero-header";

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
            {/* Hero Banner */}
            <PortalHeroHeader
                badge="Academics"
                title="Academic Setup & Curriculum"
                subtitle={
                    <>
                        Configure academic sessions, term calendars, class structures, and subject allocations for{" "}
                        <span className="font-bold text-primary">
                            {school?.name || "your school"}
                            {school?.campusName ? ` (${school.campusName})` : ""}
                        </span>
                        .
                    </>
                }
                metaPills={
                    <>
                        <span
                            className={`inline-flex items-center text-xs font-bold px-3 py-1.5 rounded-xl border ${activeSession
                                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                    : "bg-amber-50 border-amber-200 text-amber-800"
                                }`}
                        >
                            Session: {activeSession ? activeSession.name : "None Active"}
                        </span>
                        <span
                            className={`inline-flex items-center text-xs font-bold px-3 py-1.5 rounded-xl border ${activeTerm
                                    ? "bg-sky-50 border-sky-200 text-sky-800"
                                    : "bg-amber-50 border-amber-200 text-amber-800"
                                }`}
                        >
                            Term: {activeTerm ? activeTerm.name : "None Active"}
                        </span>
                    </>
                }
            />

            {/* 4-Card KPI Structural Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Academic Sessions
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary mt-2 tabular-nums">
                        {sessions.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        {activeSession ? `Active: ${activeSession.name}` : "No active session"}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Classes &amp; Arms
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-700 mt-2 tabular-nums">
                        {classes.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        {activeClassesCount} active • {totalArmsCount} arm{totalArmsCount === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Curriculum Subjects
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-violet-700 mt-2 tabular-nums">
                        {uniqueSubjectGroupsCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        {subjects.length} class/arm allocation{subjects.length === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Mock Exam Windows
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-700 mt-2 tabular-nums">
                        {totalMocksCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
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
