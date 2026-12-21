import { prisma } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import {
    extractCbeScores,
    injectCbeScores,
    resolveAssessmentCategory,
} from "@/lib/cbt-category";
import {
    attachAnswerPresenceFlags,
    LIGHTWEIGHT_ANSWER_SELECT,
} from "@/lib/cbt-results-query";
import { deduplicateOpenAnswerAttachment, offloadInlineHtmlImages } from "@/lib/cbt-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";
import { resetExamSubmissionsBulk, type BulkResetMode } from "@/lib/cbt-reset";

export async function OPTIONS() {
    return portalOptionsResponse();
}

function validateMcqOptionSet(options: { label: string; body: string }[]): string | null {
    if (options.length < 2) return "A multiple-choice question needs at least 2 options.";
    const labels = options.map((o) => o.label);
    if (new Set(labels).size !== labels.length) return "Option labels must be unique.";
    for (const opt of options) {
        const hasImage = /<img\b/i.test(opt.body || "") || /ql-formula/i.test(opt.body || "");
        const text = (opt.body || "").replace(/<[^>]*>?/gm, "").trim();
        if (!text && !hasImage) return `Option ${opt.label} cannot be empty.`;
    }
    const indexes = labels.map((l) => "ABCD".indexOf(l));
    if (indexes.some((i) => i < 0)) return "Option labels must be A, B, C or D.";
    const sorted = [...indexes].sort((a, b) => a - b);
    if (sorted.some((value, i) => value !== i)) {
        return "Options must be consecutive starting from A (e.g. A, B, C, D).";
    }
    return null;
}

async function enforceDraftOnEdit(examId: string) {
    await prisma.exam.updateMany({
        where: { id: examId, status: "PUBLISHED" },
        data: { status: "DRAFT" },
    });
}

async function rebalanceQuestions(examId: string, totalScore: number) {
    const exam = await prisma.exam.findUnique({
        where: { id: examId },
        select: {
            assessmentType: true,
            allowFileUpload: true,
            instructions: true,
            totalScore: true,
            questions: { select: { id: true, questionType: true } },
        },
    });
    if (!exam || exam.questions.length === 0) return;

    const examCat = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions: exam.questions,
    });

    if (examCat === "CBE") {
        const config = extractCbeScores({
            totalScore: totalScore ?? exam.totalScore,
            instructions: exam.instructions,
        });
        const mcqQuestions = exam.questions.filter(
            (q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL"
        );
        const practicalQuestions = exam.questions.filter(
            (q) => (q.questionType || "").toUpperCase() === "PRACTICAL"
        );
        const ops: Promise<any>[] = [];
        if (mcqQuestions.length > 0) {
            ops.push(
                prisma.question.updateMany({
                    where: { examId, questionType: { not: "PRACTICAL" } },
                    data: { scoreValue: parseFloat((config.cbtScore / mcqQuestions.length).toFixed(4)) },
                })
            );
        }
        if (practicalQuestions.length > 0) {
            ops.push(
                prisma.question.updateMany({
                    where: { examId, questionType: "PRACTICAL" },
                    data: { scoreValue: parseFloat((config.practicalScore / practicalQuestions.length).toFixed(4)) },
                })
            );
        }
        if (ops.length > 0) await Promise.all(ops);
        return;
    }

    const scoreValue = parseFloat((totalScore / exam.questions.length).toFixed(4));
    await prisma.question.updateMany({
        where: { examId },
        data: { scoreValue },
    });
}

async function checkExamAccess(
    examId: string,
    schoolId: string,
    user: { id: string; role: string }
) {
    const exam = await prisma.exam.findFirst({
        where: { id: examId, schoolId },
        include: {
            _count: { select: { questions: true, submissions: true } },
            subject: { select: { id: true, name: true } },
            class: { select: { id: true, name: true, arms: { select: { id: true, name: true } } } },
        },
    });
    if (!exam) return { ok: false as const, status: 404, error: "Assessment not found." };

    if (user.role === "TEACHER") {
        const assigned = await prisma.teacherSubject.findFirst({
            where: { teacher: { userId: user.id }, subjectId: exam.subjectId },
            select: { id: true },
        });
        if (!assigned && exam.createdBy !== user.id) {
            return {
                ok: false as const,
                status: 403,
                error: "You are not assigned to this assessment's subject.",
            };
        }
    }
    return { ok: true as const, exam };
}

function computeLetterGrade(pct: number): string {
    if (pct >= 75) return "A";
    if (pct >= 65) return "B";
    if (pct >= 50) return "C";
    if (pct >= 45) return "D";
    if (pct >= 40) return "E";
    return "F";
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) return auth.response;

        const schoolId = auth.schoolId;
        const user = auth.context.user;
        const denied = checkApiAdminScope(user, ["ACADEMICS_EXAMS"]);
        if (denied) return denied;
        const examId = searchParams.get("examId");
        const submissionId = searchParams.get("submissionId");

        // On-demand graded script details
        if (submissionId) {
            const sub = await prisma.examSubmission.findFirst({
                where: { id: submissionId, schoolId },
                include: {
                    student: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            admissionNumber: true,
                            class: { select: { name: true } },
                            classArm: { select: { name: true } },
                        },
                    },
                    exam: {
                        include: {
                            subject: { select: { name: true } },
                            questions: {
                                include: { options: { orderBy: { label: "asc" } } },
                                orderBy: { orderIndex: "asc" },
                            },
                        },
                    },
                    answers: {
                        include: {
                            question: {
                                select: {
                                    id: true,
                                    body: true,
                                    questionType: true,
                                    scoreValue: true,
                                    filePrompt: true,
                                    orderIndex: true,
                                },
                            },
                            selectedOption: {
                                select: { id: true, label: true, body: true },
                            },
                        },
                        orderBy: { question: { orderIndex: "asc" } },
                    },
                },
            });
            if (!sub) return portalJson({ error: "Submission not found" }, { status: 404 });

            const perm = await checkExamAccess(sub.examId, schoolId, user);
            if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

            const answers = sub.answers.map((a) => {
                const dedup = deduplicateOpenAnswerAttachment(a.openAnswer, a.fileUploadUrl);
                return {
                    ...a,
                    openAnswer: dedup.cleanedOpenAnswer,
                    fileUploadUrl: a.fileUploadUrl || (dedup.extractedDataUrl ? "inline-available" : null),
                    fileUploadName: a.fileUploadName || dedup.extractedFileName || null,
                    hasOpenAnswer: Boolean(dedup.cleanedOpenAnswer),
                    hasFileUpload: Boolean(a.fileUploadUrl || dedup.extractedDataUrl || a.fileUploadName),
                };
            });

            return portalJson({ submission: { ...sub, answers } });
        }

        // Single assessment builder + submissions inspector
        if (examId) {
            const perm = await checkExamAccess(examId, schoolId, user);
            if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

            const [questions, rawSubmissions] = await Promise.all([
                prisma.question.findMany({
                    where: { examId },
                    include: { options: { orderBy: { label: "asc" } } },
                    orderBy: { orderIndex: "asc" },
                }),
                prisma.examSubmission.findMany({
                    where: { examId, schoolId },
                    include: {
                        student: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                admissionNumber: true,
                                classArm: { select: { id: true, name: true } },
                            },
                        },
                        answers: {
                            select: LIGHTWEIGHT_ANSWER_SELECT,
                            orderBy: { question: { orderIndex: "asc" } },
                        },
                    },
                    orderBy: [{ submittedAt: "desc" }, { startedAt: "desc" }],
                }),
            ]);

            const submissions = await attachAnswerPresenceFlags(rawSubmissions);
            return portalJson({
                exam: perm.exam,
                questions,
                submissions,
            });
        }

        // Assessment Hub listing
        let teacherSubjectIds: string[] | null = null;
        let teacherClassesOverride: any[] | null = null;
        if (user.role === "TEACHER") {
            const teacherProfile = await prisma.teacherProfile.findUnique({
                where: { userId: user.id },
                select: {
                    subjectAssignments: {
                        select: {
                            classId: true,
                            classArmId: true,
                            subjectId: true,
                            class: {
                                select: {
                                    id: true,
                                    name: true,
                                    status: true,
                                    arms: { select: { id: true, name: true }, orderBy: { name: "asc" } },
                                },
                            },
                            subject: { select: { id: true, name: true, status: true, classArmId: true } },
                        },
                    },
                },
            });
            const assigns = teacherProfile?.subjectAssignments || [];
            teacherSubjectIds = Array.from(new Set(assigns.map((a) => a.subjectId)));

            const classMap = new Map<string, any>();
            for (const a of assigns) {
                if (!a.class || a.class.status !== "ACTIVE" || !a.subject || a.subject.status !== "ACTIVE") {
                    continue;
                }
                if (!classMap.has(a.classId)) {
                    classMap.set(a.classId, {
                        id: a.class.id,
                        name: a.class.name,
                        arms: a.class.arms || [],
                        subjects: [],
                    });
                }
                const entry = classMap.get(a.classId)!;
                const subjArmId = a.classArmId ?? a.subject.classArmId ?? null;
                if (!entry.subjects.some((s: any) => s.id === a.subject.id && (s.classArmId ?? null) === subjArmId)) {
                    entry.subjects.push({
                        id: a.subject.id,
                        name: a.subject.name,
                        classArmId: subjArmId,
                    });
                }
            }
            teacherClassesOverride = Array.from(classMap.values()).sort((a, b) =>
                String(a.name || "").localeCompare(String(b.name || ""))
            );
        }

        const [exams, classes, sessions] = await Promise.all([
            prisma.exam.findMany({
                where: {
                    schoolId,
                    ...(teacherSubjectIds !== null
                        ? {
                            OR: [
                                { createdBy: user.id },
                                ...(teacherSubjectIds.length
                                    ? [{ subjectId: { in: teacherSubjectIds } }]
                                    : []),
                            ],
                        }
                        : {}),
                },
                include: {
                    subject: { select: { id: true, name: true } },
                    class: {
                        select: {
                            id: true,
                            name: true,
                            arms: { select: { id: true, name: true }, orderBy: { name: "asc" } },
                            _count: { select: { students: true } },
                        },
                    },
                    classArm: { select: { id: true, name: true } },
                    _count: { select: { questions: true, submissions: true } },
                    submissions: {
                        select: {
                            id: true,
                            studentId: true,
                            score: true,
                            percentage: true,
                            status: true,
                            submissionMethod: true,
                            submittedAt: true,
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
            }),
            teacherClassesOverride !== null
                ? Promise.resolve(teacherClassesOverride)
                : prisma.class.findMany({
                    where: { schoolId, status: "ACTIVE" },
                    include: {
                        arms: { select: { id: true, name: true }, orderBy: { name: "asc" } },
                        subjects: {
                            where: { status: "ACTIVE" },
                            select: { id: true, name: true, classArmId: true },
                            orderBy: { name: "asc" },
                        },
                    },
                    orderBy: { name: "asc" },
                }),
            prisma.academicSession.findMany({
                where: { schoolId },
                include: { terms: { orderBy: { startDate: "asc" } } },
                orderBy: { startDate: "desc" },
            }),
        ]);

        const assignments = exams.filter((e) =>
            (e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
        );
        const testExams = exams.filter(
            (e) => !(e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
        );

        const activeSess = sessions.find((s) => s.isActive) || null;
        const activeTerm =
            sessions.flatMap((s) => s.terms || []).find((t) => t.isActive) || null;

        return portalJson({
            assignments,
            testExams,
            classes,
            sessions,
            activeSessionId: activeSess?.id || null,
            activeTermId: activeTerm?.id || null,
        });
    } catch (error) {
        console.error("[portal/cbt/actions GET] Error:", error);
        return portalJson({ error: "Failed to load assessments" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"],
            body?.campusId
        );
        if (!auth.ok) return auth.response;

        const schoolId = auth.schoolId;
        const user = auth.context.user;
        const denied = checkApiAdminScope(user, ["ACADEMICS_EXAMS"]);
        if (denied) return denied;
        const action = String(body?.action || "").toUpperCase();

        switch (action) {
            case "CREATE_EXAM": {
                const {
                    title,
                    subjectId,
                    classId,
                    targetArmIds,
                    totalScore,
                    duration,
                    startAt,
                    endAt,
                    passMark,
                    instructions,
                    assessmentType,
                    allowFileUpload,
                    shuffleItems,
                    cbtScore,
                    practicalScore,
                } = body || {};

                if (!title || !subjectId || !classId || !startAt || !endAt) {
                    return portalJson(
                        { error: "Title, subject, class, start time, and end time are required." },
                        { status: 400 }
                    );
                }

                if (user.role === "TEACHER") {
                    const assigned = await prisma.teacherSubject.findFirst({
                        where: { teacher: { userId: user.id }, subjectId, classId },
                        select: { id: true },
                    });
                    if (!assigned) {
                        return portalJson(
                            { error: "You are not assigned to this subject in the selected class." },
                            { status: 403 }
                        );
                    }
                }

                const parsedStart = new Date(startAt);
                const parsedEnd = new Date(endAt);
                if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
                    return portalJson(
                        { error: "Invalid schedule start or closing date/time." },
                        { status: 400 }
                    );
                }
                if (parsedEnd <= parsedStart) {
                    return portalJson(
                        { error: "Closing date & time must be after the start window." },
                        { status: 400 }
                    );
                }

                const cleanTitle = String(title).trim();
                const duplicate = await prisma.exam.findFirst({
                    where: {
                        schoolId,
                        subjectId,
                        classId,
                        title: { equals: cleanTitle, mode: "insensitive" },
                    },
                    select: { id: true },
                });
                if (duplicate) {
                    return portalJson(
                        { error: `An assessment titled "${cleanTitle}" already exists for this class and subject.` },
                        { status: 409 }
                    );
                }

                const normalizedType = String(assessmentType || "CBT").toUpperCase();
                const isCbeType = normalizedType.includes("CBE");
                const isCbpType = !isCbeType && (normalizedType.includes("CBP") || normalizedType === "ASSIGNMENT");

                let parsedTotal = Number(totalScore || 100);
                let finalInstructions = instructions ? String(instructions).trim() : null;
                if (
                    isCbeType &&
                    cbtScore !== undefined &&
                    practicalScore !== undefined
                ) {
                    const cbtNum = Number(cbtScore);
                    const pracNum = Number(practicalScore);
                    if (!Number.isFinite(cbtNum) || cbtNum <= 0 || !Number.isFinite(pracNum) || pracNum <= 0) {
                        return portalJson(
                            { error: "For CBE assessments, both Part 1 (MCQ) and Part 2 (Practical) scores must be greater than 0." },
                            { status: 400 }
                        );
                    }
                    parsedTotal = cbtNum + pracNum;
                    finalInstructions = injectCbeScores(
                        finalInstructions,
                        cbtNum,
                        pracNum
                    );
                }

                const armIds: string[] = Array.isArray(targetArmIds)
                    ? targetArmIds.filter(Boolean)
                    : [];

                const created = await prisma.exam.create({
                    data: {
                        schoolId,
                        createdBy: user.id,
                        title: cleanTitle,
                        subjectId,
                        classId,
                        classArmId: armIds.length === 1 ? armIds[0] : null,
                        targetArmIds: armIds,
                        totalScore: parsedTotal,
                        duration: Math.max(1, Number(duration || 30)),
                        startAt: parsedStart,
                        endAt: parsedEnd,
                        passMark: passMark !== undefined && passMark !== "" ? Number(passMark) : 50,
                        instructions: finalInstructions,
                        assessmentType: normalizedType,
                        allowFileUpload:
                            allowFileUpload !== undefined
                                ? Boolean(allowFileUpload)
                                : isCbpType || isCbeType,
                        shuffleItems: Boolean(shuffleItems),
                        status: "DRAFT",
                    },
                });

                return portalJson({ success: true, exam: created }, { status: 201 });
            }

            case "UPDATE_EXAM": {
                const { examId } = body || {};
                const perm = await checkExamAccess(String(examId || ""), schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                if (perm.exam.status === "CLOSED" && perm.exam._count.submissions > 0) {
                    return portalJson(
                        { error: "Cannot edit a closed assessment that already has submissions." },
                        { status: 400 }
                    );
                }

                await enforceDraftOnEdit(perm.exam.id);

                const data: Record<string, any> = {};
                if (body.title) data.title = String(body.title).trim();
                if (body.classId) data.classId = String(body.classId);
                if (body.duration !== undefined) data.duration = Math.max(1, Number(body.duration));
                if (body.totalScore !== undefined) data.totalScore = Number(body.totalScore);
                if (body.passMark !== undefined) data.passMark = Number(body.passMark);
                if (body.startAt) data.startAt = new Date(body.startAt);
                if (body.endAt) data.endAt = new Date(body.endAt);
                if (body.assessmentType) data.assessmentType = String(body.assessmentType).toUpperCase();
                if (typeof body.allowFileUpload === "boolean") data.allowFileUpload = body.allowFileUpload;
                if (typeof body.shuffleItems === "boolean") data.shuffleItems = body.shuffleItems;
                if (Array.isArray(body.targetArmIds)) {
                    const arms = body.targetArmIds.filter(Boolean);
                    data.targetArmIds = arms;
                    data.classArmId = arms.length === 1 ? arms[0] : null;
                }
                if (body.instructions !== undefined) {
                    data.instructions = body.instructions ? String(body.instructions).trim() : null;
                }
                if (
                    body.cbtScore !== undefined &&
                    body.practicalScore !== undefined &&
                    (data.assessmentType || perm.exam.assessmentType || "").toUpperCase().includes("CBE")
                ) {
                    const cbt = Number(body.cbtScore) || 0;
                    const practical = Number(body.practicalScore) || 0;
                    data.totalScore = cbt + practical;
                    data.instructions = injectCbeScores(
                        data.instructions !== undefined ? data.instructions : perm.exam.instructions,
                        cbt,
                        practical
                    );
                }

                const updated = await prisma.exam.update({
                    where: { id: perm.exam.id },
                    data,
                });
                if (
                    data.totalScore !== undefined ||
                    (body.cbtScore !== undefined && body.practicalScore !== undefined)
                ) {
                    await rebalanceQuestions(perm.exam.id, Number(data.totalScore ?? updated.totalScore));
                }

                return portalJson({ success: true, exam: updated });
            }

            case "TOGGLE_EXAM_STATUS": {
                const { examId, status } = body || {};
                const perm = await checkExamAccess(String(examId || ""), schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                const nextStatus = String(status || "").toUpperCase();
                if (!["DRAFT", "PUBLISHED", "ACTIVE", "CLOSED"].includes(nextStatus)) {
                    return portalJson({ error: "Invalid assessment status" }, { status: 400 });
                }
                if (nextStatus !== "DRAFT" && perm.exam._count.questions === 0) {
                    return portalJson(
                        { error: "Add at least one question or practical task before publishing." },
                        { status: 400 }
                    );
                }

                const updated = await prisma.exam.update({
                    where: { id: perm.exam.id },
                    data: { status: nextStatus as any },
                });
                return portalJson({ success: true, exam: updated });
            }

            case "DELETE_EXAM": {
                const { examId } = body || {};
                const perm = await checkExamAccess(String(examId || ""), schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                await prisma.exam.delete({ where: { id: perm.exam.id } });
                return portalJson({ success: true });
            }

            case "SAVE_QUESTION": {
                const { examId, questionBody, questionType, filePrompt, options } = body || {};
                const perm = await checkExamAccess(String(examId || ""), schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                const cat = resolveAssessmentCategory(perm.exam);
                const resolvedType =
                    String(questionType || (cat === "CBP" ? "PRACTICAL" : "MCQ")).toUpperCase();
                const isPractical = resolvedType === "PRACTICAL";

                if (!isPractical) {
                    const opts: any[] = Array.isArray(options) ? options : [];
                    if (opts.filter((o) => o.isCorrect).length !== 1) {
                        return portalJson(
                            { error: "Each objective question must have exactly one correct answer." },
                            { status: 400 }
                        );
                    }
                    const optErr = validateMcqOptionSet(opts);
                    if (optErr) return portalJson({ error: optErr }, { status: 400 });
                }

                await enforceDraftOnEdit(perm.exam.id);
                const imgCtx = { schoolId, examId: perm.exam.id };
                const cleanBody = await offloadInlineHtmlImages(String(questionBody || "").trim(), imgCtx);
                const cleanOpts =
                    !isPractical && Array.isArray(options)
                        ? await Promise.all(
                            options.map(async (o: any) => ({
                                schoolId,
                                label: String(o.label),
                                body: await offloadInlineHtmlImages(String(o.body || ""), imgCtx),
                                isCorrect: Boolean(o.isCorrect),
                            }))
                        )
                        : [];

                const nextOrder = perm.exam._count.questions + 1;
                const question = await prisma.question.create({
                    data: {
                        examId: perm.exam.id,
                        schoolId,
                        body: cleanBody,
                        orderIndex: nextOrder,
                        scoreValue: perm.exam.totalScore / nextOrder,
                        questionType: resolvedType,
                        filePrompt: filePrompt ? String(filePrompt).trim() : null,
                        ...(cleanOpts.length > 0 ? { options: { create: cleanOpts } } : {}),
                    },
                    include: { options: { orderBy: { label: "asc" } } },
                });

                if (filePrompt && !perm.exam.allowFileUpload) {
                    await prisma.exam.update({
                        where: { id: perm.exam.id },
                        data: { allowFileUpload: true },
                    });
                }

                await rebalanceQuestions(perm.exam.id, perm.exam.totalScore);
                return portalJson({ success: true, question }, { status: 201 });
            }

            case "UPDATE_QUESTION": {
                const { questionId, questionBody, questionType, filePrompt, options } = body || {};
                const q = await prisma.question.findFirst({
                    where: { id: String(questionId || ""), exam: { schoolId } },
                    include: { exam: true },
                });
                if (!q) return portalJson({ error: "Question not found" }, { status: 404 });

                const perm = await checkExamAccess(q.examId, schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                const resolvedType = String(questionType || q.questionType).toUpperCase();
                const isPractical = resolvedType === "PRACTICAL";

                if (!isPractical && Array.isArray(options)) {
                    if (options.filter((o: any) => o.isCorrect).length !== 1) {
                        return portalJson(
                            { error: "Objective questions require exactly one correct answer." },
                            { status: 400 }
                        );
                    }
                    const optErr = validateMcqOptionSet(options);
                    if (optErr) return portalJson({ error: optErr }, { status: 400 });
                }

                await enforceDraftOnEdit(q.examId);
                const imgCtx = { schoolId, examId: q.examId };
                const cleanBody =
                    questionBody !== undefined
                        ? await offloadInlineHtmlImages(String(questionBody).trim(), imgCtx)
                        : undefined;
                const cleanOpts =
                    !isPractical && Array.isArray(options)
                        ? await Promise.all(
                            options.map(async (o: any) => ({
                                label: String(o.label),
                                body: await offloadInlineHtmlImages(String(o.body || ""), imgCtx),
                                isCorrect: Boolean(o.isCorrect),
                            }))
                        )
                        : undefined;

                await prisma.$transaction(async (tx) => {
                    await tx.question.update({
                        where: { id: q.id },
                        data: {
                            ...(cleanBody !== undefined ? { body: cleanBody } : {}),
                            questionType: resolvedType,
                            ...(filePrompt !== undefined
                                ? { filePrompt: filePrompt ? String(filePrompt).trim() : null }
                                : {}),
                        },
                    });
                    if (isPractical) {
                        await tx.option.deleteMany({ where: { questionId: q.id } });
                    } else if (cleanOpts) {
                        const existingOpts = await tx.option.findMany({
                            where: { questionId: q.id },
                            select: { id: true, label: true },
                        });
                        const byLabel = new Map(existingOpts.map((o) => [o.label, o.id]));
                        const incomingLabels = new Set(cleanOpts.map((o) => o.label));
                        const staleIds = existingOpts
                            .filter((o) => !incomingLabels.has(o.label))
                            .map((o) => o.id);
                        if (staleIds.length) {
                            await tx.option.deleteMany({ where: { id: { in: staleIds } } });
                        }
                        for (const o of cleanOpts) {
                            const existingId = byLabel.get(o.label);
                            if (existingId) {
                                await tx.option.update({
                                    where: { id: existingId },
                                    data: { body: o.body, isCorrect: o.isCorrect },
                                });
                            } else {
                                await tx.option.create({
                                    data: {
                                        questionId: q.id,
                                        schoolId,
                                        label: o.label,
                                        body: o.body,
                                        isCorrect: o.isCorrect,
                                    },
                                });
                            }
                        }
                    }
                });

                await rebalanceQuestions(q.examId, q.exam.totalScore);
                if (filePrompt && !perm.exam.allowFileUpload) {
                    await prisma.exam.update({
                        where: { id: q.examId },
                        data: { allowFileUpload: true },
                    });
                }
                return portalJson({ success: true });
            }

            case "DELETE_QUESTION": {
                const q = await prisma.question.findFirst({
                    where: { id: String(body?.questionId || ""), exam: { schoolId } },
                    include: { exam: true },
                });
                if (!q) return portalJson({ error: "Question not found" }, { status: 404 });

                const perm = await checkExamAccess(q.examId, schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                await enforceDraftOnEdit(q.examId);
                await prisma.question.delete({ where: { id: q.id } });
                await rebalanceQuestions(q.examId, q.exam.totalScore);
                return portalJson({ success: true });
            }

            case "BULK_IMPORT_QUESTIONS": {
                const { examId, items, mode = "append" } = body || {};
                const perm = await checkExamAccess(String(examId || ""), schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });
                if (!Array.isArray(items) || items.length === 0) {
                    return portalJson({ error: "Provide at least one question to import." }, { status: 400 });
                }

                const resolvedMode: "replace" | "append" = mode === "replace" ? "replace" : "append";
                const examCat = resolveAssessmentCategory(perm.exam);
                const imgCtx = { schoolId, examId: perm.exam.id };

                const prepared: Array<{
                    body: string;
                    questionType: "MCQ" | "PRACTICAL";
                    filePrompt: string | null;
                    options: Array<{ schoolId: string; label: string; body: string; isCorrect: boolean }>;
                }> = [];

                for (let idx = 0; idx < items.length; idx++) {
                    const item = items[idx];
                    const rawBody = String(item?.body || "").trim();
                    if (!rawBody) continue;
                    const qType: "MCQ" | "PRACTICAL" =
                        String(item?.questionType || (examCat === "CBP" ? "PRACTICAL" : "MCQ")).toUpperCase() === "PRACTICAL"
                            ? "PRACTICAL"
                            : "MCQ";
                    const opts: any[] = Array.isArray(item?.options) ? item.options : [];
                    if (qType === "MCQ") {
                        if (opts.filter((o) => o.isCorrect).length !== 1) {
                            return portalJson(
                                { error: `Question ${idx + 1}: must have exactly one correct option.` },
                                { status: 400 }
                            );
                        }
                        const optErr = validateMcqOptionSet(opts);
                        if (optErr) {
                            return portalJson({ error: `Question ${idx + 1}: ${optErr}` }, { status: 400 });
                        }
                    }

                    const [cleanBody, cleanOpts] = await Promise.all([
                        offloadInlineHtmlImages(rawBody, imgCtx),
                        qType === "MCQ"
                            ? Promise.all(
                                opts.map(async (o) => ({
                                    schoolId,
                                    label: String(o.label),
                                    body: await offloadInlineHtmlImages(String(o.body || ""), imgCtx),
                                    isCorrect: Boolean(o.isCorrect),
                                }))
                            )
                            : Promise.resolve([]),
                    ]);

                    prepared.push({
                        body: cleanBody,
                        questionType: qType,
                        filePrompt: item?.filePrompt ? String(item.filePrompt).trim() : null,
                        options: cleanOpts,
                    });
                }

                if (prepared.length === 0) {
                    return portalJson({ error: "No valid questions found in import batch." }, { status: 400 });
                }

                await enforceDraftOnEdit(perm.exam.id);

                await prisma.$transaction(
                    async (tx) => {
                        let startOrder = 1;
                        if (resolvedMode === "replace") {
                            await tx.question.deleteMany({ where: { examId: perm.exam.id } });
                        } else {
                            startOrder = (await tx.question.count({ where: { examId: perm.exam.id } })) + 1;
                        }

                        for (let i = 0; i < prepared.length; i++) {
                            const item = prepared[i]!;
                            await tx.question.create({
                                data: {
                                    examId: perm.exam.id,
                                    schoolId,
                                    body: item.body,
                                    orderIndex: startOrder + i,
                                    scoreValue: 1,
                                    questionType: item.questionType,
                                    filePrompt: item.filePrompt,
                                    ...(item.questionType === "MCQ" && item.options.length > 0
                                        ? { options: { create: item.options } }
                                        : {}),
                                },
                            });
                        }
                    },
                    { timeout: 30000 }
                );

                await rebalanceQuestions(perm.exam.id, perm.exam.totalScore);
                if (prepared.some((p) => Boolean(p.filePrompt)) && !perm.exam.allowFileUpload) {
                    await prisma.exam.update({
                        where: { id: perm.exam.id },
                        data: { allowFileUpload: true },
                    });
                }
                return portalJson({ success: true, importedCount: prepared.length }, { status: 201 });
            }

            case "GRADE_SUBMISSION": {
                const { submissionId, score } = body || {};
                const sub = await prisma.examSubmission.findFirst({
                    where: { id: String(submissionId || ""), schoolId },
                    include: { exam: { select: { id: true, totalScore: true } } },
                });
                if (!sub) return portalJson({ error: "Submission not found" }, { status: 404 });

                const perm = await checkExamAccess(sub.examId, schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                const numScore = Number(score);
                if (!Number.isFinite(numScore) || numScore < 0 || numScore > sub.exam.totalScore) {
                    return portalJson(
                        { error: `Score must be between 0 and ${sub.exam.totalScore}.` },
                        { status: 400 }
                    );
                }
                const pct =
                    sub.exam.totalScore > 0
                        ? parseFloat(((numScore / sub.exam.totalScore) * 100).toFixed(2))
                        : 0;
                const grade = computeLetterGrade(pct);

                const updated = await prisma.examSubmission.update({
                    where: { id: sub.id },
                    data: {
                        score: numScore,
                        percentage: pct,
                        grade,
                        status: "GRADED",
                    },
                });
                return portalJson({ success: true, submission: updated });
            }

            case "REJECT_SUBMISSION": {
                const { submissionId, reason } = body || {};
                const cleanReason = String(reason || "").trim();
                if (!cleanReason) {
                    return portalJson({ error: "Rejection feedback reason is required." }, { status: 400 });
                }
                const sub = await prisma.examSubmission.findFirst({
                    where: { id: String(submissionId || ""), schoolId },
                    select: { id: true, examId: true },
                });
                if (!sub) return portalJson({ error: "Submission not found" }, { status: 404 });

                const perm = await checkExamAccess(sub.examId, schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                const updated = await prisma.examSubmission.update({
                    where: { id: sub.id },
                    data: {
                        rejectionReason: cleanReason,
                        rejectedAt: new Date(),
                        rejectedBy: user.name || user.id,
                        submittedAt: null,
                        score: null,
                        percentage: null,
                        grade: null,
                        status: "IN_PROGRESS",
                    },
                });
                return portalJson({ success: true, submission: updated });
            }

            case "RESET_SUBMISSION": {
                const { submissionId } = body || {};
                const sub = await prisma.examSubmission.findFirst({
                    where: { id: String(submissionId || ""), schoolId },
                    select: { id: true, examId: true },
                });
                if (!sub) return portalJson({ error: "Submission not found" }, { status: 404 });

                const perm = await checkExamAccess(sub.examId, schoolId, user);
                if (!perm.ok) return portalJson({ error: perm.error }, { status: perm.status });

                await prisma.examSubmission.delete({ where: { id: sub.id } });
                return portalJson({ success: true });
            }

            case "BULK_RESET_SUBMISSIONS": {
                const { examId, submissionIds, classArmId, mode } = body || {};
                const normalizedMode = String(mode || "ALL").toUpperCase();
                const validMode: BulkResetMode =
                    normalizedMode === "SELECTED"
                        ? "SELECTED"
                        : normalizedMode === "ARM"
                            ? "ARM"
                            : "ALL";

                const result = await resetExamSubmissionsBulk({
                    examId: String(examId || ""),
                    schoolId,
                    user: { id: user.id, role: user.role },
                    mode: validMode,
                    submissionIds: Array.isArray(submissionIds) ? submissionIds : undefined,
                    classArmId: classArmId ?? null,
                });

                if (!result.ok) {
                    return portalJson({ error: result.error }, { status: result.status });
                }
                return portalJson({
                    success: true,
                    resetCount: result.resetCount,
                    deletedIds: result.deletedIds,
                });
            }

            default:
                return portalJson({ error: `Unsupported CBT action: ${action}` }, { status: 400 });
        }
    } catch (error: any) {
        console.error("[portal/cbt/actions POST] Error:", error);
        return portalJson(
            { error: error?.message || "CBT assessment operation failed" },
            { status: 500 }
        );
    }
}
