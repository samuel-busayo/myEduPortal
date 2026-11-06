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
    if (!user.schoolId) {
        return (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-sm font-semibold text-rose-700">
                Administrator account is not bound to an active school record.
            </div>
        );
    }

    const schoolId = user.schoolId;

    const [classes, sessions, reportSettings] = await Promise.all([
        (prisma as any).class.findMany({
            where: { schoolId, status: "ACTIVE" },
            include: {
                arms: { orderBy: { name: "asc" } },
                _count: { select: { students: true } },
            },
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

    const activeSession =
        sessions.find((s: any) => s.isActive) ?? sessions[0] ?? null;
    const activeTerm =
        activeSession?.terms?.find((t: any) => t.isActive) ??
        activeSession?.terms?.[0] ??
        null;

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
