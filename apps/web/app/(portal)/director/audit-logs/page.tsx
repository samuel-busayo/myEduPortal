import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AuditLogViewer } from "@/components/audit/audit-log-viewer";

export const metadata = {
    title: "Immutable Audit Logs | Director Portal",
    description:
        "Inspect append-only institutional security, export, welfare, and consent audit logs across all campuses.",
};

export const dynamic = "force-dynamic";

export default async function DirectorAuditLogsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");

    const user = session.user as any;
    const role = String(user.role || "").toUpperCase();
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") {
        redirect("/login");
    }

    return (
        <div className="max-w-7xl mx-auto">
            <AuditLogViewer
                showCampusFilter
                title="Institutional Immutable Audit Ledger"
                subtitle="Append-only security and NDPA compliance ledger across all campuses, protected against modification or deletion at the PostgreSQL trigger layer."
            />
        </div>
    );
}

