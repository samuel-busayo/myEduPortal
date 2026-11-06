import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getAdminNotifications } from "@/app/actions/admin-notifications";
import { AdminNotificationsClient } from "./notifications-client";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const res = await getAdminNotifications();

    if (!res.success) {
        return (
            <div className="p-8 rounded-xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-700">
                {res.error || "Unable to load school notifications."}
            </div>
        );
    }

    return (
        <AdminNotificationsClient
            schoolName={res.schoolName || "School Portal"}
            themePrimary={res.themePrimary || "#1d4ed8"}
            initialNotifications={res.notifications}
        />
    );
}

