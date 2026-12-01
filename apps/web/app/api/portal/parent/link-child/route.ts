import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["PARENT"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const schoolId = auth.context.user.schoolId;
        const { searchParams } = new URL(req.url);
        const admissionNumber = String(searchParams.get("admissionNumber") || "").trim();

        if (!schoolId || !admissionNumber) {
            return portalJson({ error: "Admission number is required." }, { status: 400 });
        }

        const student = await prisma.studentProfile.findFirst({
            where: {
                schoolId,
                admissionNumber: { equals: admissionNumber, mode: "insensitive" },
                status: "ACTIVE",
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                passportPhoto: true,
                parentId: true,
                class: { select: { name: true } },
                classArm: { select: { name: true } },
            },
        });

        if (!student) {
            return portalJson(
                { error: `No active student found with Admission Number "${admissionNumber}".` },
                { status: 404 }
            );
        }

        return portalJson({
            student: {
                id: student.id,
                firstName: student.firstName,
                lastName: student.lastName,
                middleName: student.middleName,
                admissionNumber: student.admissionNumber,
                className: student.class?.name || "",
                armName: student.classArm?.name || "",
                alreadyLinked: Boolean(student.parentId),
            },
        });
    } catch (error) {
        console.error("[portal/parent/link-child GET] Error:", error);
        return portalJson({ error: "Failed to lookup student." }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["PARENT"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const parentId = auth.context.user.parentProfileId;
        const schoolId = auth.context.user.schoolId;
        if (!parentId || !schoolId) {
            return portalJson({ error: "Parent profile not bound to school." }, { status: 403 });
        }

        const body = await req.json();
        const admissionNumber = String(body?.admissionNumber || "").trim();
        if (!admissionNumber) {
            return portalJson({ error: "Student Admission Number is required." }, { status: 400 });
        }

        const student = await prisma.studentProfile.findFirst({
            where: {
                schoolId,
                admissionNumber: { equals: admissionNumber, mode: "insensitive" },
            },
            include: {
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
            },
        });

        if (!student) {
            return portalJson(
                { error: `Student with Admission Number "${admissionNumber}" not found.` },
                { status: 404 }
            );
        }

        if (student.parentId === parentId) {
            return portalJson(
                { error: "This child is already linked to your account." },
                { status: 409 }
            );
        }

        if (student.parentId) {
            return portalJson(
                {
                    error: "This student is already linked to another parent account. Contact the school administrator if this is incorrect.",
                },
                { status: 409 }
            );
        }

        await prisma.studentProfile.update({
            where: { id: student.id },
            data: { parentId },
        });

        return portalJson({
            success: true,
            child: {
                id: student.id,
                firstName: student.firstName,
                lastName: student.lastName,
                middleName: student.middleName,
                admissionNumber: student.admissionNumber,
                classId: student.classId,
                classArmId: student.classArmId,
                class: student.class,
                classArm: student.classArm,
            },
        });
    } catch (error) {
        console.error("[portal/parent/link-child POST] Error:", error);
        return portalJson({ error: "Failed to link child to your account." }, { status: 500 });
    }
}

