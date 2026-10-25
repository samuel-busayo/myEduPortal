export type AssessmentCategory = "CBT" | "CBP" | "CBE";

export interface CategoryCheckable {
    assessmentType?: string | null;
    allowFileUpload?: boolean | null;
    questions?: { questionType?: string | null }[];
    answers?: { question?: { questionType?: string | null }; openAnswer?: string | null; fileUploadUrl?: string | null }[];
}

/**
 * Robustly resolves the assessment category across CBT, CBP, and CBE formats.
 * Supports all assignment variations (ASSIGNMENT, ASSIGNMENT_CBP, ASSIGNMENT_CBE, ASSIGNMENT_CBT)
 * and inspection of practical question contents.
 */
export function resolveAssessmentCategory(item: CategoryCheckable): AssessmentCategory {
    const raw = (item.assessmentType || "").toUpperCase().trim();

    // 1. Explicit CBE
    if (raw.endsWith("_CBE") || raw === "CBE" || raw.includes("COMBINED")) {
        return "CBE";
    }

    const questions = item.questions || [];
    const answers = item.answers || [];

    const hasPracticalQuestion = questions.some(q => (q.questionType || "").toUpperCase() === "PRACTICAL") ||
        answers.some(a => (a.question?.questionType || "").toUpperCase() === "PRACTICAL" || !!a.openAnswer || !!a.fileUploadUrl);

    const hasObjectiveQuestion = questions.some(q => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL") ||
        answers.some(a => (a.question?.questionType || "MCQ").toUpperCase() !== "PRACTICAL" && !a.openAnswer && !a.fileUploadUrl);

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
