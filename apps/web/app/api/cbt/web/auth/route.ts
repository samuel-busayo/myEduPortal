import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
    cleanCbtSubdomainParam,
    issueWebCbtToken,
    loadWebCbtStudentContextByUserId,
    resolveWebCbtSchoolMetadata,
} from "@/lib/cbt-web-auth";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const cleanSubdomain = cleanCbtSubdomainParam(body?.subdomain);
        const cleanAdmission = String(body?.admissionNumber || "").trim();
        const cleanPin = String(body?.pin || body?.password || "").trim();
        const cleanCampusId = String(body?.campusId || "").trim();

        if (!cleanSubdomain || !cleanAdmission || !cleanPin) {
            return NextResponse.json(
                { error: "School ID, admission number, and PIN are required." },
                { status: 400 }
            );
        }

        const resolved = await resolveWebCbtSchoolMetadata(cleanSubdomain);
        if (!resolved.ok) {
            return NextResponse.json(
                { error: resolved.error },
                { status: resolved.status }
            );
        }

        let targetSchoolId: string | null = null;
        if (resolved.group) {
            const campuses = resolved.group.campuses || [];
            const chosenCampusId =
                cleanCampusId || (campuses.length === 1 ? campuses[0]?.id : "");

            if (!chosenCampusId) {
                return NextResponse.json(
                    { error: "Please select your campus.", code: "CAMPUS_REQUIRED" },
                    { status: 400 }
                );
            }

            const matchedCampus = campuses.find((c) => c.id === chosenCampusId);
            if (!matchedCampus) {
                return NextResponse.json(
                    {
                        error: "Selected campus is unavailable. Please re-select your campus.",
                        code: "CAMPUS_INVALID",
                    },
                    { status: 400 }
                );
            }
            targetSchoolId = matchedCampus.id;
        } else if (resolved.directSchool) {
            targetSchoolId = resolved.directSchool.id;
        }

        if (!targetSchoolId) {
            return NextResponse.json(
                { error: "School campus could not be resolved." },
                { status: 404 }
            );
        }

        const studentProfile = await prisma.studentProfile.findFirst({
            where: {
                admissionNumber: { equals: cleanAdmission, mode: "insensitive" },
                schoolId: targetSchoolId,
            },
            select: {
                status: true,
                userId: true,
                user: { select: { id: true, role: true, hashedPassword: true } },
            },
        });

        if (!studentProfile?.user || studentProfile.user.role !== "STUDENT") {
            return NextResponse.json(
                { error: "Invalid admission number or exam PIN." },
                { status: 401 }
            );
        }

        if (studentProfile.status === "INACTIVE") {
            return NextResponse.json(
                { error: "Your student account is currently inactive." },
                { status: 403 }
            );
        }

        const validPassword = await bcrypt.compare(
            cleanPin,
            studentProfile.user.hashedPassword
        );
        if (!validPassword) {
            return NextResponse.json(
                { error: "Invalid admission number or exam PIN." },
                { status: 401 }
            );
        }

        const context = await loadWebCbtStudentContextByUserId(studentProfile.user.id);
        if (!context) {
            return NextResponse.json(
                { error: "Student profile unavailable." },
                { status: 403 }
            );
        }

        const token = issueWebCbtToken({
            userId: studentProfile.user.id,
            schoolId: context.student.schoolId,
        });

        return NextResponse.json(
            {
                token,
                student: context.student,
                schoolConfig: context.schoolConfig,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("[cbt/web/auth POST] Error:", error);
        return NextResponse.json(
            { error: "Authentication failed. Please try again." },
            { status: 500 }
        );
    }
}
