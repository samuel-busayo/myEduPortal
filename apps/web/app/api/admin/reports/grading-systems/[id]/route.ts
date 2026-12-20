import { NextRequest } from "next/server";
import { prisma as db } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

async function getOwnedSystem(id: string, schoolId: string) {
    return db.gradingSystem.findFirst({ where: { id, schoolId } });
}

/** PUT /api/admin/reports/grading-systems/[id]  — full update (name + rules) */
export async function PUT(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await authenticatePortalApiRequest(req, ["ADMIN", "DIRECTOR", "SUPERADMIN"]);
    if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
    if (denied) return denied;

    const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
    if (!schoolId) return portalJson({ error: "Campus school context required" }, { status: 400 });

    const { id } = await params;
    const system = await getOwnedSystem(id, schoolId);
    if (!system) return portalJson({ error: "Not Found" }, { status: 404 });

    const { name, rules } = await req.json();

    await db.gradeRule.deleteMany({ where: { gradingSystemId: id } });

    const updated = await db.gradingSystem.update({
        where: { id },
        data: {
            name,
            rules: {
                create: (Array.isArray(rules) ? rules : []).map((r: any) => ({
                    schoolId,
                    minScore: Number(r.minScore),
                    maxScore: Number(r.maxScore),
                    grade: r.grade,
                    remark: r.remark,
                })),
            },
        },
        include: { rules: { orderBy: { minScore: "desc" } } },
    });

    return portalJson(updated);
}

/** PATCH /api/admin/reports/grading-systems/[id]  — set as default */
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await authenticatePortalApiRequest(req, ["ADMIN", "DIRECTOR", "SUPERADMIN"]);
    if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
    if (denied) return denied;

    const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
    if (!schoolId) return portalJson({ error: "Campus school context required" }, { status: 400 });

    const { id } = await params;
    const system = await getOwnedSystem(id, schoolId);
    if (!system) return portalJson({ error: "Not Found" }, { status: 404 });

    await db.gradingSystem.updateMany({ where: { schoolId }, data: { isDefault: false } });
    const updated = await db.gradingSystem.update({
        where: { id },
        data: { isDefault: true },
        include: { rules: { orderBy: { minScore: "desc" } } },
    });

    return portalJson(updated);
}

/** DELETE /api/admin/reports/grading-systems/[id] */
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await authenticatePortalApiRequest(req, ["ADMIN", "DIRECTOR", "SUPERADMIN"]);
    if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
    if (denied) return denied;

    const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
    if (!schoolId) return portalJson({ error: "Campus school context required" }, { status: 400 });

    const { id } = await params;
    const system = await getOwnedSystem(id, schoolId);
    if (!system) return portalJson({ error: "Not Found" }, { status: 404 });

    await db.reportSettings.updateMany({
        where: { schoolId, gradingSystemId: id },
        data: { gradingSystemId: null },
    });
    await db.mockExam.updateMany({
        where: { schoolId, gradingSystemId: id },
        data: { gradingSystemId: null },
    });
    await db.gradingSystem.delete({ where: { id } });

    return portalJson({ success: true });
}
