import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

// Helper: enforce ownership
async function getOwnedSystem(id: string, schoolId: string) {
    return db.gradingSystem.findFirst({ where: { id, schoolId } });
}

/** PUT /api/admin/reports/grading-systems/[id]  — full update (name + rules) */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user) return new NextResponse("Unauthorized", { status: 401 });
    const schoolId = (session.user as any).schoolId;
    const { id } = await params;

    const system = await getOwnedSystem(id, schoolId);
    if (!system) return new NextResponse("Not Found", { status: 404 });

    const { name, rules } = await req.json();

    // Atomic: delete old rules then recreate
    await db.gradeRule.deleteMany({ where: { gradingSystemId: id } });

    const updated = await db.gradingSystem.update({
        where: { id },
        data: {
            name,
            rules: {
                create: rules.map((r: any) => ({
                    minScore: Number(r.minScore),
                    maxScore: Number(r.maxScore),
                    grade: r.grade,
                    remark: r.remark,
                })),
            },
        },
        include: { rules: { orderBy: { minScore: "desc" } } },
    });

    return NextResponse.json(updated);
}

/** PATCH /api/admin/reports/grading-systems/[id]  — set as default */
export async function PATCH(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user) return new NextResponse("Unauthorized", { status: 401 });
    const schoolId = (session.user as any).schoolId;
    const { id } = await params;

    const system = await getOwnedSystem(id, schoolId);
    if (!system) return new NextResponse("Not Found", { status: 404 });

    // Unset all then set this one
    await db.gradingSystem.updateMany({ where: { schoolId }, data: { isDefault: false } });
    const updated = await db.gradingSystem.update({
        where: { id },
        data: { isDefault: true },
        include: { rules: { orderBy: { minScore: "desc" } } },
    });

    return NextResponse.json(updated);
}

/** DELETE /api/admin/reports/grading-systems/[id] */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user) return new NextResponse("Unauthorized", { status: 401 });
    const schoolId = (session.user as any).schoolId;
    const { id } = await params;

    const system = await getOwnedSystem(id, schoolId);
    if (!system) return new NextResponse("Not Found", { status: 404 });

    await db.gradingSystem.delete({ where: { id } });
    return NextResponse.json({ success: true });
}
