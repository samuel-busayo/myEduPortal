import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getUserDashboardRedirect } from "@/app/actions/user-role";

export async function GET() {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json(
            { targetPath: "/login" },
            { status: 401, headers: { "Cache-Control": "no-store" } }
        );
    }

    const user = session.user as any;
    const targetPath = await getUserDashboardRedirect(user.id, user.role);

    return NextResponse.json(
        { targetPath },
        { headers: { "Cache-Control": "no-store" } }
    );
}

