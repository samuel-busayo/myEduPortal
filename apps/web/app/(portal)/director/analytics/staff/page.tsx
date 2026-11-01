import { getCrossCampusAnalytics } from "@/app/actions/director";
import { AnalyticsNav } from "../analytics-nav";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Shield, Mail, Building2, UserCheck } from "lucide-react";

export const metadata = {
    title: "Staff & Faculty Directory | Director Portal",
    description: "Appointed campus administrators and certified educators across campuses."
};

export const dynamic = "force-dynamic";

export default async function StaffAnalyticsPage() {
    const res = await getCrossCampusAnalytics("staff");

    if (!res.success || !res.data) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <p className="text-sm font-semibold">{res.error || "Unable to load staff analytics."}</p>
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
                    Staff and faculty rosters across all operational campuses.
                </p>
            </div>

            <AnalyticsNav />

            <div className="space-y-8">
                {campuses.map((campus) => (
                    <Card key={campus.campusId} className="rounded-2xl border-border/60 shadow-sm overflow-hidden">
                        <CardHeader className="border-b border-border/40 bg-muted/20">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <Building2 className="w-5 h-5 text-primary" />
                                    <div>
                                        <CardTitle className="text-base font-bold text-foreground">
                                            {campus.campusName}
                                        </CardTitle>
                                        <CardDescription className="text-xs text-muted-foreground">
                                            {campus.admins.length} Administrators • {campus.teachers.length} Faculty Members
                                        </CardDescription>
                                    </div>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-6 space-y-6">
                            {/* Administrators */}
                            <div className="space-y-3">
                                <p className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                                    <Shield className="w-3.5 h-3.5 text-primary" />
                                    Campus Administration Team
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {campus.admins.map((admin: any, i: number) => (
                                        <div key={i} className="p-3.5 rounded-xl border border-border/60 bg-card space-y-1">
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-bold text-foreground">{admin.name}</p>
                                                <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">
                                                    {admin.roleTitle}
                                                </Badge>
                                            </div>
                                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                                                <Mail className="w-3 h-3" />
                                                {admin.email}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Faculty */}
                            <div className="space-y-3 pt-3 border-t border-border/40">
                                <p className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                                    <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                                    Faculty & Teachers ({campus.teachers.length})
                                </p>
                                {campus.teachers.length === 0 ? (
                                    <p className="text-xs text-muted-foreground italic">No teachers enrolled in this campus yet.</p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {campus.teachers.slice(0, 12).map((teacher: any, idx: number) => (
                                            <div key={idx} className="p-3 rounded-xl border border-border/40 bg-muted/30 text-xs space-y-0.5">
                                                <p className="font-semibold text-foreground">{teacher.name}</p>
                                                <p className="text-muted-foreground flex items-center gap-1">
                                                    <Mail className="w-3 h-3" />
                                                    {teacher.email}
                                                </p>
                                                {teacher.staffId && (
                                                    <span className="text-[10px] text-muted-foreground">ID: {teacher.staffId}</span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}

