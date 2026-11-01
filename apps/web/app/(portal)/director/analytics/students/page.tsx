import { getCrossCampusAnalytics } from "@/app/actions/director";
import { AnalyticsNav } from "../analytics-nav";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Users, Building2, AlertCircle } from "lucide-react";

export const metadata = {
    title: "Student Enrollment Analytics | Director Portal",
    description: "Cross-campus enrollment statistics, gender distributions, and class rosters."
};

export const dynamic = "force-dynamic";

export default async function StudentsAnalyticsPage() {
    const res = await getCrossCampusAnalytics("students");

    if (!res.success || !res.data) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <p className="text-sm font-semibold">{res.error || "Unable to load student analytics."}</p>
                </div>
            </div>
        );
    }

    const campuses: any[] = res.data;
    const totalStudents = campuses.reduce((acc, c) => acc + c.total, 0);
    const totalMale = campuses.reduce((acc, c) => acc + c.maleCount, 0);
    const totalFemale = campuses.reduce((acc, c) => acc + c.femaleCount, 0);

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                    Institutional Analytics
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                    Comparative student enrollment, gender metrics, and class distributions across all campuses.
                </p>
            </div>

            <AnalyticsNav />

            {/* Aggregated Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="rounded-2xl border-border/60 shadow-sm p-5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Total Enrolled Students
                    </p>
                    <p className="text-2xl font-black text-foreground mt-1">
                        {totalStudents.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Across {campuses.length} operational campuses</p>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm p-5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Male Students
                    </p>
                    <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
                        {totalMale.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                        {totalStudents > 0 ? Math.round((totalMale / totalStudents) * 100) : 0}% of student body
                    </p>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm p-5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Female Students
                    </p>
                    <p className="text-2xl font-black text-pink-600 dark:text-pink-400 mt-1">
                        {totalFemale.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                        {totalStudents > 0 ? Math.round((totalFemale / totalStudents) * 100) : 0}% of student body
                    </p>
                </Card>
            </div>

            {/* Per Campus Breakdown */}
            <div className="space-y-6">
                <h2 className="text-lg font-bold text-foreground">Campus Enrollment Breakdown</h2>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {campuses.map((campus) => (
                        <Card key={campus.campusId} className="rounded-2xl border-border/60 shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Building2 className="w-4 h-4 text-primary" />
                                        <CardTitle className="text-base font-bold text-foreground">
                                            {campus.campusName}
                                        </CardTitle>
                                    </div>
                                    <Badge variant="outline" className="text-xs font-bold">
                                        {campus.total.toLocaleString()} Students
                                    </Badge>
                                </div>
                                <CardDescription className="text-xs text-muted-foreground">
                                    Gender balance: {campus.maleCount} Boys • {campus.femaleCount} Girls
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Enrollment by Class
                                    </p>
                                    <div className="flex flex-wrap gap-2 pt-1">
                                        {Object.keys(campus.classes).length === 0 ? (
                                            <p className="text-xs text-muted-foreground italic">No classes populated yet.</p>
                                        ) : (
                                            Object.entries(campus.classes).map(([className, count]: [string, any]) => (
                                                <div 
                                                    key={className}
                                                    className="px-3 py-1.5 rounded-xl bg-muted/60 border border-border/60 text-xs flex items-center justify-between gap-3 font-medium"
                                                >
                                                    <span className="text-foreground">{className}</span>
                                                    <span className="font-bold text-primary">{count}</span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </div>
    );
}

