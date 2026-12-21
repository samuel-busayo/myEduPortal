"use server";

import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireServerAdminScope } from "@/lib/admin-server-auth";
import { assertActiveServerUserSession } from "@/lib/server-session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { resolveAssessmentCategory, extractCbeScores, injectCbeScores, stripCbeConfig } from "@/lib/cbt-category";
import {
    deduplicateOpenAnswerAttachment,
    offloadInlineHtmlImages,
    signEmbeddedCbtMediaUrls,
} from "@/lib/cbt-storage";
import { attachAnswerPresenceFlags, LIGHTWEIGHT_ANSWER_SELECT } from "@/lib/cbt-results-query";
import { resetExamSubmissionsBulk, type BulkResetMode } from "@/lib/cbt-reset";

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function requireAdminOrTeacher() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role === "ADMIN") {
        await requireServerAdminScope(["ACADEMICS_EXAMS"]);
        return user;
    }
    if (user.role !== "TEACHER") redirect("/login");
    await assertActiveServerUserSession(user.id, user.tv);
    return user;
}

async function requireAdmin() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN") redirect("/login");
    await requireServerAdminScope(["ACADEMICS_EXAMS"]);
    return user;
}

async function checkExamPermission(examId: string, user: any) {
    const exam = await (prisma as any).exam.findFirst({
        where: { id: examId, schoolId: user.schoolId },
        include: { 
            _count: { select: { questions: true, submissions: true } },
            subject: { select: { name: true } },
            class: { select: { name: true } }
        },
    });
    if (!exam) return { success: false, error: "Exam not found." };

    if (user.role === "TEACHER" && exam.createdBy !== user.id) {
        const isAssigned = await (prisma as any).teacherSubject.findFirst({
            where: {
                subjectId: exam.subjectId,
                classId: exam.classId,
                teacher: { userId: user.id },
            },
        });
        if (!isAssigned) return { success: false, error: "Unauthorized access to this exam." };
    }
    return { success: true, exam };
}

// â”€â”€â”€ Exam CRUD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function createExam(data: {
    title: string;
    subjectId: string;
    classId: string;
    classArmId?: string | null;
    targetArmIds?: string[];
    totalScore: number;
    duration: number;
    startAt: string;
    endAt: string;
    passMark?: number | null;
    instructions?: string | null;
    shuffleItems?: boolean;
    assessmentType?: string;
    allowFileUpload?: boolean;
    cbtScore?: number;
    practicalScore?: number;
}) {
    const user = await requireAdminOrTeacher();

    // Teachers can only create exams for their assigned subjects
    if (user.role === "TEACHER") {
        const assignments = await (prisma as any).teacherSubject.findMany({
            where: {
                subjectId: data.subjectId,
                classId: data.classId,
                teacher: { userId: user.id },
            },
        });
        
        if (assignments.length === 0) {
            return { success: false, error: "You are not assigned to this subject in this class." };
        }

        // If targeting specific arms, ensure the teacher is assigned to all of them
        if (data.targetArmIds && data.targetArmIds.length > 0) {
            const assignedArmIds = assignments.map((a: any) => a.classArmId).filter(Boolean);
            const unauthorizedArms = data.targetArmIds.filter(id => !assignedArmIds.includes(id));
            if (unauthorizedArms.length > 0) {
                return { success: false, error: "You are not assigned to all selected arms." };
            }
        }
    }

    const assessmentType = data.assessmentType ?? "CBT";
    const isCbe = assessmentType.toUpperCase().includes("CBE");
    let finalInstructions = data.instructions ?? null;
    let finalTotalScore = data.totalScore;

    if (isCbe && data.cbtScore !== undefined && data.practicalScore !== undefined) {
        const cbt = Number(data.cbtScore) || 0;
        const practical = Number(data.practicalScore) || 0;
        finalTotalScore = cbt + practical;
        finalInstructions = injectCbeScores(finalInstructions, cbt, practical);
    }

    try {
        const { cbtScore: _c, practicalScore: _p, ...cleanData } = data;
        const exam = await (prisma as any).exam.create({
            data: {
                ...cleanData,
                totalScore: finalTotalScore,
                instructions: finalInstructions,
                classArmId: data.classArmId ?? (data.targetArmIds && data.targetArmIds.length === 1 ? data.targetArmIds[0] : null),
                targetArmIds: data.targetArmIds ?? [],
                schoolId: user.schoolId,
                createdBy: user.id,
                status: "DRAFT",
                startAt: new Date(data.startAt),
                endAt: new Date(data.endAt),
                shuffleItems: data.shuffleItems ?? false,
                assessmentType,
                allowFileUpload: data.allowFileUpload !== undefined ? Boolean(data.allowFileUpload) : (assessmentType.includes("CBP") || assessmentType.includes("CBE")),
            },
        });
        revalidatePath("/admin/cbt");
        revalidatePath("/teacher/cbt");
        revalidatePath("/student/cbt");
        return { success: true, exam };
    } catch (error: any) {
        console.error("Create Exam Error:", error);
        if (error.code === "P2002") {
            return { success: false, error: "An exam with this title already exists for this subject and class." };
        }
        return { success: false, error: "Failed to create exam." };
    }
}

export async function updateExam(examId: string, data: Partial<{
    title: string;
    totalScore: number;
    duration: number;
    startAt: string;
    endAt: string;
    passMark: number;
    instructions: string;
    status: string;
    classId: string;
    classArmId: string | null;
    targetArmIds: string[];
    shuffleItems: boolean;
    allowFileUpload: boolean;
    cbtScore?: number;
    practicalScore?: number;
}>) {
    const user = await requireAdminOrTeacher();
    const perm = await checkExamPermission(examId, user);
    if (!perm.success) return { success: false, error: perm.error };
    const exam = perm.exam;

    // Security for teachers
    if (user.role === "TEACHER" && exam.createdBy !== user.id) {
        const isAssigned = await (prisma as any).teacherSubject.findFirst({
            where: {
                subjectId: exam.subjectId,
                classId: exam.classId,
                teacher: { userId: user.id },
            },
        });
        if (!isAssigned) return { success: false, error: "Unauthorized access to this exam." };
    }

    // Block editing a closed exam with submissions
    if (exam.status === "CLOSED") {
        const hasSubmissions = await (prisma as any).examSubmission.count({ where: { examId } });
        if (hasSubmissions > 0) return { success: false, error: "Cannot edit a closed exam that has submissions." };
    }

    const rawType = (exam.assessmentType || "CBT").toUpperCase();
    const isCbe = rawType.includes("CBE");
    let finalInstructions = data.instructions;
    let finalTotalScore = data.totalScore;

    if (isCbe && data.cbtScore !== undefined && data.practicalScore !== undefined) {
        const cbt = Number(data.cbtScore) || 0;
        const practical = Number(data.practicalScore) || 0;
        finalTotalScore = cbt + practical;
        const baseInst = data.instructions !== undefined ? data.instructions : exam.instructions;
        finalInstructions = injectCbeScores(baseInst, cbt, practical);
    }

    try {
        await enforceDraftOnEdit(examId);

        const { cbtScore: _c, practicalScore: _p, ...cleanData } = data;
        const updated = await (prisma as any).exam.update({
            where: { id: examId },
            data: {
                ...cleanData,
                ...(finalTotalScore !== undefined && { totalScore: finalTotalScore }),
                ...(finalInstructions !== undefined && { instructions: finalInstructions }),
                ...(data.startAt && { startAt: new Date(data.startAt) }),
                ...(data.endAt && { endAt: new Date(data.endAt) }),
                ...(data.classId && { classId: data.classId }),
                ...(data.classArmId !== undefined && { classArmId: data.classArmId }),
                ...(data.targetArmIds && { 
                    targetArmIds: data.targetArmIds,
                    classArmId: data.targetArmIds.length === 1 ? data.targetArmIds[0] : null
                }),
                ...(data.allowFileUpload !== undefined && { allowFileUpload: Boolean(data.allowFileUpload) }),
            },
        });

        // If the allocated score or CBE category scores changed, rebalance all question scoreValues
        if (finalTotalScore !== undefined || (isCbe && data.cbtScore !== undefined && data.practicalScore !== undefined)) {
            await rebalanceQuestionScores(examId, finalTotalScore ?? exam.totalScore);
        }

        revalidatePath(`/admin/cbt/${examId}`);
        revalidatePath(`/teacher/cbt/${examId}`);
        revalidatePath("/admin/cbt");
        revalidatePath("/teacher/cbt");
        revalidatePath("/student/cbt");
        return { success: true, exam: updated };
    } catch (error) {
        console.error("Update Exam Error:", error);
        return { success: false, error: "Failed to update exam." };
    }
}

export async function togglePublishExam(examId: string, publish: boolean) {
    const user = await requireAdminOrTeacher();
    const perm = await checkExamPermission(examId, user);
    if (!perm.success) return { success: false, error: perm.error };
    const exam = perm.exam;

    if (user.role === "TEACHER" && exam.createdBy !== user.id) {
        const isAssigned = await (prisma as any).teacherSubject.findFirst({
            where: {
                subjectId: exam.subjectId,
                classId: exam.classId,
                teacher: { userId: user.id },
            },
        });
        if (!isAssigned) return { success: false, error: "Unauthorized." };
    }
    
    if (publish && exam._count.questions === 0) {
        return { success: false, error: "Exam must have at least one question before publishing." };
    }

    try {
        await (prisma as any).exam.update({
            where: { id: examId },
            data: { status: publish ? "PUBLISHED" : "DRAFT" },
        });
        revalidatePath("/admin/cbt");
        revalidatePath("/teacher/cbt");
        revalidatePath("/student/cbt");
        revalidatePath(`/admin/cbt/${examId}`);
        revalidatePath(`/teacher/cbt/${examId}`);
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to toggle publish status." };
    }
}

export async function deleteExam(examId: string) {
    const user = await requireAdminOrTeacher();
    const perm = await checkExamPermission(examId, user);
    if (!perm.success) return { success: false, error: perm.error };
    const exam = perm.exam;

    if (user.role === "TEACHER" && exam.createdBy !== user.id) {
        return { success: false, error: "Only the exam creator or an admin can delete this exam." };
    }

    const submissionCount = await (prisma as any).examSubmission.count({ where: { examId } });
    if (submissionCount > 0) return { success: false, error: "Cannot delete an exam that already has student submissions." };

    try {
        await (prisma as any).exam.delete({ where: { id: examId } });
        revalidatePath("/admin/cbt");
        revalidatePath("/teacher/cbt");
        revalidatePath("/student/cbt");
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to delete exam." };
    }
}

export async function getExamResults(examId: string) {
    const user = await requireAdminOrTeacher();
    const perm = await checkExamPermission(examId, user);
    if (!perm.success) return { success: false, error: perm.error };
    const exam = perm.exam;

    const rawSubmissions = await (prisma as any).examSubmission.findMany({
        where: { examId, syncStatus: "SYNCED" },
        include: {
            student: { select: { firstName: true, lastName: true, admissionNumber: true } },
            answers: {
                select: LIGHTWEIGHT_ANSWER_SELECT,
                orderBy: { question: { orderIndex: "asc" } },
            },
        },
        orderBy: { score: "desc" },
    });
    const submissions = await attachAnswerPresenceFlags(rawSubmissions);

    const stats = {
        total: submissions.length,
        passed: submissions.filter((s: any) => s.percentage >= (exam.passMark || 50)).length,
        avgScore: submissions.length
            ? submissions.reduce((acc: number, s: any) => acc + (s.score || 0), 0) / submissions.length
            : 0,
        highestScore: submissions.length ? Math.max(...submissions.map((s: any) => s.score ?? 0)) : 0,
        lowestScore: submissions.length
            ? Math.min(...submissions.filter((s: any) => s.score != null).map((s: any) => s.score as number))
            : 0,
    };

    return { success: true, submissions, stats, exam };
}

// â”€â”€â”€ Question Management â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Server-side guard so a multiple-choice question can never be stored with an incomplete
 * option set (missing/empty/duplicate labels or a gap such as A, B, D).
 */
function validateMcqOptionSet(options: { label: string; body: string }[]): string | null {
    if (options.length < 2) return "A multiple-choice question needs at least 2 options.";

    const labels = options.map((o) => o.label);
    if (new Set(labels).size !== labels.length) return "Option labels must be unique.";

    for (const opt of options) {
        const hasImage = /<img\b/i.test(opt.body || "");
        const text = (opt.body || "").replace(/<[^>]*>?/gm, "").trim();
        if (!text && !hasImage) return `Option ${opt.label} cannot be empty.`;
    }

    const indexes = labels.map((l) => "ABCD".indexOf(l));
    if (indexes.some((i) => i < 0)) return "Option labels must be A, B, C or D.";
    const sorted = [...indexes].sort((a, b) => a - b);
    if (sorted.some((value, i) => value !== i)) {
        return "Options must be consecutive starting from A (for example A-B-C-D). Open the question with Edit and fill the missing option.";
    }
    return null;
}

export async function saveQuestion(data: {
    examId: string;
    body: string;
    imageUrl?: string | null;
    orderIndex: number;
    options?: { label: string; body: string; isCorrect: boolean; imageUrl?: string | null }[];
    questionType?: string;
    filePrompt?: string | null;
}) {
    const user = await requireAdminOrTeacher();
    const perm = await checkExamPermission(data.examId, user);
    if (!perm.success) return { success: false, error: perm.error };
    const exam = perm.exam;

    const examCat = resolveAssessmentCategory({ assessmentType: exam.assessmentType, allowFileUpload: exam.allowFileUpload });
    const resolvedQuestionType = data.questionType || (examCat === "CBP" ? "PRACTICAL" : "MCQ");
    const isPractical = resolvedQuestionType === "PRACTICAL";

    if (!isPractical) {
        const correctCount = (data.options ?? []).filter(o => o.isCorrect).length;
        if (correctCount !== 1) return { success: false, error: "Each question must have exactly one correct answer." };
        const optionSetError = validateMcqOptionSet(data.options ?? []);
        if (optionSetError) return { success: false, error: optionSetError };
    }

    // Recalculate scoreValue = totalScore / (numberOfQuestions + 1)
    const newQuestionCount = exam._count.questions + 1;
    const scoreValue = parseFloat((exam.totalScore / newQuestionCount).toFixed(4));

    try {
        await enforceDraftOnEdit(data.examId);

        const imgCtx = { schoolId: exam.schoolId || user.schoolId, examId: data.examId };
        const [cleanBody, cleanOptions] = await Promise.all([
            offloadInlineHtmlImages(data.body, imgCtx),
            Promise.all(
                (data.options ?? []).map(async (opt) => ({
                    ...opt,
                    body: await offloadInlineHtmlImages(opt.body, imgCtx),
                }))
            ),
        ]);

        const question = await (prisma as any).question.create({
            data: {
                examId: data.examId,
                schoolId: imgCtx.schoolId,
                body: cleanBody,
                imageUrl: data.imageUrl ?? null,
                orderIndex: data.orderIndex,
                scoreValue,
                questionType: resolvedQuestionType,
                filePrompt: data.filePrompt ?? null,
                ...(!isPractical && cleanOptions.length > 0 ? {
                    options: {
                        create: cleanOptions.map(opt => ({
                            schoolId: imgCtx.schoolId,
                            label: opt.label,
                            body: opt.body,
                            isCorrect: opt.isCorrect,
                            imageUrl: opt.imageUrl ?? null,
                        })),
                    },
                } : {}),
            },
            include: { options: true },
        });

        // If question requires file upload, ensure parent exam has allowFileUpload set to true
        if (data.filePrompt && data.filePrompt.trim() && !exam.allowFileUpload) {
            await (prisma as any).exam.update({
                where: { id: data.examId },
                data: { allowFileUpload: true },
            });
        }

        // Recalculate all question scores to stay balanced
        await rebalanceQuestionScores(data.examId, exam.totalScore);

        revalidatePath(`/admin/cbt/${data.examId}`);
        revalidatePath(`/teacher/cbt/${data.examId}`);
        return { success: true, question };
    } catch (error) {
        console.error("Save Question Error:", error);
        return { success: false, error: "Failed to save question." };
    }
}

export async function updateQuestion(questionId: string, data: {
    body?: string;
    imageUrl?: string | null;
    orderIndex?: number;
    options?: { id?: string; label: string; body: string; isCorrect: boolean; imageUrl?: string | null }[];
    questionType?: string;
    filePrompt?: string | null;
}) {
    const user = await requireAdminOrTeacher();
    const question = await (prisma as any).question.findFirst({
        where: { id: questionId, exam: { schoolId: user.schoolId } },
        include: { exam: true },
    });
    if (!question) return { success: false, error: "Question not found." };
    
    // Check permission on the parent exam
    const perm = await checkExamPermission(question.examId, user);
    if (!perm.success) return { success: false, error: perm.error };

    const isPractical = (data.questionType ?? question.questionType) === "PRACTICAL";

    if (!isPractical && data.options) {
        const correctCount = (data.options ?? []).filter(o => o.isCorrect).length;
        if (correctCount !== 1) return { success: false, error: "Each question must have exactly one correct answer." };
        const optionSetError = validateMcqOptionSet(data.options ?? []);
        if (optionSetError) return { success: false, error: optionSetError };
    }

    try {
        await enforceDraftOnEdit(question.examId);

        const imgCtx = {
            schoolId: question.exam?.schoolId || user.schoolId,
            examId: question.examId,
        };
        const [cleanBody, cleanOptions] = await Promise.all([
            data.body ? offloadInlineHtmlImages(data.body, imgCtx) : Promise.resolve(undefined),
            data.options
                ? Promise.all(
                      data.options.map(async (opt) => ({
                          ...opt,
                          body: await offloadInlineHtmlImages(opt.body, imgCtx),
                      }))
                  )
                : Promise.resolve(undefined),
        ]);

        // Question + options change atomically: a failure can never leave a question
        // with only some of its options (previously deleteMany + createMany ran separately).
        await (prisma as any).$transaction(async (tx: any) => {
            await tx.question.update({
                where: { id: questionId },
                data: {
                    ...(cleanBody !== undefined && { body: cleanBody }),
                    ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
                    ...(data.orderIndex !== undefined && { orderIndex: data.orderIndex }),
                    ...(data.questionType && { questionType: data.questionType }),
                    ...(data.filePrompt !== undefined && { filePrompt: data.filePrompt }),
                },
            });

            if (data.filePrompt && data.filePrompt.trim() && !question.exam?.allowFileUpload) {
                await tx.exam.update({
                    where: { id: question.examId },
                    data: { allowFileUpload: true },
                });
            }

            if (isPractical) {
                await tx.option.deleteMany({ where: { questionId } });
            } else if (cleanOptions) {
                // Update options in place by label so option IDs (referenced by cached CBT
                // papers and saved answers) stay stable; only add/remove what actually changed.
                const existingOptions: { id: string; label: string }[] = await tx.option.findMany({
                    where: { questionId },
                    select: { id: true, label: true },
                });
                const existingIdByLabel = new Map<string, string>(
                    existingOptions.map((o): [string, string] => [o.label, o.id])
                );
                const incomingLabels = new Set(cleanOptions.map((o) => o.label));
                const staleIds = existingOptions
                    .filter((o) => !incomingLabels.has(o.label))
                    .map((o) => o.id);
                if (staleIds.length > 0) {
                    await tx.option.deleteMany({ where: { id: { in: staleIds } } });
                }

                for (const opt of cleanOptions) {
                    const payload = {
                        body: opt.body,
                        isCorrect: opt.isCorrect,
                        imageUrl: opt.imageUrl ?? null,
                    };
                    const existingId = existingIdByLabel.get(opt.label);
                    if (existingId) {
                        await tx.option.update({ where: { id: existingId }, data: payload });
                    } else {
                        await tx.option.create({
                            data: {
                                questionId,
                                schoolId: question.exam?.schoolId || user.schoolId,
                                label: opt.label,
                                ...payload,
                            },
                        });
                    }
                }
            }
        }, { timeout: 20000 });

        revalidatePath(`/admin/cbt/${question.examId}`);
        revalidatePath(`/teacher/cbt/${question.examId}`);
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to update question." };
    }
}

export async function deleteQuestion(questionId: string) {
    const user = await requireAdminOrTeacher();
    const question = await (prisma as any).question.findFirst({
        where: { id: questionId, exam: { schoolId: user.schoolId } },
        include: { exam: true },
    });
    if (!question) return { success: false, error: "Question not found." };

    const perm = await checkExamPermission(question.examId, user);
    if (!perm.success) return { success: false, error: perm.error };

    try {
        await enforceDraftOnEdit(question.examId);

        await (prisma as any).question.delete({ where: { id: questionId } });
        await rebalanceQuestionScores(question.examId, question.exam.totalScore);
        revalidatePath(`/admin/cbt/${question.examId}`);
        revalidatePath(`/teacher/cbt/${question.examId}`);
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to delete question." };
    }
}

export async function reorderQuestions(examId: string, orderedIds: string[]) {
    const user = await requireAdminOrTeacher();
    const perm = await checkExamPermission(examId, user);
    if (!perm.success) return { success: false, error: perm.error };
    try {
        await enforceDraftOnEdit(examId);

        await (prisma as any).$transaction(
            orderedIds.map((id, index) =>
                (prisma as any).question.update({
                    where: { id },
                    data: { orderIndex: index + 1 },
                })
            )
        );
        revalidatePath(`/admin/cbt/${examId}`);
        revalidatePath(`/teacher/cbt/${examId}`);
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to reorder questions." };
    }
}

// â”€â”€â”€ Bulk Upload (parsing handled separately in lib/cbt-parser.ts) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function bulkCreateQuestions(
    examId: string,
    questions: {
        body: string;
        options?: { label: string; body: string; isCorrect: boolean }[];
        questionType?: string;
        filePrompt?: string | null;
    }[],
    mode: "replace" | "append" = "replace"
) {
    const user = await requireAdminOrTeacher();
    const perm = await checkExamPermission(examId, user);
    if (!perm.success) return { success: false, error: perm.error };
    const exam = perm.exam;
    if (questions.length === 0) return { success: false, error: "No valid questions provided." };
    for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q || (q.questionType || "MCQ") === "PRACTICAL" || !q.options || q.options.length === 0) continue;
        const optionSetError = validateMcqOptionSet(q.options);
        if (optionSetError) {
            return { success: false, error: `Question ${i + 1}: ${optionSetError}` };
        }
    }
    const examCat = resolveAssessmentCategory({ assessmentType: exam.assessmentType, allowFileUpload: exam.allowFileUpload });

    try {
        await enforceDraftOnEdit(examId);

        const imgCtx = { schoolId: exam.schoolId || user.schoolId, examId };
        const cleanedQuestions = await Promise.all(
            questions.map(async (q) => {
                if (!q) return q;
                const [cleanBody, cleanOpts] = await Promise.all([
                    offloadInlineHtmlImages(q.body, imgCtx),
                    q.options
                        ? Promise.all(
                              q.options.map(async (opt) => ({
                                  ...opt,
                                  body: await offloadInlineHtmlImages(opt.body, imgCtx),
                              }))
                          )
                        : Promise.resolve(undefined),
                ]);
                return {
                    ...q,
                    body: cleanBody,
                    options: cleanOpts,
                };
            })
        );

        await (prisma as any).$transaction(async (tx: any) => {
            let startOrderIndex = 1;
            if (mode === "replace") {
                await tx.question.deleteMany({ where: { examId } });
            } else {
                const count = await tx.question.count({ where: { examId } });
                startOrderIndex = count + 1;
            }

            for (let i = 0; i < cleanedQuestions.length; i++) {
                const q = cleanedQuestions[i];
                if (!q) continue;

                const resolvedQuestionType = q.questionType || (examCat === "CBP" ? "PRACTICAL" : "MCQ");
                const isPractical = resolvedQuestionType === "PRACTICAL";

                await tx.question.create({
                    data: {
                        examId,
                        schoolId: imgCtx.schoolId,
                        body: q.body,
                        orderIndex: startOrderIndex + i,
                        scoreValue: 1, // Will be rebalanced after loop
                        questionType: resolvedQuestionType,
                        filePrompt: q.filePrompt ?? null,
                        ...(!isPractical && q.options && q.options.length > 0 ? {
                            options: {
                                create: q.options.map((opt: { label: string; body: string; isCorrect: boolean }) => ({
                                    schoolId: imgCtx.schoolId,
                                    label: opt.label,
                                    body: opt.body,
                                    isCorrect: opt.isCorrect,
                                })),
                            },
                        } : {}),
                    },
                });
            }
        }, {
            timeout: 30000 // Increased timeout for bulk operations
        });

        // Rebalance scores across all questions in the exam
        await rebalanceQuestionScores(examId, exam.totalScore);

        revalidatePath(`/admin/cbt/${examId}`);
        revalidatePath(`/teacher/cbt/${examId}`);
        return { success: true, count: questions.length };
    } catch (error) {
        console.error("Bulk Create Questions Error:", error);
        return { success: false, error: "Failed to bulk create questions." };
    }
}

// â”€â”€â”€ Internal Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function rebalanceQuestionScores(examId: string, totalScore: number) {
    const exam = await (prisma as any).exam.findUnique({
        where: { id: examId },
        select: {
            assessmentType: true,
            allowFileUpload: true,
            instructions: true,
            totalScore: true,
            questions: { select: { id: true, questionType: true } }
        }
    });
    if (!exam || !exam.questions || exam.questions.length === 0) return;

    const examCat = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions: exam.questions
    });

    if (examCat === "CBE") {
        const config = extractCbeScores({ totalScore: totalScore ?? exam.totalScore, instructions: exam.instructions });
        const mcqQuestions = exam.questions.filter((q: any) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL");
        const practicalQuestions = exam.questions.filter((q: any) => (q.questionType || "").toUpperCase() === "PRACTICAL");

        const updatePromises: Promise<any>[] = [];
        if (mcqQuestions.length > 0) {
            const mcqScoreVal = parseFloat((config.cbtScore / mcqQuestions.length).toFixed(4));
            updatePromises.push(
                (prisma as any).question.updateMany({
                    where: { examId, questionType: { not: "PRACTICAL" } },
                    data: { scoreValue: mcqScoreVal }
                })
            );
        }
        if (practicalQuestions.length > 0) {
            const practicalScoreVal = parseFloat((config.practicalScore / practicalQuestions.length).toFixed(4));
            updatePromises.push(
                (prisma as any).question.updateMany({
                    where: { examId, questionType: "PRACTICAL" },
                    data: { scoreValue: practicalScoreVal }
                })
            );
        }

        if (updatePromises.length > 0) {
            await Promise.all(updatePromises);
        }
        return;
    }

    const scoreValue = parseFloat((totalScore / exam.questions.length).toFixed(4));
    // High-performance single batch update instead of 50-100 sequential updates inside an interactive transaction
    await (prisma as any).question.updateMany({
        where: { examId },
        data: { scoreValue }
    });
}

async function enforceDraftOnEdit(examId: string) {
    // Single atomic update without redundant findUnique query
    await (prisma as any).exam.updateMany({
        where: { id: examId, status: "PUBLISHED" },
        data: { status: "DRAFT" }
    });
}

export async function resetStudentAttempt(submissionId: string) {
    const user = await requireAdminOrTeacher();
    try {
        // Enforce secure scope: get the submission and its exam
        const submission = await (prisma as any).examSubmission.findUnique({
            where: { id: submissionId },
            include: { exam: true }
        });

        if (!submission) return { success: false, error: "Submission not found." };
        if (submission.exam.schoolId !== user.schoolId) return { success: false, error: "Unauthorized access." };

        // Deleting the submission cascades answers in Prisma automatically if configured,
        // but explicitly deleting the submission deletes it anyway.
        await (prisma as any).examSubmission.delete({
            where: { id: submissionId }
        });

        revalidatePath(`/admin/cbt/${submission.examId}/results`);
        revalidatePath(`/teacher/cbt/${submission.examId}/results`);
        revalidatePath(`/student/cbt`);
        
        return { success: true };
    } catch (error) {
        console.error("Reset Attempt Error:", error);
        return { success: false, error: "Failed to reset attempt." };
    }
}

export async function resetBulkAttempts(data: {
    examId: string;
    mode: BulkResetMode;
    submissionIds?: string[];
    classArmId?: string | null;
}) {
    const user = await requireAdminOrTeacher();
    try {
        const result = await resetExamSubmissionsBulk({
            examId: data.examId,
            schoolId: user.schoolId,
            user: { id: user.id, role: user.role },
            mode: data.mode,
            submissionIds: data.submissionIds,
            classArmId: data.classArmId,
        });

        if (!result.ok) {
            return { success: false as const, error: result.error };
        }

        revalidatePath(`/admin/cbt/${result.examId}/results`);
        revalidatePath(`/teacher/cbt/${result.examId}/results`);
        revalidatePath(`/admin/cbt`);
        revalidatePath(`/teacher/cbt`);
        revalidatePath(`/student/cbt`);
        revalidatePath(`/student`);

        return {
            success: true as const,
            resetCount: result.resetCount,
            deletedIds: result.deletedIds,
        };
    } catch (error) {
        console.error("Bulk Reset Attempts Error:", error);
        return { success: false as const, error: "Failed to bulk reset attempts." };
    }
}

export async function gradeExamSubmission(data: {
    submissionId: string;
    score: number;
    questionScores?: { questionId: string; isCorrect: boolean }[];
}) {
    const user = await requireAdminOrTeacher();
    try {
        const submission = await (prisma as any).examSubmission.findUnique({
            where: { id: data.submissionId },
            include: {
                exam: {
                    include: {
                        questions: { select: { questionType: true } },
                    },
                },
            },
        });

        if (!submission) return { success: false, error: "Submission not found." };
        if (submission.exam.schoolId !== user.schoolId) return { success: false, error: "Unauthorized access." };

        const examCat = resolveAssessmentCategory({
            assessmentType: submission.exam.assessmentType,
            allowFileUpload: submission.exam.allowFileUpload,
            questions: submission.exam.questions,
        });
        const hasManualGrading = examCat === "CBP" || examCat === "CBE";
        if (!hasManualGrading) {
            return { success: false, error: "CBT category assessments are automatically graded and do not support manual grading." };
        }

        const totalScore = Math.max(0, Math.min(data.score, submission.exam.totalScore));
        const percentage = parseFloat(((totalScore / submission.exam.totalScore) * 100).toFixed(2));

        function calculateGrade(pct: number): string {
            if (pct >= 75) return "A";
            if (pct >= 65) return "B";
            if (pct >= 55) return "C";
            if (pct >= 45) return "D";
            if (pct >= 40) return "E";
            return "F";
        }
        const grade = calculateGrade(percentage);

        await (prisma as any).$transaction(async (tx: any) => {
            await tx.examSubmission.update({
                where: { id: data.submissionId },
                data: {
                    score: totalScore,
                    percentage,
                    grade,
                    status: "GRADED",
                },
            });

            if (data.questionScores && data.questionScores.length > 0) {
                for (const qs of data.questionScores) {
                    await tx.examAnswer.updateMany({
                        where: { submissionId: data.submissionId, questionId: qs.questionId },
                        data: { isCorrect: qs.isCorrect },
                    });
                }
            }
        });

        revalidatePath(`/admin/cbt/${submission.examId}/results`);
        revalidatePath(`/teacher/cbt/${submission.examId}/results`);
        revalidatePath(`/student/cbt`);
        revalidatePath(`/student`);

        return { success: true, score: totalScore, percentage, grade };
    } catch (error) {
        console.error("Grade Exam Submission Error:", error);
        return { success: false, error: "Failed to save grade." };
    }
}

export async function rejectPracticalSubmission(data: {
    submissionId: string;
    reason: string;
}) {
    const user = await requireAdminOrTeacher();
    try {
        if (!data.reason || !data.reason.trim()) {
            return { success: false, error: "Rejection reason is required." };
        }

        const submission = await (prisma as any).examSubmission.findUnique({
            where: { id: data.submissionId },
            include: {
                exam: {
                    include: {
                        questions: { select: { questionType: true } },
                    },
                },
                student: true,
            },
        });

        if (!submission) return { success: false, error: "Submission not found." };
        if (submission.exam.schoolId !== user.schoolId) return { success: false, error: "Unauthorized access." };

        const examCat = resolveAssessmentCategory({
            assessmentType: submission.exam.assessmentType,
            allowFileUpload: submission.exam.allowFileUpload,
            questions: submission.exam.questions,
        });
        const isCbe = examCat === "CBE";
        const isCbp = examCat === "CBP";
        if (!isCbp && !isCbe) {
            return { success: false, error: "Only practical (CBP) or combined (CBE) submissions can be rejected for retake." };
        }

        const trimmedReason = data.reason.trim();
        const rejectedByName = user.name || (user.role === "TEACHER" ? "Subject Teacher" : "Examiner");

        // Transaction:
        // 1. Delete previous answers so the student can start fresh
        // 2. Reset submission status, clear score and submittedAt, set rejection fields
        await (prisma as any).$transaction(async (tx: any) => {
            await tx.examAnswer.deleteMany({
                where: { submissionId: data.submissionId },
            });

            await tx.examSubmission.update({
                where: { id: data.submissionId },
                data: {
                    submittedAt: null,
                    score: null,
                    percentage: null,
                    grade: null,
                    status: "IN_PROGRESS",
                    syncStatus: "PENDING",
                    rejectionReason: trimmedReason,
                    rejectedAt: new Date(),
                    rejectedBy: rejectedByName,
                },
            });
        });

        revalidatePath(`/admin/cbt/${submission.examId}/results`);
        revalidatePath(`/teacher/cbt/${submission.examId}/results`);
        revalidatePath(`/student/cbt`);
        revalidatePath(`/student`);

        return {
            success: true,
            submissionId: data.submissionId,
            reason: trimmedReason,
            rejectedAt: new Date().toISOString(),
            rejectedBy: rejectedByName,
        };
    } catch (error) {
        console.error("Reject Practical Submission Error:", error);
        return { success: false, error: "Failed to reject submission for retake." };
    }
}

/**
 * Fetches full practical + objective script details for ONE student submission on demand,
 * replacing any inline Base64 attachments with streaming download URLs (`/api/cbt/answers/[id]/download`).
 */
export async function getSubmissionScriptDetail(submissionId: string) {
    const session = await getServerSession(authOptions);
    if (!session?.user) return { success: false, error: "Unauthorized" };
    const user = session.user as { id?: string; role?: string; schoolId?: string | null; tv?: number };
    if (user.id) {
        await assertActiveServerUserSession(user.id, user.tv);
    }

    try {
        const submission = await prisma.examSubmission.findUnique({
            where: { id: submissionId },
            select: {
                id: true,
                examId: true,
                schoolId: true,
                studentId: true,
                school: { select: { groupId: true } },
                answers: {
                    select: {
                        id: true,
                        questionId: true,
                        selectedOptionId: true,
                        isCorrect: true,
                        openAnswer: true,
                        fileUploadUrl: true,
                        fileUploadName: true,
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
                            select: {
                                id: true,
                                label: true,
                                body: true,
                            },
                        },
                    },
                    orderBy: { question: { orderIndex: "asc" } },
                },
            },
        });

        if (!submission) {
            return { success: false, error: "Submission not found." };
        }

        let authorized = false;
        if (user.role === "SUPERADMIN") {
            authorized = true;
        } else if (user.role === "ADMIN" || user.role === "TEACHER" || user.role === "CLASS_TEACHER") {
            authorized = Boolean(user.schoolId && user.schoolId === submission.schoolId);
        } else if (user.role === "DIRECTOR" && user.id) {
            const director = await prisma.directorProfile.findUnique({
                where: { userId: user.id },
                select: { groupId: true },
            });
            authorized = Boolean(
                director?.groupId && director.groupId === submission.school?.groupId
            );
        } else if (user.role === "STUDENT" && user.id) {
            const student = await prisma.studentProfile.findUnique({
                where: { userId: user.id },
                select: { id: true },
            });
            authorized = student?.id === submission.studentId;
        }

        if (!authorized) {
            return { success: false, error: "Forbidden." };
        }

        const sanitizedAnswers = await Promise.all(
            submission.answers.map(async (ans) => {
                const dedup = deduplicateOpenAnswerAttachment(ans.openAnswer);
                const hasAttachment = Boolean(
                    ans.fileUploadUrl || dedup.extractedDataUrl || ans.fileUploadName
                );
                const fileName =
                    ans.fileUploadName || dedup.extractedFileName || (hasAttachment ? "practical-attachment" : null);
                const downloadRoute = hasAttachment ? `/api/cbt/answers/${ans.id}/download` : null;

                const cleanedWithDownload = deduplicateOpenAnswerAttachment(
                    dedup.cleanedOpenAnswer,
                    downloadRoute
                );
                const resolvedOpenAnswer = await signEmbeddedCbtMediaUrls(
                    cleanedWithDownload.cleanedOpenAnswer
                );

                return {
                    id: ans.id,
                    questionId: ans.questionId,
                    selectedOptionId: ans.selectedOptionId,
                    isCorrect: ans.isCorrect,
                    openAnswer: resolvedOpenAnswer,
                    fileUploadUrl: downloadRoute,
                    fileUploadName: fileName,
                    hasOpenAnswer: Boolean(resolvedOpenAnswer),
                    hasFileUpload: hasAttachment,
                    question: ans.question,
                    selectedOption: ans.selectedOption,
                };
            })
        );

        return {
            success: true,
            submissionId: submission.id,
            answers: sanitizedAnswers,
        };
    } catch (error) {
        console.error("getSubmissionScriptDetail Error:", error);
        return { success: false, error: "Failed to load candidate script." };
    }
}

