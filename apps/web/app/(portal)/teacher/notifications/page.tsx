import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getTeacherNotifications } from "@/app/actions/teacher-notifications";
import { TeacherNotificationsClient } from "./notifications-client";

export const dynamic = "force-dynamic";

export default async function TeacherNotificationsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "TEACHER") redirect("/login");

    const res = await getTeacherNotifications();

    if (!res.success) {
        return (
            <div className="p-8 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-800">
                {res.error || "Unable to load teacher notifications."}
            </div>
        );
    }

    return (
        <TeacherNotificationsClient
            schoolName={res.schoolName || "School Portal"}
            teacherName={res.teacherName || "Teacher"}
            roleBadge={res.roleBadge || "Teacher"}
            dashboardHref={res.dashboardHref || "/teacher"}
            themePrimary={res.themePrimary || "#1d4ed8"}
            initialNotifications={res.notifications}
        />
    );
}

