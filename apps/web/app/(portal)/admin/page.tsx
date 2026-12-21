import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    Users,
    GraduationCap,
    FileText,
    Plus,
    BookOpen,
    Clock,
    ChevronRight,
    UserCheck,
    FileCheck2,
    Laptop,
    Calendar,
    ShieldCheck,
    Layers,
    FlaskConical,
    Award,
    DollarSign,
    Settings2,
    ArrowUpRight,
    CheckCircle2,
    AlertCircle,
    Sparkles,
    Eye
} from "lucide-react";
import Link from "next/link";
import { prisma as db } from "@/lib/db";
import { formatStudentListName } from "@/lib/utils";
import { filterAssessmentsByAcademicWindow } from "@/lib/cbt-category";
import { getCachedSession } from "@/lib/server-session";
import { redirect } from "next/navigation";
import { UniPortTryoutSection } from "@/components/uniport-tryout-section";
import { PortalHeroHeader } from "@/components/portal-hero-header";

export default async function AdminDashboardPage() {
    const session = await getCachedSession();
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }

    if (!user.schoolId) {
        return (
            <div className="p-10 font-bold text-rose-500 bg-rose-50 rounded-2xl border border-rose-200">
                Error: Administrator account is not linked to an active school profile.
            </div>
        );
    }

    const schoolId = user.schoolId;

    // Fetch live school statistics with optimized queries and fault-tolerant fallbacks
    const [
        teacherCount,
        classCount,
        armCount,
        parentCount,
        publishedOrActiveExams,
        latestStudents,
        activeSessionData,
        pendingSubmissions,
        recentExamsRaw,
        schoolInfo,
        dbUser,
        genderStats
    ] = await Promise.all([
        db.teacherProfile.count({ where: { user: { schoolId } } }).catch(() => 0),
        db.class.count({ where: { schoolId } }).catch(() => 0),
        (db as any).classArm.count({ where: { class: { schoolId } } }).catch(() => 0),
        db.parentProfile.count({ where: { schoolId } }).catch(() => 0),
        (db as any).exam.findMany({
            where: { schoolId, status: { in: ["PUBLISHED", "ACTIVE"] } },
            select: { id: true, status: true, startAt: true, endAt: true, createdAt: true },
        }).catch(() => []),
        db.studentProfile.findMany({
            where: { schoolId },
            take: 5,
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                passportPhoto: true,
                createdAt: true,
                user: { select: { name: true, email: true } },
                class: { select: { name: true } },
                classArm: { select: { name: true } }
            }
        }).catch(() => []),
        (db as any).academicSession.findFirst({
            where: { schoolId, isActive: true },
            select: {
                id: true,
                name: true,
                startDate: true,
                endDate: true,
                isActive: true,
                terms: {
                    where: { isActive: true },
                    select: {
                        id: true,
                        name: true,
                        sessionId: true,
                        startDate: true,
                        endDate: true,
                        isActive: true,
                    },
                },
            },
        }).catch(() => null),
        db.scoreSubmission.findMany({
            where: {
                schoolId,
                status: "PENDING"
            },
            take: 5,
            orderBy: { submittedAt: "desc" },
            include: {
                class: { select: { name: true } },
                classArm: { select: { name: true } },
                subject: { select: { name: true } },
                teacher: {
                    select: {
                        firstName: true,
                        lastName: true,
                        user: { select: { name: true } }
                    }
                }
            }
        }).catch(() => []),
        (db as any).exam.findMany({
            where: { schoolId },
            take: 24,
            orderBy: { startAt: "desc" },
            include: {
                subject: { select: { name: true } },
                class: { select: { name: true } },
                _count: { select: { questions: true, submissions: true } }
            }
        }).catch(() => []),
        (db as any).school.findUnique({
            where: { id: schoolId },
            select: { name: true, logoUrl: true, themePrimary: true }
        }).catch(() => null),
        db.user.findUnique({
            where: { id: user.id },
            select: { name: true, adminProfile: { select: { roleTitle: true } } }
        }).catch(() => null),
        db.studentProfile.groupBy({
            by: ["gender"],
            where: { schoolId },
            _count: { _all: true }
        }).catch(() => [])
    ]);

    // Student count derived directly from genderStats to save a separate full table count query
    const studentCount = Array.isArray(genderStats)
        ? (genderStats as any[]).reduce((acc: number, curr: any) => acc + (curr._count?._all || 0), 0)
        : 0;

    const activeTermObj = activeSessionData?.terms?.[0] || null;
    const activeExamsCount = activeTermObj
        ? filterAssessmentsByAcademicWindow(publishedOrActiveExams as any[], {
              sessions: activeSessionData ? [activeSessionData] : [],
              terms: [activeTermObj],
              selectedSessionId: activeSessionData?.id,
              selectedTermId: activeTermObj.id,
              activeTermId: activeTermObj.id,
          }).length
        : publishedOrActiveExams.length;
    const recentExams = (
        activeTermObj
            ? filterAssessmentsByAcademicWindow(recentExamsRaw as any[], {
                  sessions: activeSessionData ? [activeSessionData] : [],
                  terms: [activeTermObj],
                  selectedSessionId: activeSessionData?.id,
                  selectedTermId: activeTermObj.id,
                  activeTermId: activeTermObj.id,
              })
            : recentExamsRaw
    ).slice(0, 4);

    const activeSession = activeSessionData ? activeSessionData.name : "Not Set";
    const activeTerm = activeSessionData?.terms?.[0] ? activeSessionData.terms[0].name : "Not Set";
    const adminName = dbUser?.name || user.name || "Administrator";
    const roleTitle = dbUser?.adminProfile?.roleTitle || "School Administrator";
    const schoolThemeColor = schoolInfo?.themePrimary || "hsl(var(--primary))";

    // Gender breakdown calculation
    const maleCount = Array.isArray(genderStats) ? (genderStats as any[]).find((g) => (g.gender || "").toLowerCase() === "male")?._count?._all || 0 : 0;
    const femaleCount = Array.isArray(genderStats) ? (genderStats as any[]).find((g) => (g.gender || "").toLowerCase() === "female")?._count?._all || 0 : 0;

    const getInitials = (name: string) => {
        return (name || "ST")
            .split(" ")
            .filter(Boolean)
            .map((n) => n[0])
            .slice(0, 2)
            .join("")
            .toUpperCase();
    };

    const formatDate = (date: Date | string | null | undefined) => {
        if (!date) return "Recently";
        try {
            return new Date(date).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric"
            });
        } catch {
            return "Recently";
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">
            {/* ── EXECUTIVE HERO COMMAND BANNER (LEFT-TO-RIGHT) ──── */}
            <PortalHeroHeader
                themeColor={schoolInfo?.themePrimary || undefined}
                badge={roleTitle}
                badgeIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                title={`Welcome back, ${adminName}`}
                subtitle={`${schoolInfo?.name ? `${schoolInfo.name} Command Center` : "Institutional Command Center"} • Track academic operations, verify score submissions, and oversee CBT evaluations.`}
                metaPills={
                    <>
                        <div className="px-3 py-1.5 rounded-xl bg-slate-100/80 border border-slate-200/80 text-xs font-semibold text-slate-700 flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-slate-600" />
                            <span className="text-slate-500 font-normal">Session:</span>
                            <strong className="text-slate-900 font-bold">{activeSession}</strong>
                        </div>
                        <div className="px-3 py-1.5 rounded-xl bg-slate-100/80 border border-slate-200/80 text-xs font-semibold text-slate-700 flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-slate-600" />
                            <span className="text-slate-500 font-normal">Term:</span>
                            <strong className="text-slate-900 font-bold">{activeTerm}</strong>
                        </div>
                        <div className="px-3 py-1.5 rounded-xl bg-slate-100/80 border border-slate-200/80 text-xs font-semibold text-slate-700 flex items-center gap-2">
                            <GraduationCap className="h-3.5 w-3.5 text-slate-600" />
                            <span className="text-slate-500 font-normal">Enrollment:</span>
                            <strong className="text-slate-900 font-bold">{studentCount.toLocaleString()} Students</strong>
                        </div>
                    </>
                }
                actions={
                    <>
                        <Button
                            className="text-white font-bold text-xs uppercase tracking-wider px-5 h-10 rounded-xl shadow-sm transition-all hover:-translate-y-0.5 active:translate-y-0"
                            style={{ backgroundColor: schoolThemeColor }}
                            asChild
                        >
                            <Link href="/admin/students">
                                <Plus className="mr-1.5 h-4 w-4" /> Enroll Student
                            </Link>
                        </Button>
                        <Button variant="outline" className="bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-200 hover:border-slate-300 font-bold text-xs uppercase tracking-wider px-5 h-10 rounded-xl shadow-xs transition-all hover:-translate-y-0.5 active:translate-y-0" asChild>
                            <Link href="/admin/teachers">
                                <Plus className="mr-1.5 h-4 w-4" /> Add Teacher
                            </Link>
                        </Button>
                        <Button variant="outline" className="bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-200 hover:border-slate-300 font-bold text-xs uppercase tracking-wider px-4 h-10 rounded-xl shadow-xs transition-all hover:-translate-y-0.5 active:translate-y-0" asChild>
                            <Link href="/admin/cbt">
                                <Laptop className="mr-1.5 h-4 w-4 text-slate-700" /> CBT Hub
                            </Link>
                        </Button>
                    </>
                }
            />

            {/* ── CORE METRICS STATS GRID ──────────────────────────────────── */}
            <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                {/* 1. Students */}
                <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 bg-white group rounded-2xl">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Total Students</span>
                            <div className="p-2 bg-indigo-50 group-hover:bg-indigo-100 text-indigo-600 rounded-xl transition-colors">
                                <GraduationCap className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{studentCount.toLocaleString()}</div>
                        <div className="flex items-center gap-1.5 mt-2.5 text-[10px] sm:text-[11px] font-semibold text-slate-500">
                            <span className="text-indigo-600 font-bold">{maleCount}M</span>
                            <span>•</span>
                            <span className="text-purple-600 font-bold">{femaleCount}F</span>
                            <span>enrolled</span>
                        </div>
                    </CardContent>
                </Card>

                {/* 2. Teachers */}
                <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 bg-white group rounded-2xl">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Faculty Staff</span>
                            <div className="p-2 bg-emerald-50 group-hover:bg-emerald-100 text-emerald-600 rounded-xl transition-colors">
                                <Users className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{teacherCount.toLocaleString()}</div>
                        <div className="flex items-center gap-1 mt-2.5 text-[10px] sm:text-[11px] font-semibold text-emerald-600">
                            <span>Academic instructors</span>
                        </div>
                    </CardContent>
                </Card>

                {/* 3. Classes & Arms */}
                <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 bg-white group rounded-2xl">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Class Streams</span>
                            <div className="p-2 bg-violet-50 group-hover:bg-violet-100 text-violet-600 rounded-xl transition-colors">
                                <BookOpen className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{classCount.toLocaleString()}</div>
                        <div className="flex items-center gap-1 mt-2.5 text-[10px] sm:text-[11px] font-semibold text-slate-500">
                            <span>{armCount} Class arm{armCount !== 1 ? "s" : ""}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* 4. Parents */}
                <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 bg-white group rounded-2xl">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Guardians</span>
                            <div className="p-2 bg-sky-50 group-hover:bg-sky-100 text-sky-600 rounded-xl transition-colors">
                                <UserCheck className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{parentCount.toLocaleString()}</div>
                        <div className="flex items-center gap-1 mt-2.5 text-[10px] sm:text-[11px] font-semibold text-slate-500">
                            <span>Linked to portal</span>
                        </div>
                    </CardContent>
                </Card>

                {/* 5. Score Approvals */}
                <Card className={`border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 bg-white group rounded-2xl ${pendingSubmissions.length > 0 ? "ring-2 ring-amber-400/40 bg-amber-50/20" : ""
                    }`}>
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Score Approvals</span>
                            <div className={`p-2 rounded-xl transition-colors ${pendingSubmissions.length > 0 ? "bg-amber-100 text-amber-700" : "bg-emerald-50 text-emerald-600"
                                }`}>
                                <FileCheck2 className="h-4 w-4" />
                            </div>
                        </div>
                        <div className={`text-2xl sm:text-3xl font-black tracking-tight ${pendingSubmissions.length > 0 ? "text-amber-700" : "text-slate-900"
                            }`}>
                            {pendingSubmissions.length}
                        </div>
                        <div className="flex items-center gap-1 mt-2.5 text-[10px] sm:text-[11px] font-semibold">
                            {pendingSubmissions.length > 0 ? (
                                <span className="text-amber-700 font-bold flex items-center gap-1">
                                    <AlertCircle className="h-3 w-3" /> Needs sign-off
                                </span>
                            ) : (
                                <span className="text-emerald-600 font-bold flex items-center gap-1">
                                    <CheckCircle2 className="h-3 w-3" /> All approved
                                </span>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* 6. CBT & Examinations */}
                <Card className="border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 bg-white group rounded-2xl">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">CBT Exams</span>
                            <div className="p-2 bg-rose-50 group-hover:bg-rose-100 text-rose-600 rounded-xl transition-colors">
                                <Laptop className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{activeExamsCount}</div>
                        <div className="flex items-center gap-1 mt-2.5 text-[10px] sm:text-[11px] font-semibold text-rose-600">
                            <span>Published papers</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* ── QUICK OPERATIONS COMMAND HUB ────────────────────────────── */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight">
                            Quick Operations Command Hub
                        </h2>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">Direct shortcuts to high-frequency administrative workflows and academic registries.</p>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {/* Shortcut 1: Student Registry */}
                    <Link
                        href="/admin/students"
                        className="group p-4 bg-white hover:bg-indigo-50/40 rounded-2xl border border-slate-200 hover:border-indigo-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-indigo-50 group-hover:bg-indigo-600 group-hover:text-white text-indigo-600 flex items-center justify-center transition-colors">
                                <GraduationCap className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">Student Admissions</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Manage enrollments, IDs & bio-data</p>
                        </div>
                    </Link>

                    {/* Shortcut 2: Faculty Directory */}
                    <Link
                        href="/admin/teachers"
                        className="group p-4 bg-white hover:bg-emerald-50/40 rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-emerald-50 group-hover:bg-emerald-600 group-hover:text-white text-emerald-600 flex items-center justify-center transition-colors">
                                <Users className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-emerald-600 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">Faculty & Teachers</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Class teachers & subject assignments</p>
                        </div>
                    </Link>

                    {/* Shortcut 3: CBT Examination Center */}
                    <Link
                        href="/admin/cbt"
                        className="group p-4 bg-white hover:bg-rose-50/40 rounded-2xl border border-slate-200 hover:border-rose-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-rose-50 group-hover:bg-rose-600 group-hover:text-white text-rose-600 flex items-center justify-center transition-colors">
                                <Laptop className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-rose-600 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-rose-600 transition-colors">CBT / Practical Center</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Manage CBT, CBP & CBE papers</p>
                        </div>
                    </Link>

                    {/* Shortcut 4: Score Approvals */}
                    <Link
                        href="/admin/submissions"
                        className="group p-4 bg-white hover:bg-amber-50/40 rounded-2xl border border-slate-200 hover:border-amber-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-amber-50 group-hover:bg-amber-600 group-hover:text-white text-amber-600 flex items-center justify-center transition-colors">
                                <FileCheck2 className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-600 transition-colors">Score Approvals</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Review & lock termly score entries</p>
                        </div>
                    </Link>

                    {/* Shortcut 5: Broadsheet & Results */}
                    <Link
                        href="/admin/broadsheet"
                        className="group p-4 bg-white hover:bg-violet-50/40 rounded-2xl border border-slate-200 hover:border-violet-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-violet-50 group-hover:bg-violet-600 group-hover:text-white text-violet-600 flex items-center justify-center transition-colors">
                                <Award className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-violet-600 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-violet-600 transition-colors">Broadsheet & Results</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Master performance grade sheet</p>
                        </div>
                    </Link>

                    {/* Shortcut 6: Report Sheet Generation */}
                    <Link
                        href="/admin/report-sheets"
                        className="group p-4 bg-white hover:bg-sky-50/40 rounded-2xl border border-slate-200 hover:border-sky-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-sky-50 group-hover:bg-sky-600 group-hover:text-white text-sky-600 flex items-center justify-center transition-colors">
                                <FileText className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-sky-600 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-600 transition-colors">Termly Report Cards</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Generate & print official PDF reports</p>
                        </div>
                    </Link>

                    {/* Shortcut 7: School Bills & Fees */}
                    <Link
                        href="/admin/bills"
                        className="group p-4 bg-white hover:bg-teal-50/40 rounded-2xl border border-slate-200 hover:border-teal-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-teal-50 group-hover:bg-teal-600 group-hover:text-white text-teal-600 flex items-center justify-center transition-colors">
                                <DollarSign className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-teal-600 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-teal-600 transition-colors">Bills & Fee Schedules</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Track fee invoices & payments</p>
                        </div>
                    </Link>

                    {/* Shortcut 8: Academic Calendar & Sessions */}
                    <Link
                        href="/admin/academics"
                        className="group p-4 bg-white hover:bg-slate-100 rounded-2xl border border-slate-200 hover:border-slate-400 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-10 w-10 rounded-xl bg-slate-100 group-hover:bg-slate-800 group-hover:text-white text-slate-700 flex items-center justify-center transition-colors">
                                <Settings2 className="h-5 w-5" />
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-slate-800 transition-colors" />
                        </div>
                        <div className="mt-3">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-slate-800 transition-colors">Academic Settings</h3>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5 line-clamp-1">Sessions, terms & grading schema</p>
                        </div>
                    </Link>
                </div>
            </div>

            {/* ── TWO-COLUMN OPERATIONAL WORKLISTS ─────────────────────────── */}
            <div className="grid gap-6 lg:grid-cols-7 items-start">
                {/* Column 1 (4/7): Pending Score Approvals */}
                <Card className="lg:col-span-4 border-slate-200/90 shadow-sm rounded-3xl overflow-hidden bg-white">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/60 px-5 py-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="h-9 w-9 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center shrink-0">
                                    <FileCheck2 className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                    <CardTitle className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2 flex-wrap">
                                        Score Approval Queue
                                        {pendingSubmissions.length > 0 && (
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-200">
                                                {pendingSubmissions.length} Pending
                                            </span>
                                        )}
                                    </CardTitle>
                                    <CardDescription className="text-xs text-slate-500 font-medium">
                                        Subject assessment sheets submitted by academic staff awaiting approval.
                                    </CardDescription>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" className="self-start sm:self-auto text-primary font-bold text-xs hover:bg-primary/10 rounded-xl shrink-0" asChild>
                                <Link href="/admin/submissions">
                                    View All <ChevronRight className="h-3.5 w-3.5 ml-1" />
                                </Link>
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {pendingSubmissions.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                                {pendingSubmissions.map((sub: any) => {
                                    const teacherName = sub.teacher?.user?.name ||
                                        `${sub.teacher?.firstName || ""} ${sub.teacher?.lastName || ""}`.trim() ||
                                        "Faculty Instructor";
                                    return (
                                        <div key={sub.id} className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors">
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                <div className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-700 font-black text-xs flex items-center justify-center shrink-0">
                                                    {sub.subject?.name?.substring(0, 2).toUpperCase() || "SUB"}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <h4 className="text-sm font-black text-slate-900 truncate">
                                                            {sub.subject?.name || "Subject Score"}
                                                        </h4>
                                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                                                            {sub.class?.name || "Class"} {sub.classArm?.name ? `(${sub.classArm.name})` : ""}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                                                        Submitted by <span className="font-semibold text-slate-700">{teacherName}</span> • {formatDate(sub.submittedAt)}
                                                    </p>
                                                </div>
                                            </div>

                                            <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs uppercase tracking-wider h-8 px-3.5 rounded-xl shadow-xs shrink-0" asChild>
                                                <Link href="/admin/submissions">
                                                    Review
                                                </Link>
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="p-8 text-center space-y-2">
                                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                                    <CheckCircle2 className="h-6 w-6" />
                                </div>
                                <h3 className="text-sm font-bold text-slate-800">All Caught Up!</h3>
                                <p className="text-xs text-slate-500 font-medium max-w-sm mx-auto">
                                    There are currently no score submissions awaiting administrative approval.
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Column 2 (3/7): Recent Student Admissions */}
                <Card className="lg:col-span-3 border-slate-200/90 shadow-sm rounded-3xl overflow-hidden bg-white">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/60 px-5 py-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="h-9 w-9 rounded-xl bg-indigo-500/10 text-indigo-700 flex items-center justify-center shrink-0">
                                    <GraduationCap className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                    <CardTitle className="text-base font-black text-slate-900 tracking-tight">Recent Admissions</CardTitle>
                                    <CardDescription className="text-xs text-slate-500 font-medium">Latest enrolled students.</CardDescription>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" className="self-start sm:self-auto text-primary font-bold text-xs hover:bg-primary/10 rounded-xl shrink-0" asChild>
                                <Link href="/admin/students">
                                    View All <ChevronRight className="h-3.5 w-3.5 ml-1" />
                                </Link>
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {latestStudents.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                                {latestStudents.map((st: any) => {
                                    const studentName = formatStudentListName(st.lastName, st.firstName, st.middleName);
                                    const initials = getInitials(`${st.firstName || ""} ${st.lastName || ""}`);
                                    return (
                                        <div key={st.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="h-9 w-9 rounded-full bg-slate-800 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                                                    {initials}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-slate-900 truncate">{studentName}</p>
                                                    <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                                                        {st.class?.name || "Class unassigned"} {st.classArm?.name ? `• ${st.classArm.name}` : ""}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="text-right shrink-0">
                                                <span className="text-[10px] font-mono font-bold text-slate-600 block">
                                                    {st.admissionNumber || "Pending ID"}
                                                </span>
                                                <span className="text-[9px] font-semibold text-slate-400 block mt-0.5">
                                                    {formatDate(st.createdAt || st.enrollmentDate)}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="p-8 text-center text-slate-500 text-xs font-medium">
                                No students currently registered in database.
                            </div>
                        )}
                        <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
                            <Button variant="ghost" size="sm" className="text-primary font-bold text-xs w-full hover:bg-primary/10 rounded-xl" asChild>
                                <Link href="/admin/students">
                                    Manage Student Registry ({studentCount.toLocaleString()} total) <ChevronRight className="h-3.5 w-3.5 ml-1" />
                                </Link>
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* ── ACTIVE EXAMINATIONS & CBT MONITOR ───────────────────────── */}
            <Card className="border-slate-200/90 shadow-sm rounded-3xl overflow-hidden bg-white">
                <CardHeader className="border-b border-slate-100 bg-slate-50/60 px-5 py-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="h-9 w-9 rounded-xl bg-purple-500/10 text-purple-700 flex items-center justify-center shrink-0">
                                <Laptop className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <CardTitle className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                                    Assessments & Examinations Overview
                                </CardTitle>
                                <CardDescription className="text-xs text-slate-500 font-medium">
                                    Live CBT, CBP, and CBE assessments scheduled for students.
                                </CardDescription>
                            </div>
                        </div>
                        <Button variant="ghost" size="sm" className="self-start sm:self-auto text-primary font-bold text-xs hover:bg-primary/10 rounded-xl shrink-0" asChild>
                            <Link href="/admin/cbt">
                                View Examination Center <ChevronRight className="h-3.5 w-3.5 ml-1" />
                            </Link>
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {recentExams && recentExams.length > 0 ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-slate-50/80 border-b border-slate-100">
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider py-3 px-5">Assessment</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider py-3 px-4">Category</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider py-3 px-4">Class Target</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider py-3 px-4">Content</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider py-3 px-4">Submissions</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider py-3 px-4">Status</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider py-3 px-5 text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {recentExams.map((exam: any) => {
                                        const type = (exam.assessmentType || "CBT").toUpperCase();
                                        const isCbp = type.endsWith("_CBP") || type === "CBP";
                                        const isCbe = type.endsWith("_CBE") || type === "CBE";
                                        return (
                                            <TableRow key={exam.id} className="hover:bg-slate-50/80 transition-colors border-b border-slate-100">
                                                <TableCell className="px-5 py-3.5">
                                                    <div className="font-bold text-slate-900 text-sm">{exam.title}</div>
                                                    <div className="text-[11px] text-slate-500 font-medium">
                                                        {exam.subject?.name || "General Subject"}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5">
                                                    {isCbp ? (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase bg-purple-50 text-purple-700 border border-purple-200">
                                                            CBP Practical
                                                        </span>
                                                    ) : isCbe ? (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase bg-violet-50 text-violet-700 border border-violet-200">
                                                            CBE Combined
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase bg-blue-50 text-blue-700 border border-blue-200">
                                                            CBT Objective
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                                                    {exam.class?.name || "All Classes"}
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5 text-xs text-slate-600 font-medium">
                                                    {exam._count?.questions || 0} {isCbp ? "Tasks" : "Questions"}
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5">
                                                    <span className="text-xs font-bold text-slate-900">
                                                        {exam._count?.submissions || 0}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 font-medium block">Completed</span>
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${exam.status === "ACTIVE"
                                                            ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                                            : exam.status === "PUBLISHED"
                                                                ? "bg-blue-100 text-blue-800 border border-blue-200"
                                                                : exam.status === "CLOSED"
                                                                    ? "bg-slate-100 text-slate-700 border border-slate-200"
                                                                    : "bg-amber-100 text-amber-800 border border-amber-200"
                                                        }`}>
                                                        {exam.status}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5 text-right">
                                                    <Button variant="ghost" size="sm" className="h-8 px-2.5 text-slate-600 hover:text-primary hover:bg-slate-100 font-bold text-xs rounded-lg" asChild>
                                                        <Link href={`/admin/cbt`}>
                                                            <Eye className="h-3.5 w-3.5 mr-1" /> View
                                                        </Link>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="p-8 text-center text-slate-500 text-xs font-medium">
                            No assessments currently scheduled.
                        </div>
                    )}
                </CardContent>
            </Card>

            <UniPortTryoutSection role="ADMIN" />
        </div>
    );
}
