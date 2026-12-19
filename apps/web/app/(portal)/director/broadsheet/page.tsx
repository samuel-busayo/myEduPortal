import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDirectorBroadsheetData } from "@/app/actions/director-oversight";
import { DirectorBroadsheetClient } from "./director-broadsheet-client";

export const dynamic = "force-dynamic";

interface PageProps {
    searchParams: Promise<{
        campusId?: string;
        sessionId?: string;
        termId?: string;
        classId?: string;
        armId?: string;
        includePending?: string;
    }>;
}

export default async function DirectorBroadsheetPage({ searchParams }: PageProps) {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const role = (session.user as any).role;
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") redirect("/login");

    const sp = await searchParams;

    const res = await getDirectorBroadsheetData({
        campusId: sp.campusId,
        sessionId: sp.sessionId,
        termId: sp.termId,
        classId: sp.classId,
        armId: sp.armId,
        includePending: sp.includePending === "true",
        includeLogoData: true,
    });

    if (!res.success) {
        return (
            <div className="p-10 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 font-bold">
                Failed to load Institutional Master Broadsheet: {res.error}
            </div>
        );
    }

    return (
        <DirectorBroadsheetClient
            campuses={res.campuses || []}
            selected={res.selected || null}
            payloads={res.payloads || []}
            analytics={res.analytics || null}
        />
    );
}

