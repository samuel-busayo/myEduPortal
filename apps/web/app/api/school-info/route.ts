import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const subdomain = searchParams.get("subdomain");

        if (!subdomain) {
            return NextResponse.json({ error: "Subdomain is required" }, { status: 400 });
        }

        const school = await prisma.school.findFirst({
            where: { subdomain: { equals: subdomain, mode: "insensitive" } },
            select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true }
        });

        if (!school) {
            return NextResponse.json({ error: "School not found" }, { status: 404 });
        }

        return NextResponse.json(school);
    } catch (error) {
        console.error("School Info Resolve Error:", error);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
