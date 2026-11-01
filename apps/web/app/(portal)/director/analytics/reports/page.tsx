import { getCrossCampusAnalytics } from "@/app/actions/director";
import { AnalyticsNav } from "../analytics-nav";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileCheck2, Building2 } from "lucide-react";

export const metadata = {
    title: "Report Cards & Grading Analytics | Director Portal",
    description: "Score entry metrics and report card generation status per campus."
};

export const dynamic = "force-dynamic";

export default async function ReportsAnalyticsPage() {
    const res = await getCrossCampusAnalytics("reports");

    if (!res.success || !res.data) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <p className="text-sm font-semibold">{res.error || "Unable to load reports analytics."}</p>
                </div>
            </div>
        );
    }

    const campuses: any[] = res.data;
    const totalScores = campuses.reduce((acc, c) => acc + c.totalScoresRecorded, 0);

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                    Institutional Analytics
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                    Grading activity, score entry metrics, and term report operations across campuses.
                </p>
            </div>

            <AnalyticsNav />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                                {campus.studentCount} enrolled students
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="p-4 rounded-xl bg-muted/50 border border-border/40 text-center">
                                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Total Assessment Scores Recorded
                                </span>
                                <p className="text-2xl font-black text-primary mt-1">
                                    {campus.totalScoresRecorded.toLocaleString()}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}

