import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const admissionNumber = searchParams.get("admissionNumber");
        const subdomain = searchParams.get("subdomain");

        if (!admissionNumber || !subdomain) {
            return NextResponse.json({ error: "Missing required query parameters." }, { status: 400 });
        }

        const student = await prisma.studentProfile.findFirst({
            where: {
                admissionNumber: { equals: admissionNumber.trim(), mode: "insensitive" },
                user: {
                    school: {
                        subdomain: { equals: subdomain.trim(), mode: "insensitive" }
                    }
                }
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                parentId: true,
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
