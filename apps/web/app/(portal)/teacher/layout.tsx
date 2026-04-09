import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getPortalRole } from "@/app/actions/user-role";

export default async function TeacherLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
        redirect("/login");
    }

    const user = session.user as any;
    const portalRole = await getPortalRole(user.id, user.role);

    // Access Control Guard: Only teachers belong in the /teacher domain
    if (portalRole !== "teacher" && portalRole !== "class-teacher") {
        console.log(`[GUARD-TEACHER] Unauthorized access attempt by ${portalRole}. Revoking access.`);
        redirect("/login");
    }

    return <>{children}</>;
}
