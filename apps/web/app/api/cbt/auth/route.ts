import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.NEXTAUTH_SECRET || "cbt-fallback-secret";

export async function POST(req: NextRequest) {
    try {
        const { email, password, schoolId } = await req.json();

        if (!email || !password || !schoolId) {
            return NextResponse.json({ error: "Email, password, and schoolId are required." }, { status: 400 });
        }

        // Verify school exists and is active
        const school = await (prisma as any).school.findFirst({
            where: { id: schoolId, status: "ACTIVE" },
        });
        if (!school) {
            return NextResponse.json({ error: "School not found or is suspended." }, { status: 403 });
        }

        // Verify user
        const user = await (prisma as any).user.findFirst({
            where: { email, schoolId, role: "STUDENT" },
            include: {
                studentProfile: { select: { id: true, firstName: true, lastName: true, classId: true, classArmId: true } },
            },
        });

        if (!user || !user.studentProfile) {
            return NextResponse.json({ error: "Student not found." }, { status: 401 });
        }

        const valid = await bcrypt.compare(password, user.hashedPassword);
        if (!valid) {
            return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
        }

        // Issue short-lived JWT for CBT app
        const token = jwt.sign(
            {
                userId: user.id,
                studentId: user.studentProfile.id,
                schoolId,
                classId: user.studentProfile.classId,
                classArmId: user.studentProfile.classArmId,
                name: `${user.studentProfile.firstName} ${user.studentProfile.lastName}`,
            },
            JWT_SECRET,
            { expiresIn: "4h" }
        );

        return NextResponse.json({
            token,
            student: {
                id: user.studentProfile.id,
                name: `${user.studentProfile.firstName} ${user.studentProfile.lastName}`,
                classId: user.studentProfile.classId,
                classArmId: user.studentProfile.classArmId,
                schoolId,
            },
        });
    } catch (error) {
        console.error("CBT Auth Error:", error);
        return NextResponse.json({ error: "Authentication failed." }, { status: 500 });
    }
}
