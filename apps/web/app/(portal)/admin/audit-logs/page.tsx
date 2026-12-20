import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { requireServerAdminScope } from "@/lib/admin-server-auth";
import { AuditLogViewer } from "@/components/audit/audit-log-viewer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
    title: "Audit Logs | Campus Admin",
    description:
        "Inspect immutable campus security, export, welfare access, and NDPA parental consent logs.",
};

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");

    const user = session.user as any;
    const role = String(user.role || "").toUpperCase();
    if (role !== "ADMIN" && role !== "DIRECTOR" && role !== "SUPERADMIN") {
        redirect("/login");
    }

    let deniedMessage: string | null = null;
    try {
        await requireServerAdminScope(["COMPLIANCE_EXPORT", "FULL_ADMIN"]);
    } catch (error: any) {
        deniedMessage =
            error?.message ||
            "Your administrator role does not include Compliance & Data Exports or Full Admin access.";
    }

    if (deniedMessage) {
        return (
            <div className="max-w-xl mx-auto py-12">
                <Card className="border-amber-200 bg-amber-50/30 rounded-3xl shadow-sm">
                    <CardHeader className="text-center flex flex-col items-center">
                        <div className="h-14 w-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
                            <Lock className="h-7 w-7" />
                        </div>
                        <CardTitle className="text-xl font-black text-slate-900">
                            Compliance Audit Access Required
                        </CardTitle>
                        <CardDescription className="text-slate-600 mt-1">
                            {deniedMessage}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="text-center text-xs text-slate-500 pb-6">
                        Ask your School Director or Full Administrator to grant the{" "}
                        <strong className="text-slate-700">Compliance &amp; Data Exports</strong>{" "}
                        capability to inspect immutable audit logs.
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto">
            <AuditLogViewer
                showCampusFilter={false}
                title="Campus Immutable Audit Log"
                subtitle="Append-only security and NDPA compliance ledger for this campus, protected against UPDATE/DELETE mutations in PostgreSQL."
            />
        </div>
    );
}

