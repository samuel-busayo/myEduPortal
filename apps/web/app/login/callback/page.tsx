import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { buildControlRoomOrigin, isControlRoomHost } from "@/lib/control-room-host";
import { getCachedSession, getCachedPortalRole } from "@/lib/server-session";

export const dynamic = "force-dynamic";

const ROLE_DASHBOARD_PATHS: Record<string, string> = {
    "super": "/dashboard",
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
    if (role === "super") {
        const hdrs = await headers();
        const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
        if (!isControlRoomHost(host)) {
            redirect(`${buildControlRoomOrigin(host)}/dashboard`);
        }
        redirect("/dashboard");
    }

    const targetPath = ROLE_DASHBOARD_PATHS[role] || "/login";

    redirect(targetPath);
}
