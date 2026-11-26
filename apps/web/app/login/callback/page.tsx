import { redirect } from "next/navigation";
import { getCachedSession, getCachedPortalRole } from "@/lib/server-session";

export const dynamic = "force-dynamic";

const ROLE_DASHBOARD_PATHS: Record<string, string> = {
    "super": "/control-room/dashboard",
    "director": "/director",
    "admin": "/admin",
    "class-teacher": "/class",
    "teacher": "/teacher",
    "student": "/student",
    "parent": "/parent/dashboard",
};

/**
 * Login Callback Bridge
 * 
 * Fallback server-side redirect entry point into the portal.
 */
export default async function LoginCallbackPage() {
    const session = await getCachedSession();

    if (!session || !session.user) {
        redirect("/login");
    }

    const user = session.user as any;
    const role = await getCachedPortalRole(user.id, user.role);
    const targetPath = ROLE_DASHBOARD_PATHS[role] || "/login";

    redirect(targetPath);
}
