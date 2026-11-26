import { redirect } from "next/navigation";
import { getCachedSession, getCachedPortalRole } from "@/lib/server-session";
import { checkExpiry } from "@/app/actions/expiry-check";
import { ExpiryAlertProvider } from "@/components/expiry-alert-provider";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getCachedSession();

    if (!session || !session.user) {
        redirect("/login");
    }

    const user = session.user as any;
    const [portalRole, expiryData] = await Promise.all([
        getCachedPortalRole(user.id, user.role),
        checkExpiry(),
    ]);

    // Access Control Guard: Only admins and superadmins belong in the /admin domain
    if (portalRole !== "admin" && portalRole !== "super") {
        console.log("[GUARD-ADMIN] Unauthorized access by " + portalRole);
        redirect("/login");
    }

    return (
        <>
            {children}
            <ExpiryAlertProvider expiryData={expiryData} />
        </>
    );
}
