import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDirectorExamsHub } from "@/app/actions/director-oversight";
import { ExamsHubClient } from "./exams-hub-client";

export const dynamic = "force-dynamic";

export default async function DirectorExamsHubPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const role = (session.user as any).role;
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") redirect("/login");

    const res = await getDirectorExamsHub();

    if (!res.success) {
        return (
            <div className="p-10 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 font-bold">
                Failed to load Institutional CBT &amp; Exams Hub: {res.error}
            </div>
        );
    }

    return (
        <ExamsHubClient
            institutionName={res.institutionName || "Institution"}
            campuses={res.campuses || []}
            periodOptions={res.periodOptions || []}
            defaultPeriodKey={res.defaultPeriodKey || "ALL"}
            campusSummaries={res.campusSummaries || []}
            exams={res.exams || []}
            kpis={
                res.kpis || {
                    totalExams: 0,
                    activeOrPublished: 0,
                    totalQuestions: 0,
                    totalSubmissions: 0,
                    overallMeanPct: 0,
                    overallPassRate: 0,
                }
            }
        />
    );
}

