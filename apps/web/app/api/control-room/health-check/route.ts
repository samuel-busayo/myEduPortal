import { NextResponse } from "next/server";
import { runControlRoomDiagnostics } from "@/lib/control-room-diagnostics";
import { getCachedSession } from "@/lib/server-session";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const session = await getCachedSession();
        if (!session?.user || (session.user as any).role !== "SUPERADMIN") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const report = await runControlRoomDiagnostics();
        return NextResponse.json(report);
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Diagnostics failed" },
            { status: 500 }
        );
    }
}

