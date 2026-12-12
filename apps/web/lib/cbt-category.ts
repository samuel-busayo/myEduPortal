export type AssessmentCategory = "CBT" | "CBP" | "CBE";

export interface AnswerLike {
    question?: { questionType?: string | null } | null;
    questionType?: string | null;
    openAnswer?: string | null;
    fileUploadUrl?: string | null;
    fileUploadName?: string | null;
    hasOpenAnswer?: boolean;
    hasFileUpload?: boolean;
}

export interface CategoryCheckable {
    assessmentType?: string | null;
    allowFileUpload?: boolean | null;
    questions?: { questionType?: string | null }[];
    answers?: AnswerLike[];
}

/**
 * Determines whether an answer record belongs to a Practical (CBP / Part 2 CBE) task,
 * even when `openAnswer` and `fileUploadUrl` blobs are omitted in lightweight list queries.
 */
export function isPracticalAnswerItem(a: AnswerLike): boolean {
    const qType = (a.question?.questionType || a.questionType || "").toUpperCase();
    return (
        qType === "PRACTICAL" ||
        Boolean(a.hasOpenAnswer) ||
        Boolean(a.hasFileUpload) ||
        Boolean(a.openAnswer) ||
        Boolean(a.fileUploadUrl) ||
        Boolean(a.fileUploadName)
    );
}

/**
 * Robustly resolves the assessment category across CBT, CBP, and CBE formats.
 * Supports all assignment variations (ASSIGNMENT, ASSIGNMENT_CBP, ASSIGNMENT_CBE, ASSIGNMENT_CBT)
 * and inspection of practical question contents or lightweight presence flags.
 */
export function resolveAssessmentCategory(item: CategoryCheckable): AssessmentCategory {
    const raw = (item.assessmentType || "").toUpperCase().trim();

    // 1. Explicit CBE
    if (raw.endsWith("_CBE") || raw === "CBE" || raw.includes("COMBINED")) {
        return "CBE";
    }

    const questions = item.questions || [];
    const answers = item.answers || [];

    const hasPracticalQuestion =
        questions.some((q) => (q.questionType || "").toUpperCase() === "PRACTICAL") ||
        answers.some((a) => isPracticalAnswerItem(a));

    const hasObjectiveQuestion =
        questions.some((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL") ||
        answers.some((a) => !isPracticalAnswerItem(a));

    // 2. Hybrid question mix: both practical and objective present
    if (hasPracticalQuestion && hasObjectiveQuestion && !raw.endsWith("_CBP") && raw !== "CBP") {
        return "CBE";
    }

    // 3. Explicit or implicit CBP (Practical)
    if (
        raw.endsWith("_CBP") ||
        raw === "CBP" ||
        raw.includes("CBP") ||
        raw.includes("PRACTICAL") ||
        raw === "ASSIGNMENT" ||
        (raw.startsWith("ASSIGNMENT") && !raw.endsWith("_CBT")) ||
        (item.allowFileUpload && !raw.endsWith("_CBT") && raw !== "CBT") ||
        (hasPracticalQuestion && !hasObjectiveQuestion)
    ) {
        return "CBP";
    }

    // 4. Pure CBT (Objective)
    return "CBT";
}

export function isManualGradingRequired(item: CategoryCheckable): boolean {
    const cat = resolveAssessmentCategory(item);
    return cat === "CBP" || cat === "CBE";
}

// ── CBE Dual-Engine Score Allocation Helpers ───────────────────────────────

export interface CbeScoreConfig {
    cbtScore: number;
    practicalScore: number;
    totalScore: number;
}

const CBE_SCORE_TAG_REGEX =
    /<!--CBE_SCORES:\{"cbt":\s*(\d+(?:\.\d+)?),\s*"practical":\s*(\d+(?:\.\d+)?)\s*\}-->/;

/**
 * Extracts allocated scores for CBE assessments.
 * If not explicitly configured, defaults to a balanced 50/50 split of the total score.
 */
export function extractCbeScores(exam: {
    totalScore?: number | null;
    instructions?: string | null;
}): CbeScoreConfig {
    const total = Number(exam?.totalScore) > 0 ? Number(exam.totalScore) : 100;
    const match = (exam?.instructions || "").match(CBE_SCORE_TAG_REGEX);
    if (match && match[1] !== undefined && match[2] !== undefined) {
        const cbt = parseFloat(match[1]);
        const practical = parseFloat(match[2]);
        if (!isNaN(cbt) && !isNaN(practical) && cbt >= 0 && practical >= 0) {
            return {
                cbtScore: cbt,
                practicalScore: practical,
                totalScore: parseFloat((cbt + practical).toFixed(2)),
            };
        }
    }
    // Default: 50% CBT, 50% Practical
    const half = parseFloat((total / 2).toFixed(2));
    const remainder = parseFloat((total - half).toFixed(2));
    return {
        cbtScore: half,
        practicalScore: remainder,
        totalScore: total,
    };
}

/**
 * Injects or updates the CBE score allocation tag within the assessment instructions string.
 */
export function injectCbeScores(
    instructions: string | null | undefined,
    cbtScore: number,
    practicalScore: number
): string {
    const raw = (instructions || "").replace(CBE_SCORE_TAG_REGEX, "").trim();
    const tag = `<!--CBE_SCORES:{"cbt":${cbtScore},"practical":${practicalScore}}-->`;
    return raw ? `${raw}\n\n${tag}` : tag;
}

/**
 * Strips the internal CBE score configuration tag for student display and plain text rendering.
 */
export function stripCbeConfig(text: string | null | undefined): string {
    if (!text) return "";
    return text.replace(CBE_SCORE_TAG_REGEX, "").trim();
}

// ── Assessment Schedule Window State Helpers ───────────────────────────────

export interface WindowCheckable {
    status?: string | null;
    startAt?: string | Date | null;
    startTime?: string | Date | null;
    endAt?: string | Date | null;
    endTime?: string | Date | null;
}

export type AssessmentWindowPhase = "DRAFT" | "UPCOMING" | "LIVE" | "CLOSED";

export interface AssessmentWindowState {
    phase: AssessmentWindowPhase;
    isDraft: boolean;
    isUpcoming: boolean;
    isLive: boolean;
    isClosed: boolean;
    startMs: number | null;
    endMs: number | null;
}

function toValidEpochMs(value: string | Date | null | undefined): number | null {
    if (!value) return null;
    const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
    return Number.isNaN(ms) ? null : ms;
}

/**
 * Computes an assessment's true lifecycle window state against `now`, ensuring a
 * published/active assessment is never treated as live before its `startAt` time.
 */
export function getAssessmentWindowState(
    item: WindowCheckable,
    now: number = Date.now()
): AssessmentWindowState {
    const status = (item?.status || "PUBLISHED").toUpperCase().trim();
    const startMs = toValidEpochMs(item?.startAt ?? item?.startTime ?? null);
    const endMs = toValidEpochMs(item?.endAt ?? item?.endTime ?? null);

    if (status === "DRAFT") {
        return {
            phase: "DRAFT",
            isDraft: true,
            isUpcoming: false,
            isLive: false,
            isClosed: false,
            startMs,
            endMs,
        };
    }

    if (status === "CLOSED" || (endMs !== null && endMs < now)) {
        return {
            phase: "CLOSED",
            isDraft: false,
            isUpcoming: false,
            isLive: false,
            isClosed: true,
            startMs,
            endMs,
        };
    }

    if (startMs !== null && startMs > now) {
        return {
            phase: "UPCOMING",
            isDraft: false,
            isUpcoming: true,
            isLive: false,
            isClosed: false,
            startMs,
            endMs,
        };
    }

    return {
        phase: "LIVE",
        isDraft: false,
        isUpcoming: false,
        isLive: true,
        isClosed: false,
        startMs,
        endMs,
    };
}
