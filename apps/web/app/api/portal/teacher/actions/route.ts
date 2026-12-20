import { prisma } from "@/lib/db";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { storeFileAsset } from "@/lib/file-asset-storage";
import { compileClassBroadsheet } from "@/lib/portal-broadsheet";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";
import { resolveProtectedMediaUrl } from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await requireCampusPortalAuth(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) return auth.response;

        const view = String(searchParams.get("view") || "").toLowerCase();
        if (view === "broadsheet") {
            const classId = searchParams.get("classId") || "";
            if (!classId) {
                return portalJson({ error: "classId is required" }, { status: 400 });
            }
            if (auth.context.user.role === "TEACHER") {
                const [ct, sa] = await Promise.all([
                    prisma.classTeacher.findFirst({
                        where: { teacher: { userId: auth.context.user.id }, classId },
                        select: { id: true },
                    }),
                    prisma.teacherSubject.findFirst({
                        where: { teacher: { userId: auth.context.user.id }, classId },
                        select: { id: true },
                    }),
                ]);
                if (!ct && !sa) {
                    return portalJson(
                        { error: "Not authorized to inspect broadsheet for this class" },
                        { status: 403 }
                    );
                }
            }
            const compiled = await compileClassBroadsheet({
                schoolId: auth.schoolId,
                classId,
                armId: searchParams.get("armId"),
                sessionId: searchParams.get("sessionId"),
                termId: searchParams.get("termId"),
            });
            if ("error" in compiled) {
                return portalJson({ error: compiled.error }, { status: 400 });
            }
            return portalJson(compiled);
        }

        return portalJson({ error: `Unsupported teacher view: ${view}` }, { status: 400 });
    } catch (error: any) {
        console.error("[portal/teacher/actions GET] Error:", error);
        return portalJson(
            { error: error?.message || "Teacher broadsheet query failed" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const auth = await requireCampusPortalAuth(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            body?.campusId
        );
        if (!auth.ok) return auth.response;

        const { user } = auth.context;
        const schoolId = auth.schoolId;
        const action = String(body?.action || "").toUpperCase();

        switch (action) {
            case "UPDATE_STUDENT_BIODATA": {
                const studentId = String(body?.studentId || "").trim();
                if (!studentId) {
                    return portalJson({ error: "studentId is required" }, { status: 400 });
                }

                if (user.role === "TEACHER") {
                    const { active: ct } = await resolveActiveClassTeacher(
                        user.id,
                        body?.activeClassId || auth.context.requestedActiveClassId
                    );
                    if (!ct) {
                        return portalJson({ error: "Active class teacher role required" }, { status: 403 });
                    }
                    const owned = await prisma.studentProfile.findFirst({
                        where: {
                            id: studentId,
                            schoolId,
                            classId: ct.classId,
                            ...(ct.classArmId ? { classArmId: ct.classArmId } : {}),
                        },
                        select: { id: true, userId: true },
                    });
                    if (!owned) {
                        return portalJson({ error: "Student is not in your active class" }, { status: 403 });
                    }
                }

                const student = await prisma.studentProfile.findFirst({
                    where: { id: studentId, schoolId },
                    select: { id: true, userId: true },
                });
                if (!student) {
                    return portalJson({ error: "Student not found" }, { status: 404 });
                }

                const firstName = String(body?.firstName || "").trim();
                const lastName = String(body?.lastName || "").trim();
                if (!firstName || !lastName) {
                    return portalJson({ error: "First name and last name are required" }, { status: 400 });
                }

                let nextPhotoUrl: string | undefined;
                if (typeof body?.passportPhoto === "string" && body.passportPhoto.startsWith("data:image/")) {
                    const parts = body.passportPhoto.split(",");
                    const b64 = parts[1] || "";
                    const mimeType = (parts[0] || "").split(":")[1]?.split(";")[0] || "image/png";
                    const buf = Buffer.from(b64, "base64");
                    if (buf.byteLength > 2 * 1024 * 1024) {
                        return portalJson({ error: "Passport photo exceeds 2 MB limit." }, { status: 400 });
                    }
                    const stored = await storeFileAsset({
                        buffer: buf,
                        fileName: `passport-${studentId}.${mimeType.split("/")[1] || "png"}`,
                        mimeType,
                        schoolFolder: schoolId,
                        subFolder: "passports",
                    });
                    nextPhotoUrl = stored.fileUrl;
                }

                await prisma.user.update({
                    where: { id: student.userId },
                    data: { name: `${firstName} ${lastName}`.trim() },
                });

                const updated = await prisma.studentProfile.update({
                    where: { id: student.id },
                    data: {
                        firstName,
                        lastName,
                        middleName: body?.middleName ? String(body.middleName).trim() : null,
                        gender: String(body?.gender || "Male"),
                        dateOfBirth: body?.dateOfBirth ? new Date(body.dateOfBirth) : null,
                        parentName: String(body?.parentName || "").trim(),
                        parentPhone: String(body?.parentPhone || "").trim(),
                        parentEmail: body?.parentEmail ? String(body.parentEmail).trim() : null,
                        parentAddress: body?.parentAddress ? String(body.parentAddress).trim() : null,
                        address: body?.address ? String(body.address).trim() : null,
                        ...(nextPhotoUrl ? { passportPhoto: nextPhotoUrl } : {}),
                    },
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        middleName: true,
                        gender: true,
                        dateOfBirth: true,
                        parentName: true,
                        parentPhone: true,
                        parentEmail: true,
                        parentAddress: true,
                        address: true,
                        passportPhoto: true,
                    },
                });

                const signedPhoto = await resolveProtectedMediaUrl(updated.passportPhoto, {
                    schoolId,
                });
                return portalJson({
                    success: true,
                    student: { ...updated, passportPhoto: signedPhoto },
                });
            }

            case "IMPORT_SCORES_CSV": {
                const { subjectId, termId, sessionId, isMock, mockId, rows } = body || {};
                if (!subjectId || !termId || !sessionId || !Array.isArray(rows)) {
                    return portalJson({ error: "Missing score import parameters" }, { status: 400 });
                }

                const subject = await prisma.subject.findFirst({
                    where: { id: subjectId, class: { schoolId } },
                    select: { id: true, classId: true, classArmId: true },
                });
                if (!subject) {
                    return portalJson({ error: "Subject not found" }, { status: 404 });
                }

                if (user.role === "TEACHER") {
                    const assigned = await prisma.teacherSubject.findFirst({
                        where: { teacher: { userId: user.id }, subjectId },
                        select: { id: true },
                    });
                    const ct = !assigned
                        ? await prisma.classTeacher.findFirst({
                              where: { teacher: { userId: user.id }, classId: subject.classId },
                              select: { id: true },
                          })
                        : null;
                    if (!assigned && !ct) {
                        return portalJson(
                            { error: "Not authorized to upload scores for this subject." },
                            { status: 403 }
                        );
                    }
                }

                const students = await prisma.studentProfile.findMany({
                    where: { schoolId, classId: subject.classId, status: "ACTIVE" },
                    select: { id: true, admissionNumber: true },
                });
                const byAdm = new Map(
                    students.map((s) => [s.admissionNumber.trim().toLowerCase(), s.id])
                );

                let imported = 0;
                const unmatched: string[] = [];

                for (const row of rows) {
                    const adm = String(row?.admissionNumber || "").trim().toLowerCase();
                    const studentId = row?.studentId || byAdm.get(adm);
                    if (!studentId) {
                        if (adm) unmatched.push(String(row.admissionNumber));
                        continue;
                    }

                    if (isMock && mockId) {
                        const rawExam = Number(row?.examScore ?? row?.score ?? 0);
                        const exam = Number.isNaN(rawExam)
                            ? 0
                            : Math.max(0, Math.min(100, rawExam));
                        await prisma.mockScore.upsert({
                            where: {
                                studentId_subjectId_mockId: { studentId, subjectId, mockId },
                            },
                            update: { examScore: exam, totalScore: exam },
                            create: { studentId, subjectId, mockId, schoolId, examScore: exam, totalScore: exam },
                        });
                    } else {
                        const rawCa =
                            row?.caScore === null || row?.caScore === undefined || row?.caScore === ""
                                ? null
                                : Number(row.caScore);
                        const rawExam =
                            row?.examScore === null || row?.examScore === undefined || row?.examScore === ""
                                ? null
                                : Number(row.examScore);
                        const ca =
                            rawCa !== null && !Number.isNaN(rawCa) && rawCa >= 0 && rawCa <= 40
                                ? rawCa
                                : null;
                        const exam =
                            rawExam !== null && !Number.isNaN(rawExam) && rawExam >= 0 && rawExam <= 60
                                ? rawExam
                                : null;
                        const total =
                            ca === null && exam === null ? null : (ca ?? 0) + (exam ?? 0);
                        await prisma.score.upsert({
                            where: {
                                studentId_subjectId_termId_sessionId: {
                                    studentId,
                                    subjectId,
                                    termId,
                                    sessionId,
                                },
                            },
                            update: { caScore: ca, examScore: exam, totalScore: total },
                            create: {
                                studentId,
                                subjectId,
                                schoolId,
                                termId,
                                sessionId,
                                caScore: ca,
                                examScore: exam,
                                totalScore: total,
                            },
                        });
                    }
                    imported += 1;
                }

                return portalJson({ success: true, imported, unmatched });
            }

            case "GET_CLASS_SCORES_OVERVIEW": {
                const { classId, classArmId, termId, sessionId } = body || {};
                if (!classId || !termId || !sessionId) {
                    return portalJson({ error: "classId, termId and sessionId are required" }, { status: 400 });
                }

                const [students, subjects, scores] = await Promise.all([
                    prisma.studentProfile.findMany({
                        where: {
                            schoolId,
                            classId,
                            ...(classArmId ? { classArmId } : {}),
                            status: "ACTIVE",
                        },
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            admissionNumber: true,
                            subjectExclusions: { select: { subjectId: true } },
                        },
                        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
                    }),
                    prisma.subject.findMany({
                        where: {
                            classId,
                            status: "ACTIVE",
                            ...(classArmId ? { OR: [{ classArmId: null }, { classArmId }] } : {}),
                        },
                        select: { id: true, name: true },
                        orderBy: { name: "asc" },
                    }),
                    prisma.score.findMany({
                        where: {
                            termId,
                            sessionId,
                            student: {
                                schoolId,
                                classId,
                                ...(classArmId ? { classArmId } : {}),
                            },
                        },
                        select: {
                            studentId: true,
                            subjectId: true,
                            caScore: true,
                            examScore: true,
                            totalScore: true,
                        },
                    }),
                ]);

                return portalJson({ students, subjects, scores });
            }

            default:
                return portalJson({ error: `Unsupported teacher action: ${action}` }, { status: 400 });
        }
    } catch (error: any) {
        console.error("[portal/teacher/actions POST] Error:", error);
        return portalJson(
            { error: error?.message || "Teacher operation failed" },
            { status: 500 }
        );
    }
}

