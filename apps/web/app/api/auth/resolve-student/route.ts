import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { resolveTenant, getTenantInfo } from "@/lib/tenant";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const admissionNumber = searchParams.get("admissionNumber");
        const subdomain = searchParams.get("subdomain");

        if (!admissionNumber || !subdomain) {
            return NextResponse.json({ error: "Missing required query parameters." }, { status: 400 });
        }

        const tenant = await resolveTenant(subdomain);
        const info = getTenantInfo(tenant);
        if (!info) {
            return NextResponse.json({ error: "School portal not found." }, { status: 404 });
        }

        const schoolIds = info.campuses.map(c => c.id);

        const student = await prisma.studentProfile.findFirst({
            where: {
                admissionNumber: { equals: admissionNumber.trim(), mode: "insensitive" },
                schoolId: { in: schoolIds }
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                parentId: true,
                schoolId: true,
            }
        });

        if (!student) {
            return NextResponse.json({ error: "Student not found in this school." }, { status: 404 });
        }

        return NextResponse.json(student);
    } catch (error) {
        console.error("Resolve Student API Error:", error);
        return NextResponse.json({ error: "Internal server error." }, { status: 500 });
    }
}
