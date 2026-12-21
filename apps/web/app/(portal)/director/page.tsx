import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    Building2,
    Users,
    GraduationCap,
    ShieldCheck,
    Plus,
    BarChart3,
    Settings,
    ArrowUpRight,
    AlertCircle,
    CheckCircle2,
    Clock,
    School
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getDirectorDashboardData } from "@/app/actions/director";
import { UniPortTryoutSection } from "@/components/uniport-tryout-section";
import { PortalHeroHeader } from "@/components/portal-hero-header";

export const metadata = {
    title: "Executive Overview | Director Portal",
    description: "Multi-campus institutional governance, aggregated KPIs, and campus overview."
};

export const dynamic = "force-dynamic";

export default async function DirectorDashboardPage() {
    const result = await getDirectorDashboardData();

    if (!result.success || !result.group) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <h2 className="text-lg font-bold flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 text-rose-600" />
                        Executive Portal Error
                    </h2>
                    <p className="mt-2 text-sm text-rose-700">
                        {result.error || "Unable to load School Director profile."}
                    </p>
                </div>
            </div>
        );
    }

    const { group, kpis, campuses } = result;
    const quotaPercentage = Math.min(100, Math.round((kpis.totalCampuses / (kpis.maxCampuses || 1)) * 100));

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            {/* Top Executive Hero Header */}
            <PortalHeroHeader
                badge="Executive Governance"
                badgeIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                extraBadges={
                    <span className="text-xs text-muted-foreground font-mono">
                        {group.subdomain}.schmgtportal.com
                    </span>
                }
                title={group.name}
                subtitle={`Cross-campus institutional dashboard overseeing ${kpis.totalCampuses} operational ${kpis.totalCampuses === 1 ? "campus" : "campuses"}.`}
                metaPills={
                    <>
                        <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 text-primary" />
                            <span>Campuses: {kpis.totalCampuses} / {kpis.maxCampuses}</span>
                        </div>
                        <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-primary" />
                            <span>Staff: {kpis.totalTeachers.toLocaleString()}</span>
                        </div>
                        <div className="px-3 py-1.5 rounded-xl bg-primary/5 border border-primary/20 text-xs font-bold text-primary flex items-center gap-1.5">
                            <GraduationCap className="h-3.5 w-3.5" />
                            <span>Enrollment: {kpis.totalStudents.toLocaleString()} Students</span>
                        </div>
                    </>
                }
                actions={
                    <>
                        <Button asChild variant="outline" className="h-10 rounded-xl">
                            <Link href="/director/settings">
                                <Settings className="w-4 h-4 mr-2" />
                                Platform Branding
                            </Link>
                        </Button>
                        <Button asChild className="h-10 rounded-xl shadow-sm">
                            <Link href="/director/campuses">
                                <Plus className="w-4 h-4 mr-2" />
                                Manage Campuses
                            </Link>
                        </Button>
                    </>
                }
            />

            {/* Zero Campuses Notice / Advice Banner */}
            {campuses.length === 0 && (
                <div className="p-6 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 relative overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                            <div className="inline-flex items-center gap-1.5 text-primary font-bold text-sm">
                                <Building2 className="w-4 h-4" />
                                Ready to Setup Your Institution
                            </div>
                            <h3 className="text-lg font-bold text-foreground">
                                Welcome, School Director! Provision your first campus.
                            </h3>
                            <p className="text-sm text-muted-foreground max-w-2xl">
                                If your institution runs both <strong>Primary and Secondary</strong> sections, you can create one campus for Secondary and another for Primary. Each campus enjoys its own independent academic terms, classes, exams, and teachers.
                            </p>
                        </div>
                        <Button asChild size="lg" className="rounded-xl shadow-md shrink-0">
                            <Link href="/director/campuses">
                                <Plus className="w-4 h-4 mr-2" />
                                Add First Campus
                            </Link>
                        </Button>
                    </div>
                </div>
            )}

            {/* Pending Approvals Alert Banner */}
            {kpis.pendingApprovals > 0 && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-foreground">
                                {kpis.pendingApprovals} Co-Admin {kpis.pendingApprovals === 1 ? "Registration" : "Registrations"} Awaiting Approval
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Campus administrators have registered new co-admins that require your authorization before they can log in.
                            </p>
                        </div>
                    </div>
                    <Button asChild size="sm" variant="outline" className="rounded-lg border-amber-500/30 text-amber-600 hover:bg-amber-500/10">
                        <Link href="/director/approvals">
                            Review Approvals
                            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                    </Button>
                </div>
            )}

            {/* Primary KPI Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Campus Quota
                        </CardTitle>
                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                            <Building2 className="w-5 h-5" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black tracking-tight text-foreground">
                            {kpis.totalCampuses} <span className="text-sm font-normal text-muted-foreground">/ {kpis.maxCampuses}</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 mt-3 overflow-hidden">
                            <div 
                                className="bg-blue-600 h-1.5 rounded-full transition-all duration-500" 
                                style={{ width: `${quotaPercentage}%` }}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                            {kpis.maxCampuses - kpis.totalCampuses} campus allocation remaining
                        </p>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Total Students
                        </CardTitle>
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <GraduationCap className="w-5 h-5" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black tracking-tight text-foreground">
                            {kpis.totalStudents.toLocaleString()}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            Enrolled across all active campuses
                        </p>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Total Staff & Faculty
                        </CardTitle>
                        <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                            <Users className="w-5 h-5" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black tracking-tight text-foreground">
                            {kpis.totalTeachers.toLocaleString()}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                            Certified educators on active rosters
                        </p>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Compliance & Security
                        </CardTitle>
                        <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black tracking-tight text-foreground">
                            {kpis.pendingApprovals === 0 ? "100%" : `${kpis.pendingApprovals} Pending`}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                            {kpis.pendingApprovals === 0 ? "All administrator accounts verified" : "Action required in Approvals tab"}
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Campus Comparison Breakdown */}
            <Card className="rounded-2xl border-border/60 shadow-sm">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div>
                        <CardTitle className="text-lg font-bold text-foreground">
                            Operational Campuses
                        </CardTitle>
                        <CardDescription className="text-xs text-muted-foreground">
                            Individual campus performance, administrators, and academic terms.
                        </CardDescription>
                    </div>
                    <Button asChild variant="outline" size="sm" className="self-start sm:self-auto rounded-xl shrink-0">
                        <Link href="/director/campuses">
                            View All Details
                            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                    </Button>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="font-semibold text-xs">Campus Name</TableHead>
                                <TableHead className="font-semibold text-xs">Campus Administrator</TableHead>
                                <TableHead className="font-semibold text-xs">Academic Term</TableHead>
                                <TableHead className="font-semibold text-xs text-center">Students</TableHead>
                                <TableHead className="font-semibold text-xs text-center">Teachers</TableHead>
                                <TableHead className="font-semibold text-xs text-center">Status</TableHead>
                                <TableHead className="font-semibold text-xs text-right pr-6">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {campuses.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                                        <School className="w-8 h-8 mx-auto text-muted-foreground/40 mb-2" />
                                        No campuses provisioned yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                campuses.map((campus) => (
                                    <TableRow key={campus.id} className="hover:bg-muted/40 transition-colors">
                                        <TableCell className="font-bold text-foreground">
                                            <div className="flex items-center gap-2">
                                                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                                                    {campus.campusName.slice(0, 2).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-foreground leading-none">
                                                        {campus.campusName}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground mt-1">
                                                        {campus.classesCount} active classes
                                                    </p>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-sm font-medium text-foreground">
                                                {campus.adminName}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {campus.adminRoleTitle} • {campus.adminEmail}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-sm font-medium text-foreground">
                                                {campus.activeSessionName}
                                            </div>
                                            <div className="text-xs text-muted-foreground flex items-center gap-1">
                                                <Clock className="w-3 h-3 text-primary" />
                                                {campus.activeTermName}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center font-bold text-foreground">
                                            {campus.studentCount.toLocaleString()}
                                        </TableCell>
                                        <TableCell className="text-center font-bold text-foreground">
                                            {campus.teacherCount.toLocaleString()}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <Badge 
                                                variant="outline" 
                                                className={`text-xs font-semibold ${
                                                    campus.status === "ACTIVE" 
                                                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                                        : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                                                }`}
                                            >
                                                {campus.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right pr-6">
                                            <Button asChild size="sm" variant="ghost" className="h-8 rounded-lg">
                                                <Link href={`/director/campuses`}>
                                                    Configure
                                                </Link>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* Executive Personnel & Academic Oversight Suite */}
            <div className="space-y-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-muted-foreground">
                    Executive Personnel &amp; Academic Oversight
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors p-5 flex flex-col justify-between">
                        <div>
                            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center mb-3">
                                <ShieldCheck className="w-4 h-4" />
                            </div>
                            <h3 className="text-sm font-bold text-foreground">Campus Administrators</h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Full profiles, login emails &amp; vault passwords per campus.
                            </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="w-full rounded-xl mt-4">
                            <Link href="/director/administrators">
                                Open Admin Directory <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                            </Link>
                        </Button>
                    </Card>

                    <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors p-5 flex flex-col justify-between">
                        <div>
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-3">
                                <Users className="w-4 h-4" />
                            </div>
                            <h3 className="text-sm font-bold text-foreground">Teachers &amp; Class Teachers</h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Faculty profiles, class/subject assignments, emails &amp; passwords.
                            </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="w-full rounded-xl mt-4">
                            <Link href="/director/teachers">
                                Open Faculty Directory <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                            </Link>
                        </Button>
                    </Card>

                    <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors p-5 flex flex-col justify-between">
                        <div>
                            <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center mb-3">
                                <GraduationCap className="w-4 h-4" />
                            </div>
                            <h3 className="text-sm font-bold text-foreground">Campus Exams &amp; CBT Stats</h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Inspect question papers, answer keys &amp; read-only statistical results.
                            </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="w-full rounded-xl mt-4">
                            <Link href="/director/exams">
                                Inspect Campus Exams <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                            </Link>
                        </Button>
                    </Card>

                    <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors p-5 flex flex-col justify-between">
                        <div>
                            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center mb-3">
                                <BarChart3 className="w-4 h-4" />
                            </div>
                            <h3 className="text-sm font-bold text-foreground">Broadsheets &amp; Report Cards</h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Detailed matrices, A4 report sheets &amp; statistical breakdowns.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-4">
                            <Button asChild variant="outline" size="sm" className="rounded-xl text-xs px-2">
                                <Link href="/director/broadsheet">Broadsheets</Link>
                            </Button>
                            <Button asChild variant="outline" size="sm" className="rounded-xl text-xs px-2">
                                <Link href="/director/report-cards">Report Cards</Link>
                            </Button>
                        </div>
                    </Card>
                </div>
            </div>

            {/* Quick Analytics & Governance Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                            <BarChart3 className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-foreground">Cross-Campus Analytics</h3>
                            <p className="text-xs text-muted-foreground">Comparative statistics</p>
                        </div>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                        Compare enrollment distributions, academic terms, and CBT performance across all campuses in your group.
                    </p>
                    <Button asChild variant="outline" size="sm" className="w-full rounded-xl">
                        <Link href="/director/analytics/students">
                            Explore Analytics
                            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                    </Button>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-foreground">Administrator Governance</h3>
                            <p className="text-xs text-muted-foreground">Co-admin authorizations</p>
                        </div>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                        Maintain executive control by reviewing and approving staff members appointed as co-administrators by campus heads.
                    </p>
                    <Button asChild variant="outline" size="sm" className="w-full rounded-xl">
                        <Link href="/director/approvals">
                            Review Approvals ({kpis.pendingApprovals})
                            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                    </Button>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm hover:border-primary/40 transition-colors p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                            <Settings className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-foreground">Unified Branding</h3>
                            <p className="text-xs text-muted-foreground">Group-wide identity</p>
                        </div>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                        Manage your institution&apos;s legal name, crest/logo, and color themes. Changes automatically synchronize across all campuses.
                    </p>
                    <Button asChild variant="outline" size="sm" className="w-full rounded-xl">
                        <Link href="/director/settings">
                            Branding Settings
                            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                    </Button>
                </Card>
            </div>

            <UniPortTryoutSection role="DIRECTOR" subdomain={group.subdomain} />
        </div>
    );
}

