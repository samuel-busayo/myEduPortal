import { redirect } from "next/navigation";
import { getCachedSession, getCachedPortalRole } from "@/lib/server-session";

export default async function TeacherLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getCachedSession();

    if (!session || !session.user) {
        redirect("/login");
    }

    const user = session.user as any;
    const portalRole = await getCachedPortalRole(user.id, user.role);

    // Access Control Guard: Only teachers belong in the /teacher domain
    if (portalRole !== "teacher" && portalRole !== "class-teacher") {
        console.log(`[GUARD-TEACHER] Unauthorized access attempt by ${portalRole}. Revoking access.`);
        redirect("/login");
    }

    return <>{children}</>;
}
