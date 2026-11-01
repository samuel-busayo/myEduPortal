import { getCrossCampusAnalytics } from "@/app/actions/director";
import { AnalyticsNav } from "../analytics-nav";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Calendar, Clock, Building2 } from "lucide-react";

export const metadata = {
    title: "Academic Sessions & Progress | Director Portal",
    description: "Session calendars, active terms, and curriculum coverage across campuses."
};

export const dynamic = "force-dynamic";

export default async function AcademicsAnalyticsPage() {
    const res = await getCrossCampusAnalytics("academics");

    if (!res.success || !res.data) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <p className="text-sm font-semibold">{res.error || "Unable to load academic progress."}</p>
                </div>
            </div>
        );
    }

    const campuses: any[] = res.data;

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                    Institutional Analytics
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                    Academic calendar alignment, active terms, and class offerings across campuses.
                </p>
            </div>

            <AnalyticsNav />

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
                                Current academic cycle
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="p-3 rounded-xl bg-muted/50 border border-border/40 space-y-1">
                                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Active Academic Session
                                </span>
                                <p className="text-base font-extrabold text-foreground flex items-center gap-1.5">
                                    <Calendar className="w-4 h-4 text-primary" />
                                    {campus.currentSessionName}
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-muted/50 border border-border/40 space-y-1">
                                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Active Term
                                </span>
                                <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
                                    <Clock className="w-4 h-4 text-amber-500" />
                                    {campus.currentTermName}
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-2">
                                <div className="text-center p-3 rounded-xl border border-border/60">
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase">Classes</p>
                                    <p className="text-xl font-black text-foreground mt-0.5">{campus.totalClasses}</p>
                                </div>
                                <div className="text-center p-3 rounded-xl border border-border/60">
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase">Subjects</p>
                                    <p className="text-xl font-black text-foreground mt-0.5">{campus.totalSubjects}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}

