export interface CommentTemplateCandidate {
    id: string;
    content: string;
    minPercentage?: number | null;
    maxPercentage?: number | null;
    isActive: boolean;
}

export interface CommentCategoryWithTemplates {
    id: string;
    name: string;
    commenterName?: string | null;
    signatureUrl?: string | null;
    randomSeed?: number | null;
    isActive: boolean;
    templates: CommentTemplateCandidate[];
}

export interface ResolvedManagementComment {
    name: string;
    commenterName: string | null;
    signatureUrl: string | null;
    content: string | null;
}

export const MAX_COMMENT_WORDS = 20;

export function countWords(text: string): number {
    return text.trim().split(/\s+/).filter(Boolean).length;
}

export function validateCommentContent(
    rawContent: string
): { ok: true; content: string } | { ok: false; error: string } {
    const content = String(rawContent || "").trim();
    if (!content) {
        return { ok: false, error: "Remark content cannot be empty." };
    }
    const words = countWords(content);
    if (words > MAX_COMMENT_WORDS) {
        return {
            ok: false,
            error: `Comment cannot exceed ${MAX_COMMENT_WORDS} words (currently ${words}).`,
        };
    }
    return { ok: true, content };
}

export function normalizePercentageRange(
    minInput: unknown,
    maxInput: unknown
):
    | { ok: true; minPercentage: number | null; maxPercentage: number | null }
    | { ok: false; error: string } {
    const minBlank =
        minInput === null || minInput === undefined || String(minInput).trim() === "";
    const maxBlank =
        maxInput === null || maxInput === undefined || String(maxInput).trim() === "";

    if (minBlank && maxBlank) {
        return { ok: true, minPercentage: null, maxPercentage: null };
    }
    if (minBlank || maxBlank) {
        return {
            ok: false,
            error: "Provide both minimum and maximum percentage bounds, or leave both blank for General Fallback.",
        };
    }

    const minVal = Number(minInput);
    const maxVal = Number(maxInput);
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
        return { ok: false, error: "Percentage range bounds must be valid numbers." };
    }
    if (minVal < 0 || maxVal > 100 || minVal > maxVal) {
        return {
            ok: false,
            error: "Percentage range must stay within 0% to 100% with Min <= Max.",
        };
    }

    return {
        ok: true,
        minPercentage: Math.round(minVal * 10) / 10,
        maxPercentage: Math.round(maxVal * 10) / 10,
    };
}

function hashSeed(input: string): number {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

/**
 * Finds all active comment templates matching a student's percentage.
 * Priority:
 * 1. Exact percentage match within `[minPercentage, maxPercentage]`.
 * 2. Rounded integer fallback (`Math.round(percentage)`) when integer bands leave a `<1%` decimal gap (e.g. `89.6%`).
 * 3. Tightest overlapping span (`max - min`), then highest `minPercentage`.
 * 4. Active general fallback comments (`minPercentage === null && maxPercentage === null`).
 */
export function findMatchingCommentPool(
    templates: CommentTemplateCandidate[],
    percentage: number
): CommentTemplateCandidate[] {
    const active = (templates || []).filter((t) => t.isActive);
    if (active.length === 0) return [];

    const ranged = active.filter(
        (t) =>
            t.minPercentage !== null &&
            t.minPercentage !== undefined &&
            t.maxPercentage !== null &&
            t.maxPercentage !== undefined
    );
    const fallback = active.filter(
        (t) =>
            (t.minPercentage === null || t.minPercentage === undefined) &&
            (t.maxPercentage === null || t.maxPercentage === undefined)
    );

    const safePct = Number.isFinite(percentage) ? percentage : 0;
    const matchBand = (score: number) =>
        ranged.filter((t) => score >= t.minPercentage! && score <= t.maxPercentage!);

    let matched = matchBand(safePct);
    if (matched.length === 0 && ranged.length > 0) {
        matched = matchBand(Math.round(safePct));
    }

    if (matched.length > 0) {
        const minSpan = Math.min(
            ...matched.map((t) => t.maxPercentage! - t.minPercentage!)
        );
        const narrowest = matched.filter(
            (t) => Math.abs(t.maxPercentage! - t.minPercentage! - minSpan) < 0.001
        );
        const highestMin = Math.max(...narrowest.map((t) => t.minPercentage!));
        return narrowest.filter(
            (t) => Math.abs(t.minPercentage! - highestMin) < 0.001
        );
    }

    return fallback;
}

/**
 * Selects a comment deterministically from the matching percentage pool using a seeded hash of
 * `(studentId, termId, sessionId, categoryId, randomSeed)`.
 * Produces varied remarks across different students in the same range while staying consistent
 * across browser preview, bulk PDF export, and student/parent views.
 */
export function pickRandomCommentContentForStudent(params: {
    category: CommentCategoryWithTemplates;
    percentage: number;
    studentId: string;
    termId: string;
    sessionId: string;
}): string | null {
    const pool = findMatchingCommentPool(params.category.templates, params.percentage);
    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0]!.content;

    const sorted = [...pool].sort((a, b) => a.id.localeCompare(b.id));
    const seed = `${params.studentId}:${params.termId}:${params.sessionId}:${params.category.id}:${params.category.randomSeed ?? 0}`;
    const index = hashSeed(seed) % sorted.length;
    return sorted[index]?.content ?? null;
}

export function resolveManagementCommentsForStudent(params: {
    categories: CommentCategoryWithTemplates[];
    percentage: number;
    studentId: string;
    termId: string;
    sessionId: string;
    principalCommentsEnabled?: boolean;
}): ResolvedManagementComment[] {
    if (params.principalCommentsEnabled === false) {
        return [];
    }

    return (params.categories || [])
        .filter((cat) => cat.isActive)
        .map((cat) => ({
            name: cat.name,
            commenterName: cat.commenterName ?? null,
            signatureUrl: cat.signatureUrl ?? null,
            content: pickRandomCommentContentForStudent({
                category: cat,
                percentage: params.percentage,
                studentId: params.studentId,
                termId: params.termId,
                sessionId: params.sessionId,
            }),
        }));
}

