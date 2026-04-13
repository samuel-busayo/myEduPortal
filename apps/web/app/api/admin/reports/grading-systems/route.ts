import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

export async function GET() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const gradingSystems = await db.gradingSystem.findMany({
        where: { schoolId: (session.user as any).schoolId },
        include: { rules: { orderBy: { minScore: 'desc' } } }
    });

    return NextResponse.json(gradingSystems);
}

export async function POST(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const { name, rules, isDefault, type } = await req.json();
    const schoolId = (session.user as any).schoolId;

    // If type is provided, we can auto-populate rules for presets
    let finalRules = rules;

    if (type === "WAEC") {
        finalRules = [
            { minScore: 75, maxScore: 100, grade: "A1", remark: "EXCELLENT" },
            { minScore: 70, maxScore: 74, grade: "B2", remark: "VERY GOOD" },
            { minScore: 65, maxScore: 69, grade: "B3", remark: "GOOD" },
            { minScore: 60, maxScore: 64, grade: "C4", remark: "CREDIT" },
            { minScore: 55, maxScore: 59, grade: "C5", remark: "CREDIT" },
            { minScore: 50, maxScore: 54, grade: "C6", remark: "CREDIT" },
            { minScore: 45, maxScore: 49, grade: "D7", remark: "PASS" },
            { minScore: 40, maxScore: 44, grade: "E8", remark: "PASS" },
            { minScore: 0, maxScore: 39, grade: "F9", remark: "FAIL" },
        ];
    } else if (type === "NIGERIAN_STANDARD") {
        finalRules = [
            { minScore: 70, maxScore: 100, grade: "A", remark: "EXCELLENT" },
            { minScore: 60, maxScore: 69, grade: "B", remark: "VERY GOOD" },
            { minScore: 50, maxScore: 59, grade: "C", remark: "GOOD" },
            { minScore: 45, maxScore: 49, grade: "D", remark: "PASS" },
            { minScore: 40, maxScore: 44, grade: "E", remark: "PASS" },
            { minScore: 0, maxScore: 39, grade: "F", remark: "FAIL" },
        ];
    }

    if (isDefault) {
        await db.gradingSystem.updateMany({
            where: { schoolId },
            data: { isDefault: false }
        });
    }

    const system = await db.gradingSystem.create({
        data: {
            name,
            schoolId,
            isDefault: !!isDefault,
            rules: {
                create: finalRules
            }
        },
        include: { rules: true }
    });

    return NextResponse.json(system);
}
