import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDirectorReportCardsContext } from "@/app/actions/director-oversight";
import { DirectorReportCardsClient } from "./director-report-cards-client";

export const dynamic = "force-dynamic";

export default async function DirectorReportCardsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const role = (session.user as any).role;
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") redirect("/login");

    const res = await getDirectorReportCardsContext();

    if (!res.success) {
        return (
            <div className="p-10 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 font-bold">
                Failed to load Institutional Report Cards: {res.error}
            </div>
        );
    }

    return (
        <DirectorReportCardsClient
            institutionName={res.institutionName || "Institution"}
            campusOverviews={res.campusOverviews || []}
            campuses={res.campuses || []}
        />
    );
}
