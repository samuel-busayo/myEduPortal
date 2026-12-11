import { NextResponse } from "next/server";
import { authenticateWebCbtStudent } from "@/lib/cbt-web-auth";

export async function POST(req: Request) {
    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        const body = await req.json().catch(() => ({}));
        console.info("[cbt/web/logs]", {
            studentId: auth.student.id,
            admissionNumber: auth.student.admissionNumber,
            schoolId: auth.student.schoolId,
            action: String(body?.action || "EVENT"),
            details: body?.details || {},
        });

        return NextResponse.json({ ok: true }, { status: 200 });
    } catch {
        return NextResponse.json({ ok: true }, { status: 200 });
    }
}

