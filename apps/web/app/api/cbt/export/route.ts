import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET /api/cbt/export?examId=xxx
// Returns a CSV of all synced submissions for an exam
export async function GET(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN" && user.role !== "TEACHER") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const examId = searchParams.get("examId");
    if (!examId) return NextResponse.json({ error: "examId required" }, { status: 400 });

    const exam = await (prisma as any).exam.findFirst({
        where: { id: examId, schoolId: user.schoolId },
        include: {
            subject: { select: { name: true } },
            class: { select: { name: true } },
            classArm: { select: { name: true } },
        },
    });
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    // Teacher scope check
    if (user.role === "TEACHER") {
        const teacherProfile = await (prisma as any).teacherProfile.findUnique({ where: { userId: user.id } });
        const assigned = teacherProfile && await (prisma as any).teacherSubject.findFirst({
            where: { teacherId: teacherProfile.id, subjectId: exam.subjectId, classId: exam.classId },
        });
        if (!assigned) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const submissions = await (prisma as any).examSubmission.findMany({
        where: { examId, syncStatus: "SYNCED" },
        include: {
            student: {
                select: {
                    admissionNumber: true,
                    firstName: true,
                    lastName: true,
                    classArm: { select: { name: true } },
                },
            },
        },
        orderBy: { score: "desc" },
    });

    // Build CSV
    const headers = [
        "Rank", "Last Name", "First Name", "Admission No.",
        "Class Arm", "Score", "Total", "Percentage", "Grade", "Status", "Submitted At"
    ];

    const passMark = exam.passMark ?? 50;
    const rows = submissions.map((s: any, i: number) => [
        i + 1,
        s.student.lastName,
        s.student.firstName,
        s.student.admissionNumber ?? "",
        s.student.classArm?.name ?? "",
        s.score?.toFixed(2) ?? "0.00",
        exam.totalScore,
        `${s.percentage?.toFixed(2) ?? "0.00"}%`,
        s.grade ?? "",
        s.percentage >= passMark ? "Pass" : "Fail",
        new Date(s.submittedAt).toLocaleString("en-GB"),
    ]);

    const csvLines = [
        // Title row
        [`"${exam.title} — ${exam.subject.name} Results"`],
        [`"Class: ${exam.class.name}${exam.classArm ? " / " + exam.classArm.name : ""} | Total Score: ${exam.totalScore} | Pass Mark: ${passMark}%"`],
        [],
        headers.map(h => `"${h}"`),
        ...rows.map((row: (string | number)[]) => row.map(v => `"${v}"`)),
    ];

    const csv = csvLines.map(line => line.join(",")).join("\n");
    const filename = `${exam.title.replace(/[^a-zA-Z0-9]/g, "_")}_results.csv`;

    return new NextResponse(csv, {
        status: 200,
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${filename}"`,
        },
    });
}
