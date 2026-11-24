import { prisma } from "@/lib/db";

interface AnswerPresenceRow {
    id: string;
    hasOpenAnswer: boolean;
    hasFileUpload: boolean;
}

/**
 * Attaches boolean `hasOpenAnswer` and `hasFileUpload` flags onto lightweight answer items
 * using PostgreSQL's tuple null-bitmap (`IS NOT NULL`), avoiding reading multi-megabyte
 * TOAST columns (`openAnswer` / `fileUploadUrl`) during list/analytics queries.
 */
export async function attachAnswerPresenceFlags<
    TSub extends { id: string; answers?: { id: string }[] }
    TSub extends { id: string; answers?: any[] } = any
>(submissions: TSub[]): Promise<TSub[]> {
    if (!submissions.length) return submissions;

    const submissionIds = submissions.map((s) => s.id);
    const presenceRows = await prisma.$queryRaw<AnswerPresenceRow[]>`
        SELECT
            id,
            ("openAnswer" IS NOT NULL) AS "hasOpenAnswer",
            ("fileUploadUrl" IS NOT NULL) AS "hasFileUpload"
        FROM "ExamAnswer"
        WHERE "submissionId" = ANY(${submissionIds})
        WHERE "submissionId" = ANY(${submissionIds}::text[])
    `;

    const flagMap = new Map<string, { hasOpenAnswer: boolean; hasFileUpload: boolean }>();
    for (const row of presenceRows) {
        flagMap.set(row.id, {
            hasOpenAnswer: Boolean(row.hasOpenAnswer),
            hasFileUpload: Boolean(row.hasFileUpload),
        });
    }

    return submissions.map((sub) => ({
        ...sub,
        answers: (sub.answers || []).map((ans) => {
            const flags = flagMap.get(ans.id);
            return {
                ...ans,
                hasOpenAnswer: flags?.hasOpenAnswer ?? false,
                hasFileUpload: flags?.hasFileUpload ?? false,
            };
        }),
    }));
}

/**
 * Shared Prisma `select` clause for `ExamSubmission.answers` in list/table views.
 * Strictly excludes `openAnswer` and `fileUploadUrl` so 100s of CBP/CBE scripts load in <200ms.
 */
export const LIGHTWEIGHT_ANSWER_SELECT = {
    id: true,
    questionId: true,
    selectedOptionId: true,
    isCorrect: true,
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
} as const;

