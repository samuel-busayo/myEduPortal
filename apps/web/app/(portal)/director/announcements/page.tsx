import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDirectorAnnouncementsData } from "@/app/actions/director-announcements";
import { DirectorAnnouncementsClient } from "./director-announcements-client";

export const dynamic = "force-dynamic";

export default async function DirectorAnnouncementsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const role = (session.user as any).role;
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") redirect("/login");

    const res = await getDirectorAnnouncementsData();

    if (!res.success) {
        return (
            <div className="p-10 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 font-bold">
                Failed to load Director Announcements: {res.error}
            </div>
        );
    }

    return (
        <DirectorAnnouncementsClient
            institutionName={res.institutionName || "Institution"}
            campuses={res.campuses || []}
            admins={res.admins || []}
            initialAnnouncements={res.announcements || []}
        />
    );
}

