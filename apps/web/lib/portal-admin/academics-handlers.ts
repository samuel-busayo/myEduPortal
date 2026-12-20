import { prisma as db } from "@/lib/db";

const MOCK_NAMES = ["Mock 1", "Mock 2", "Mock 3", "Mock 4"];

export async function getSchoolExpirySnapshot(schoolId: string) {
    const now = new Date();
    const [wizard, activeSession, activeTerm] = await Promise.all([
        db.wizardProgress.findUnique({ where: { schoolId } }).catch(() => null),
        db.academicSession.findFirst({
            where: { schoolId, isActive: true },
            select: { id: true, name: true, endDate: true },
        }),
        db.academicTerm.findFirst({
            where: { schoolId, isActive: true },
            include: { session: { select: { id: true, name: true } } },
        }),
    ]);

    if (wizard && wizard.step < 4) {
        return {
            expiry: {
                type: "WIZARD_RESUME" as const,
                step: wizard.step,
                newSessionId: wizard.newSessionId,
                sessionName: wizard.sessionName || "Expiring Session",
                decisions: wizard.decisions ? JSON.parse(wizard.decisions) : {},
            },
        };
    }

    if (activeSession && new Date(activeSession.endDate) < now) {
        const hasFutureSession = await db.academicSession.findFirst({
            where: { schoolId, endDate: { gt: now } },
            select: { id: true },
        });
        if (!hasFutureSession) {
            return {
                expiry: {
                    type: "SESSION" as const,
                    session: {
                        id: activeSession.id,
                        name: activeSession.name,
                        endDate: activeSession.endDate.toISOString(),
                    },
                },
            };
        }
    }

    if (activeTerm && new Date(activeTerm.endDate) < now) {
        const hasFutureTerm = await db.academicTerm.findFirst({
            where: { schoolId, endDate: { gt: now } },
            select: { id: true },
        });
        if (!hasFutureTerm) {
            return {
                expiry: {
                    type: "TERM" as const,
                    term: {
                        id: activeTerm.id,
                        name: activeTerm.name,
                        endDate: activeTerm.endDate.toISOString(),
                    },
                    session: activeTerm.session,
                },
            };
        }
    }

    return { expiry: null };
}

export async function handleAcademicsAdminAction(
    action: string,
    body: any,
    ctx: { schoolId: string; userId: string }
): Promise<{ status?: number; payload: any } | null> {
    const { schoolId } = ctx;

    switch (action) {
        case "CREATE_SESSION": {
            const name = String(body?.name || "").trim();
            const startDate = new Date(body?.startDate);
            const endDate = new Date(body?.endDate);
            if (!name || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
                return { status: 400, payload: { error: "Session name, start date, and end date are required." } };
            }
            const isActive = Boolean(body?.isActive);
            if (isActive) {
                await db.academicSession.updateMany({ where: { schoolId }, data: { isActive: false } });
            }
            const session = await db.academicSession.create({
                data: { name, startDate, endDate, isActive, schoolId },
            });
            return { status: 201, payload: { success: true, session } };
        }

        case "UPDATE_SESSION": {
            const sessionId = String(body?.sessionId || "").trim();
            const name = String(body?.name || "").trim();
            const startDate = new Date(body?.startDate);
            const endDate = new Date(body?.endDate);
            if (!sessionId || !name || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
                return { status: 400, payload: { error: "Session ID, name, start date, and end date are required." } };
            }
            await db.academicSession.updateMany({
                where: { id: sessionId, schoolId },
                data: { name, startDate, endDate },
            });
            return { payload: { success: true } };
        }

        case "SET_ACTIVE_SESSION": {
            const sessionId = String(body?.sessionId || "").trim();
            await db.academicSession.updateMany({ where: { schoolId }, data: { isActive: false } });
            await db.academicSession.updateMany({
                where: { id: sessionId, schoolId },
                data: { isActive: true },
            });
            return { payload: { success: true } };
        }

        case "DELETE_SESSION": {
            const sessionId = String(body?.sessionId || "").trim();
            await db.academicSession.deleteMany({ where: { id: sessionId, schoolId } });
            return { payload: { success: true } };
        }

        case "CREATE_TERM": {
            const name = String(body?.name || "").trim();
            const sessionId = String(body?.sessionId || "").trim();
            const startDate = new Date(body?.startDate);
            const endDate = new Date(body?.endDate);
            const subType = String(body?.subType || "MAIN").toUpperCase();
            if (!name || !sessionId || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
                return { status: 400, payload: { error: "Term name, session, start date, and end date are required." } };
            }
            const isActive = Boolean(body?.isActive);
            if (isActive) {
                await db.academicTerm.updateMany({ where: { schoolId }, data: { isActive: false } });
            }
            if (subType === "BOTH") {
                await db.academicTerm.createMany({
                    data: [
                        {
                            name: `${name} - Mid-Term`,
                            sessionId,
                            schoolId,
                            startDate,
                            endDate,
                            isActive: false,
                        },
                        {
                            name,
                            sessionId,
                            schoolId,
                            startDate,
                            endDate,
                            isActive,
                        },
                    ],
                });
                return { status: 201, payload: { success: true } };
            }
            const resolvedName =
                subType === "MID" && !name.toLowerCase().includes("mid-term")
                    ? `${name} - Mid-Term`
                    : name;
            const term = await db.academicTerm.create({
                data: { name: resolvedName, sessionId, schoolId, startDate, endDate, isActive },
            });
            return { status: 201, payload: { success: true, term } };
        }

        case "SET_ACTIVE_TERM": {
            const termId = String(body?.termId || "").trim();
            await db.academicTerm.updateMany({ where: { schoolId }, data: { isActive: false } });
            await db.academicTerm.updateMany({
                where: { id: termId, schoolId },
                data: { isActive: true },
            });
            return { payload: { success: true } };
        }

        case "DELETE_TERM": {
            const termId = String(body?.termId || "").trim();
            await db.academicTerm.deleteMany({ where: { id: termId, schoolId } });
            return { payload: { success: true } };
        }

        case "CREATE_MOCK": {
            const termId = String(body?.termId || "").trim();
            const sessionId = String(body?.sessionId || "").trim();
            if (!termId || !sessionId) {
                return { status: 400, payload: { error: "Term and Session are required." } };
            }
            const existing = await db.mockExam.findMany({ where: { termId, schoolId } });
            if (existing.length >= 4) {
                return { status: 400, payload: { error: "Maximum of 4 Mock Exams per term reached." } };
            }
            const used = new Set(existing.map((m) => m.name));
            const nextName = MOCK_NAMES.find((n) => !used.has(n));
            if (!nextName) return { status: 400, payload: { error: "No mock slot available." } };

            const mock = await db.mockExam.create({
                data: { name: nextName, termId, sessionId, schoolId, isActive: Boolean(body?.isActive) },
            });
            return { status: 201, payload: { success: true, mock } };
        }

        case "TOGGLE_MOCK": {
            const mockId = String(body?.mockId || "").trim();
            await db.mockExam.updateMany({
                where: { id: mockId, schoolId },
                data: { isActive: Boolean(body?.isActive) },
            });
            return { payload: { success: true } };
        }

        case "UPDATE_MOCK_GRADING": {
            const mockId = String(body?.mockId || "").trim();
            await db.mockExam.updateMany({
                where: { id: mockId, schoolId },
                data: { gradingSystemId: body?.gradingSystemId || null },
            });
            return { payload: { success: true } };
        }

        case "DELETE_MOCK": {
            const mockId = String(body?.mockId || "").trim();
            await db.mockExam.deleteMany({ where: { id: mockId, schoolId } });
            return { payload: { success: true } };
        }

        case "CREATE_CLASS": {
            const name = String(body?.name || "").trim();
            const armsInput: string[] = Array.isArray(body?.arms)
                ? body.arms.map((a: any) => String(a || "").trim()).filter(Boolean)
                : [];
            if (!name) return { status: 400, payload: { error: "Class name is required." } };
            const duplicate = await db.class.findFirst({
                where: { schoolId, name: { equals: name, mode: "insensitive" } },
                select: { id: true },
            });
            if (duplicate) return { status: 409, payload: { error: `A class named "${name}" already exists in this school.` } };
            const cls = await db.$transaction(async (tx) => {
                const created = await tx.class.create({ data: { name, schoolId, status: "ACTIVE" } });
                if (armsInput.length > 0) {
                    await tx.classArm.createMany({
                        data: armsInput.map((armName) => ({ name: armName, classId: created.id, schoolId })),
                    });
                }
                return created;
            });
            return { status: 201, payload: { success: true, class: cls } };
        }

        case "UPDATE_CLASS": {
            const classId = String(body?.classId || "").trim();
            const name = String(body?.name || "").trim();
            if (!classId || !name) return { status: 400, payload: { error: "Class ID and name are required." } };
            const conflict = await db.class.findFirst({
                where: { schoolId, name: { equals: name, mode: "insensitive" }, NOT: { id: classId } },
                select: { id: true },
            });
            if (conflict) return { status: 409, payload: { error: `A class named "${name}" already exists in this school.` } };
            await db.class.updateMany({ where: { id: classId, schoolId }, data: { name } });
            return { payload: { success: true } };
        }

        case "TOGGLE_CLASS_STATUS": {
            const classId = String(body?.classId || "").trim();
            const status = String(body?.status || "ACTIVE").toUpperCase();
            await db.class.updateMany({ where: { id: classId, schoolId }, data: { status } });
            return { payload: { success: true } };
        }

        case "DELETE_CLASS": {
            const classId = String(body?.classId || "").trim();
            const count = await db.studentProfile.count({ where: { classId, schoolId } });
            if (count > 0) {
                return {
                    status: 400,
                    payload: { error: `Cannot delete class while ${count} student(s) are assigned.` },
                };
            }
            await db.class.deleteMany({ where: { id: classId, schoolId } });
            return { payload: { success: true } };
        }

        case "CREATE_ARM": {
            const classId = String(body?.classId || "").trim();
            const name = String(body?.name || "").trim();
            const cls = await db.class.findFirst({ where: { id: classId, schoolId }, select: { id: true } });
            if (!cls || !name) return { status: 400, payload: { error: "Valid class and arm name required." } };
            const arm = await db.classArm.create({ data: { classId, name, schoolId } });
            return { status: 201, payload: { success: true, arm } };
        }

        case "UPDATE_ARM": {
            const armId = String(body?.armId || "").trim();
            const name = String(body?.name || "").trim();
            if (!armId || !name) return { status: 400, payload: { error: "Valid arm and name required." } };
            await db.classArm.updateMany({
                where: { id: armId, class: { schoolId } },
                data: { name },
            });
            return { payload: { success: true } };
        }

        case "DELETE_ARM": {
            const armId = String(body?.armId || "").trim();
            await db.classArm.deleteMany({ where: { id: armId, class: { schoolId } } });
            return { payload: { success: true } };
        }

        case "CREATE_SUBJECT": {
            const batchSubjects: Array<{ name: string; classId: string; classArmId?: string | null }> =
                Array.isArray(body?.subjects)
                    ? body.subjects
                    : (() => {
                          const name = String(body?.name || "").trim();
                          const placements: Array<{ classId: string; classArmId?: string | null }> = Array.isArray(
                              body?.placements
                          )
                              ? body.placements
                              : body?.classId
                                ? [{ classId: body.classId, classArmId: body.classArmId || null }]
                                : [];
                          return name ? placements.map((p) => ({ name, classId: p.classId, classArmId: p.classArmId })) : [];
                      })();

            const cleanItems = batchSubjects
                .map((s) => ({
                    name: String(s.name || "").trim(),
                    classId: String(s.classId || "").trim(),
                    classArmId: s.classArmId && s.classArmId !== "NONE" ? String(s.classArmId).trim() : null,
                }))
                .filter((s) => s.name && s.classId);

            if (cleanItems.length === 0) {
                return { status: 400, payload: { error: "Subject name and at least one class placement required." } };
            }

            let created = 0;
            const skippedDuplicates: string[] = [];
            for (const p of cleanItems) {
                const clsOwned = await db.class.findFirst({
                    where: { id: p.classId, schoolId },
                    select: { id: true },
                });
                if (!clsOwned) continue;
                const exists = await db.subject.findFirst({
                    where: {
                        classId: p.classId,
                        classArmId: p.classArmId,
                        name: { equals: p.name, mode: "insensitive" },
                        class: { schoolId },
                    },
                    select: { id: true },
                });
                if (exists) {
                    skippedDuplicates.push(p.name);
                    continue;
                }
                await db.subject.create({
                    data: { name: p.name, classId: p.classId, classArmId: p.classArmId, schoolId, status: "ACTIVE" },
                });
                created += 1;
            }
            if (created === 0 && skippedDuplicates.length > 0) {
                return {
                    status: 409,
                    payload: {
                        error: `The subject(s) already exist in the selected classes: ${Array.from(
                            new Set(skippedDuplicates)
                        ).join(", ")}`,
                    },
                };
            }
            return { status: 201, payload: { success: true, createdCount: created } };
        }

        case "TOGGLE_SUBJECT_STATUS": {
            const subjectId = String(body?.subjectId || "").trim();
            const status = String(body?.status || "ACTIVE").toUpperCase();
            await db.subject.updateMany({
                where: { id: subjectId, class: { schoolId } },
                data: { status },
            });
            return { payload: { success: true } };
        }

        case "TOGGLE_SUBJECT_GROUP_STATUS": {
            const name = String(body?.name || "").trim();
            const status = String(body?.status || "ACTIVE").toUpperCase();
            if (!name) return { status: 400, payload: { error: "Subject group name is required." } };
            await db.subject.updateMany({
                where: { name: { equals: name, mode: "insensitive" }, class: { schoolId } },
                data: { status },
            });
            return { payload: { success: true } };
        }

        case "DELETE_SUBJECT": {
            const subjectId = String(body?.subjectId || "").trim();
            await db.subject.deleteMany({ where: { id: subjectId, class: { schoolId } } });
            return { payload: { success: true } };
        }

        case "DELETE_SUBJECT_GROUP": {
            const name = String(body?.name || "").trim();
            if (!name) return { status: 400, payload: { error: "Subject group name is required." } };
            await db.subject.deleteMany({
                where: { name: { equals: name, mode: "insensitive" }, class: { schoolId } },
            });
            return { payload: { success: true } };
        }

        case "SYNC_SUBJECT_GROUP": {
            const oldName = String(body?.oldName || "").trim();
            const newName = String(body?.newName || "").trim();
            const placements: Array<{ classId: string; classArmId?: string | null }> = Array.isArray(
                body?.placements
            )
                ? body.placements
                : [];
            if (!oldName || !newName) {
                return { status: 400, payload: { error: "Original and updated subject names are required." } };
            }

            const ownedClasses = await db.class.findMany({
                where: { schoolId },
                select: { id: true },
            });
            const ownedClassSet = new Set(ownedClasses.map((c) => c.id));
            const validPlacements = placements
                .filter((p) => p?.classId && ownedClassSet.has(p.classId))
                .map((p) => ({
                    name: newName,
                    classId: p.classId,
                    classArmId: p.classArmId && p.classArmId !== "NONE" ? p.classArmId : null,
                    schoolId,
                    status: "ACTIVE",
                }));

            await db.$transaction(async (tx) => {
                await tx.subject.deleteMany({
                    where: { name: { equals: oldName, mode: "insensitive" }, class: { schoolId } },
                });
                if (validPlacements.length > 0) {
                    await tx.subject.createMany({ data: validPlacements });
                }
            });
            return { payload: { success: true } };
        }

        case "BULK_TOGGLE_STUDENT_REPORTS": {
            const studentIds: string[] = Array.isArray(body?.studentIds) ? body.studentIds : [];
            const termId = String(body?.termId || "").trim();
            const sessionId = String(body?.sessionId || "").trim();
            const isPublished = Boolean(body?.isPublished);
            if (!termId || !sessionId || studentIds.length === 0) {
                return { status: 400, payload: { error: "Students, term, and session are required." } };
            }
            const ownedStudents = await db.studentProfile.findMany({
                where: { id: { in: studentIds }, schoolId },
                select: { id: true },
            });
            await db.$transaction(async (tx) => {
                for (const st of ownedStudents) {
                    await tx.studentReportStatus.upsert({
                        where: { studentId_termId_sessionId: { studentId: st.id, termId, sessionId } },
                        update: { isPublished },
                        create: { studentId: st.id, schoolId, termId, sessionId, isPublished },
                    });
                }
            });
            return { payload: { success: true, count: ownedStudents.length, isPublished } };
        }

        case "EXECUTE_PROMOTIONS": {
            const sessionId = String(body?.sessionId || "").trim();
            const decisions: Array<{
                studentId: string;
                action: "PROMOTED" | "REPEATED" | "GRADUATED";
                toClassId?: string | null;
                toClassArmId?: string | null;
            }> = Array.isArray(body?.decisions) ? body.decisions : [];

            if (!sessionId || decisions.length === 0) {
                return { status: 400, payload: { error: "Session ID and promotion decisions are required." } };
            }

            let promotedCount = 0;
            let repeatedCount = 0;
            let graduatedCount = 0;

            await db.$transaction(async (tx) => {
                for (const d of decisions) {
                    const st = await tx.studentProfile.findFirst({
                        where: { id: d.studentId, schoolId },
                        select: { id: true, classId: true, classArmId: true },
                    });
                    if (!st) continue;

                    if (d.action === "PROMOTED" && d.toClassId) {
                        await tx.studentProfile.update({
                            where: { id: st.id },
                            data: {
                                classId: d.toClassId,
                                classArmId: d.toClassArmId || null,
                            },
                        });
                        promotedCount += 1;
                    } else if (d.action === "GRADUATED") {
                        await tx.studentProfile.update({
                            where: { id: st.id },
                            data: { status: "GRADUATED" },
                        });
                        graduatedCount += 1;
                    } else {
                        repeatedCount += 1;
                    }

                    await tx.promotionRecord.create({
                        data: {
                            studentId: st.id,
                            fromClassId: st.classId,
                            fromClassArmId: st.classArmId,
                            toClassId: d.action === "PROMOTED" ? d.toClassId || null : null,
                            toClassArmId: d.action === "PROMOTED" ? d.toClassArmId || null : null,
                            sessionId,
                            action: d.action,
                            promotedBy: ctx.userId,
                            schoolId,
                        },
                    });
                }

                await tx.wizardProgress.deleteMany({ where: { schoolId } });
            });

            return {
                payload: { success: true, promotedCount, repeatedCount, graduatedCount },
            };
        }

        default:
            return null;
    }
}

