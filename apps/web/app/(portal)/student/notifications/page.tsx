import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getStudentNotifications } from "@/app/actions/student-notifications";
import { StudentNotificationsClient } from "./notifications-client";

export const dynamic = "force-dynamic";

export default async function StudentNotificationsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "STUDENT") redirect("/login");

    const res = await getStudentNotifications();

    if (!res.success) {
        return (
            <div className="p-8 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-700">
                {res.error || "Unable to load student notifications."}
            </div>
        );
    }

    return (
        <StudentNotificationsClient
            schoolName={res.schoolName || "School Portal"}
            studentName={res.studentName || "Student"}
            className={res.className || ""}
            themePrimary={res.themePrimary || "#1d4ed8"}
            initialNotifications={res.notifications}
        />
    );
}

