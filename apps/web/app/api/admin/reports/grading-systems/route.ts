import { prisma as db } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const auth = await authenticatePortalApiRequest(
        req,
        ["ADMIN", "DIRECTOR", "TEACHER", "SUPERADMIN"],
        searchParams.get("campusId") || searchParams.get("schoolId") || undefined
    );
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
    if (denied) return denied;

    const schoolId = auth.context.activeSchoolId;
    if (!schoolId) {
        return portalJson({ error: "Campus schoolId required" }, { status: 400 });
    }

    const gradingSystems = await db.gradingSystem.findMany({
        where: { schoolId },
        include: { rules: { orderBy: { minScore: 'desc' } } }
    });

    return portalJson(gradingSystems);
}

export async function POST(req: Request) {
    const body = await req.json();
    const { name, rules, isDefault, type, campusId } = body || {};

    const auth = await authenticatePortalApiRequest(
        req,
        ["ADMIN", "DIRECTOR", "SUPERADMIN"],
        campusId
    );
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
    if (denied) return denied;

    const schoolId = auth.context.activeSchoolId;
    if (!schoolId) {
        return portalJson({ error: "Campus schoolId required" }, { status: 400 });
    }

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
                create: (Array.isArray(finalRules) ? finalRules : []).map((r: any) => ({
                    schoolId,
                    minScore: Number(r.minScore),
                    maxScore: Number(r.maxScore),
                    grade: r.grade,
                    remark: r.remark,
                })),
            }
        },
        include: { rules: true }
    });

    return portalJson(system);
}
