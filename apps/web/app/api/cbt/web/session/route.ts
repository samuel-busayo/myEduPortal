import { NextResponse } from "next/server";
import { authenticateWebCbtStudent, issueWebCbtToken } from "@/lib/cbt-web-auth";

/**
 * GET /api/cbt/web/session
 * Non-intrusively checks whether the browser already holds an active STUDENT session
 * (via Portal NextAuth cookie or Bearer token) and mints a scoped Web CBT JWT.
 */
export async function GET(req: Request) {
    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ authenticated: false }, { status: 200 });
        }

        const token = issueWebCbtToken({
            userId: auth.userId,
            schoolId: auth.student.schoolId,
        });

        return NextResponse.json(
            {
                authenticated: true,
                token,
                student: auth.student,
                schoolConfig: auth.schoolConfig,
            },
            { status: 200 }
        );
    } catch {
        return NextResponse.json({ authenticated: false }, { status: 200 });
    }
}

