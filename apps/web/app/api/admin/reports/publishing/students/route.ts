import { prisma as db } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId");
    const classArmId = searchParams.get("classArmId");
    const termId = searchParams.get("termId");
    const sessionId = searchParams.get("sessionId");

    const auth = await authenticatePortalApiRequest(
        req,
        ["ADMIN", "DIRECTOR", "SUPERADMIN"],
        searchParams.get("campusId") || searchParams.get("schoolId") || undefined
    );
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
    if (denied) return denied;

    const schoolId = auth.context.activeSchoolId;
    if (!schoolId) {
        return portalJson({ error: "Campus schoolId is required" }, { status: 400 });
    }

    if (!classId) return portalJson({ error: "Missing classId" }, { status: 400 });

    try {
        const students = await db.studentProfile.findMany({
            where: {
                classId,
                classArmId: classArmId === "null" || !classArmId ? null : classArmId,
                schoolId
            },
            include: {
                user: {
                    select: { name: true }
                },
                reportStatuses: {
                    where: {
                        termId: termId || undefined,
                        sessionId: sessionId || undefined
                    },
                    select: { isPublished: true }
                }
            },
            orderBy: {
                user: { name: 'asc' }
            }
        });

        // Flatten for easy use in UI
        const flattened = students.map((s: any) => ({
            ...s,
            isPublished: s.reportStatuses?.[0]?.isPublished ?? false
        }));

        return portalJson(flattened);
    } catch (error) {
        console.error("[BATCH_STUDENTS_GET]", error);
        return portalJson({ error: "Internal Error" }, { status: 500 });
    }
}
