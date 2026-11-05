import { getCrossCampusAnalytics } from "@/app/actions/director";
import { AnalyticsNav } from "../analytics-nav";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Laptop, CheckCircle2, Building2, AlertCircle, Eye } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = {
    title: "CBT & Exams Analytics | Director Portal",
    description: "Computer-Based Test schedules, submissions, and exam activity across campuses."
};

export const dynamic = "force-dynamic";

export default async function CbtAnalyticsPage() {
    const res = await getCrossCampusAnalytics("cbt");

    if (!res.success || !res.data) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <p className="text-sm font-semibold">{res.error || "Unable to load CBT analytics."}</p>
                </div>
            </div>
        );
    }

    const campuses: any[] = res.data;
    const totalExams = campuses.reduce((acc, c) => acc + c.totalExams, 0);
    const totalSubmissions = campuses.reduce((acc, c) => acc + c.totalSubmissions, 0);

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                    Institutional Analytics
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                    Exams and Computer-Based Testing engagement across campuses.
                </p>
            </div>

            <AnalyticsNav />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/70">
                <div>
                    <p className="text-xs font-black uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-indigo-600" /> Deep Exam Paper &amp; Statistical Results Audit
                    </p>
                    <p className="text-xs text-indigo-800/80 mt-0.5">
                        Inspect individual campus exams, authored questions &amp; answer keys, and read-only statistical item/grade breakdowns.
                    </p>
                </div>
                <Button asChild size="sm" className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shrink-0">
                    <Link href="/director/exams">Open Cross-Campus Exams Inspector</Link>
                </Button>
            </div>

            {/* Aggregated Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card className="rounded-2xl border-border/60 shadow-sm p-5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Total Exams Created
                    </p>
                    <p className="text-2xl font-black text-foreground mt-1">
                        {totalExams.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Across all academic sessions</p>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm p-5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Total Student Submissions
                    </p>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                        {totalSubmissions.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Automated grade records captured</p>
                </Card>
            </div>

            {/* Per Campus Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {campuses.map((campus) => (
                    <Card key={campus.campusId} className="rounded-2xl border-border/60 shadow-sm">
                        <CardHeader className="pb-3">
                            <div className="flex items-center gap-2">
                                <Building2 className="w-5 h-5 text-primary" />
                                <CardTitle className="text-base font-bold text-foreground">
                                    {campus.campusName}
                                </CardTitle>
                            </div>
                            <CardDescription className="text-xs text-muted-foreground">
                                Examination participation
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40 text-xs">
                                <span className="text-muted-foreground">Total Exams</span>
                                <span className="font-bold text-foreground">{campus.totalExams}</span>
                            </div>
                            <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40 text-xs">
                                <span className="text-muted-foreground">Currently Active</span>
                                <Badge variant="outline" className="text-xs font-semibold bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                                    {campus.activeExams} Active
                                </Badge>
                            </div>
                            <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40 text-xs">
                                <span className="text-muted-foreground">Submissions</span>
                                <span className="font-bold text-primary">{campus.totalSubmissions.toLocaleString()}</span>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}

