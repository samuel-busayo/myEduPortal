import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReportSheetsDashboard } from "./report-sheets-dashboard";

export const dynamic = "force-dynamic";

export default async function AdminReportSheetsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (!["ADMIN", "SUPERADMIN"].includes(user.role)) redirect("/login");
    if (!user.schoolId) return <div className="p-10 text-rose-500 font-bold">Admin not bound to a school.</div>;

    const schoolId = user.schoolId;

    const [classes, sessions, reportSettings] = await Promise.all([
        (prisma as any).class.findMany({
            where: { schoolId },
            include: { arms: { orderBy: { name: "asc" } } },
            orderBy: { name: "asc" },
        }),
        (prisma as any).academicSession.findMany({
            where: { schoolId },
            include: {
                terms: { orderBy: { startDate: "asc" } },
            },
            orderBy: { startDate: "desc" },
        }),
        (prisma as any).reportSettings.findUnique({ where: { schoolId } }),
    ]);

    const activeSession = sessions.find((s: any) => s.isActive) ?? sessions[0] ?? null;
    const activeTerm = activeSession?.terms?.find((t: any) => t.isActive) ?? activeSession?.terms?.[0] ?? null;

    return (
        <ReportSheetsDashboard
            classes={classes}
            sessions={sessions}
            activeSessionId={activeSession?.id ?? null}
            activeTermId={activeTerm?.id ?? null}
            promotionThreshold={reportSettings?.promotionThreshold ?? 40}
        />
    );
}
