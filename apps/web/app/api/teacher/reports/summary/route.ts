import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

export async function GET() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "TEACHER") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const teacherId = (session.user as any).id;
    const schoolId = (session.user as any).schoolId;

    // Get active session and term
    const activeSession = await db.academicSession.findFirst({
        where: { schoolId, isActive: true }
    });
    const activeTerm = await db.academicTerm.findFirst({
        where: { schoolId, sessionId: activeSession?.id, isActive: true }
    });

    if (!activeSession || !activeTerm) {
        return NextResponse.json({ error: "No active session or term found" }, { status: 400 });
    }

    // Find the teacher's assigned class/arm
    const teacherProfile = await db.teacherProfile.findUnique({
        where: { userId: teacherId },
        include: {
            classTeacherRoles: {
                include: {
                    classArm: {
                        include: {
                            class: true
                        }
                    }
                }
            }
        }
    });

    if (!teacherProfile || teacherProfile.classTeacherRoles.length === 0) {
        return NextResponse.json({ 
            isClassTeacher: false,
            message: "You are not assigned as a Class Teacher to any class." 
        });
    }

    // For now, take the first assigned class arm
    const assignment = teacherProfile.classTeacherRoles[0];
    if (!assignment || !assignment.classArm) {
        return NextResponse.json({ 
            isClassTeacher: false,
            message: "Class assignment is incomplete. Contact Admin." 
        });
    }

    const classId = assignment.classId;
    const classArmId = assignment.classArmId;

    // Fetch all subjects for this class
    const classSubjects = await db.subject.findMany({
        where: { classId }
    });

    // Fetch submissions for these subjects in this class arm
    const submissions = await db.scoreSubmission.findMany({
        where: {
            classId,
            classArmId,
            termId: activeTerm.id,
            sessionId: activeSession.id
        },
        include: {
            teacher: {
                include: {
                    user: true
                }
            },
            subject: true
        }
    });

    // Fetch the termly report submission status
    const termlyStatus = await db.termlyReportSubmission.findUnique({
        where: {
            classId_classArmId_termId_sessionId_schoolId: {
                classId,
                classArmId: classArmId || "",
                termId: activeTerm.id,
                sessionId: activeSession.id,
                schoolId
            }
        }
    });

    // Build the status matrix
    const matrix = classSubjects.map(subject => {
        const submission = submissions.find(s => s.subjectId === subject.id);
        return {
            subjectId: subject.id,
            subjectName: subject.name,
            status: submission ? submission.status : "PENDING",
            teacherName: submission?.teacher?.user?.name || "Unassigned",
            lastUpdated: submission?.updatedAt
        };
    });

    const classArm = assignment.classArm as any;
    const className = `${classArm?.class?.name || "Class"} ${classArm?.name || ""}`;

    return NextResponse.json({
        isClassTeacher: true,
        className,
        classId,
        classArmId,
        activeTermName: activeTerm.name,
        activeSessionName: activeSession.name,
        matrix,
        termlyStatus: termlyStatus?.status || "DRAFT",
        stats: {
            total: matrix.length,
            submitted: matrix.filter(m => m.status === "SUBMITTED" || m.status === "APPROVED").length,
            approved: matrix.filter(m => m.status === "APPROVED").length
        }
    });
}

export async function POST(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "TEACHER") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const { classId, classArmId, status } = await req.json();
    const schoolId = (session.user as any).schoolId;

    // Get active session and term
    const activeSession = await db.academicSession.findFirst({
        where: { schoolId, isActive: true }
    });
    const activeTerm = await db.academicTerm.findFirst({
        where: { schoolId, sessionId: activeSession?.id, isActive: true }
    });

    if (!activeSession || !activeTerm) {
        return NextResponse.json({ error: "No active session or term found" }, { status: 400 });
    }

    const submission = await db.termlyReportSubmission.upsert({
        where: {
            classId_classArmId_termId_sessionId_schoolId: {
                classId,
                classArmId: classArmId || "",
                termId: activeTerm.id,
                sessionId: activeSession.id,
                schoolId
            }
        },
        create: {
            classId,
            classArmId: classArmId || "",
            termId: activeTerm.id,
            sessionId: activeSession.id,
            schoolId,
            status: status || "SUBMITTED"
        },
        update: {
            status: status || "SUBMITTED"
        }
    });

    return NextResponse.json(submission);
}
