import {
    buildDirectorAcademicPeriodOptions,
    computeDirectorExamSummaries,
    extractCbeScores,
    filterAssessmentsByAcademicWindow,
    filterDirectorExamsByPeriod,
    getAssessmentWindowState,
    injectCbeScores,
    isManualGradingRequired,
    isPracticalAnswerItem,
    resolveAssessmentCategory,
    resolveDefaultAcademicWindow,
    stripCbeConfig,
    type AcademicSessionWindow,
    type AcademicTermWindow,
    type AssessmentCategory,
    type DirectorCampusPeriodConfig,
    type DirectorPeriodOption,
    type ResolvedAcademicWindow,
} from "../../../web/lib/cbt-category";
import {
    summarizeParentAssessments,
    type ParentAssessmentComputedStats,
    type ParentAssessmentInsight,
    type ParentAssessmentSubjectStat,
    type ParentAssessmentSummary,
} from "../../../web/lib/parent-analytics-utils";
import {
    parseCombinedTxtContent,
    parsePracticalTxtContent,
    parseTxtContent,
    type ParsedOption,
    type ParsedQuestion,
    type ParseResult,
} from "../../../web/lib/cbt-txt-parser";

export {
    buildDirectorAcademicPeriodOptions,
    computeDirectorExamSummaries,
    extractCbeScores,
    filterAssessmentsByAcademicWindow,
    filterDirectorExamsByPeriod,
    getAssessmentWindowState,
    injectCbeScores,
    isManualGradingRequired,
    isPracticalAnswerItem,
    parseCombinedTxtContent,
    parsePracticalTxtContent,
    parseTxtContent,
    resolveAssessmentCategory,
    resolveDefaultAcademicWindow,
    stripCbeConfig,
    summarizeParentAssessments,
};
export type {
    AcademicSessionWindow,
    AcademicTermWindow,
    AssessmentCategory,
    DirectorCampusPeriodConfig,
    DirectorPeriodOption,
    ParentAssessmentComputedStats,
    ParentAssessmentInsight,
    ParentAssessmentSubjectStat,
    ParentAssessmentSummary,
    ParsedOption,
    ParsedQuestion,
    ParseResult,
    ResolvedAcademicWindow,
};

export function isAssignmentType(assessmentType?: string | null): boolean {
    return (assessmentType || "").toUpperCase().startsWith("ASSIGNMENT");
}

export function getAssessmentStatusBadge(item: {
    status: string;
    startAt?: string | Date;
    endAt?: string | Date;
}): { label: string; tone: "live" | "published" | "draft" | "closed" } {
    const win = getAssessmentWindowState(item);
    if (win.isLive) return { label: "Active Now", tone: "live" };
    if (win.isUpcoming) return { label: "Scheduled", tone: "published" };
    if (win.isClosed) {
        const closedExplicitly = (item.status || "").toUpperCase() === "CLOSED";
        return { label: closedExplicitly ? "Closed" : "Window Ended", tone: "closed" };
    }
    return { label: "Draft", tone: "draft" };
}

export function getOptionIssue(
    options: { label: string }[] = []
): { level: "error" | "warn"; text: string } | null {
    const labels = options.map((o) => o.label).sort();
    if (labels.length === 0) return { level: "error", text: "No options" };
    const highest = Math.max(...labels.map((l) => "ABCD".indexOf(l)));
    const gaps = ["A", "B", "C", "D"].filter((l, i) => !labels.includes(l) && i < highest);
    if (gaps.length > 0) {
        return {
            level: "error",
            text: `Missing option ${gaps.join(", ")} (has ${labels.join(", ")})`,
        };
    }
    if (labels.length === 3) return { level: "warn", text: "Only 3 options" };
    return null;
}

export function hasRichContent(html?: string | null): boolean {
    const raw = (html || "").trim();
    if (!raw) return false;
    if (/<img\b/i.test(raw) || /ql-formula/i.test(raw) || /<table\b/i.test(raw)) {
        return true;
    }
    const stripped = raw.replace(/<[^>]*>?/gm, "").replace(/&nbsp;/gi, " ").trim();
    return stripped.length > 0;
}

export function validateMcqOptionSetDraft(
    options: Array<{ label: string; body: string; isCorrect: boolean }>
): string | null {
    if (options.length < 2) return "A multiple-choice question needs at least 2 options.";
    if (options.filter((o) => o.isCorrect).length !== 1) {
        return "Select exactly one correct option.";
    }
    for (const opt of options) {
        if (!hasRichContent(opt.body)) {
            return `Option ${opt.label} cannot be empty.`;
        }
    }
    const indexes = options.map((o) => "ABCD".indexOf(o.label));
    if (indexes.some((i) => i < 0)) return "Option labels must be A, B, C, or D.";
    const sorted = [...indexes].sort((a, b) => a - b);
    if (sorted.some((val, i) => val !== i)) {
        return "Options must be consecutive starting from A (e.g. A–D).";
    }
    return null;
}

export function computeLetterGrade(pct: number): string {
    if (pct >= 75) return "A";
    if (pct >= 65) return "B";
    if (pct >= 50) return "C";
    if (pct >= 45) return "D";
    if (pct >= 40) return "E";
    return "F";
}

export function calcMedian(nums: number[]): number {
    if (nums.length === 0) return 0;
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
        return Math.round(((sorted[mid - 1] || 0) + (sorted[mid] || 0)) / 2);
    }
    return Math.round(sorted[mid] || 0);
}

export function calcStdDev(nums: number[], mean: number): number {
    if (nums.length <= 1) return 0;
    const variance =
        nums.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / nums.length;
    return Math.round(Math.sqrt(variance) * 10) / 10;
}

export interface AssessmentHubStats {
    totalCount: number;
    activeCount: number;
    draftCount: number;
    closedCount: number;
    uniqueStudentsCount: number;
    totalSubmissions: number;
    totalEligible: number;
    turnoutRate: number;
    scoredCount: number;
    avgScore: number;
    medianScore: number;
    stdDev: number;
    highScore: number;
    lowScore: number;
    passedScripts: number;
    passRate: number;
    pendingManualGrading: number;
    gradedCount: number;
    inProgressCount: number;
    normalSubmitCount: number;
    timeoutSubmitCount: number;
    appExitSubmitCount: number;
    bands: {
        distinction: number;
        credit: number;
        pass: number;
        weakPass: number;
        fail: number;
    };
    formatBreakdown: Array<{
        format: AssessmentCategory;
        count: number;
        submissions: number;
        meanScore: number;
        passRate: number;
    }>;
    classBreakdown: Array<{
        className: string;
        count: number;
        submissions: number;
        meanScore: number;
        passRate: number;
    }>;
    subjectBreakdown: Array<{
        subjectName: string;
        count: number;
        submissions: number;
        meanScore: number;
    }>;
}

export function computeAssessmentStats(items: any[] = []): AssessmentHubStats {
    const nowMs = Date.now();
    const totalCount = items.length;
    const activeCount = items.filter((item) => getAssessmentWindowState(item, nowMs).isLive).length;
    const draftCount = items.filter((i) => i.status === "DRAFT").length;
    const closedCount = items.filter((i) => i.status === "CLOSED").length;

    let totalSubmissions = 0;
    let totalEligible = 0;
    let pendingManualGrading = 0;
    let gradedCount = 0;
    let inProgressCount = 0;
    let normalSubmitCount = 0;
    let timeoutSubmitCount = 0;
    let appExitSubmitCount = 0;

    const uniqueStudents = new Set<string>();
    const allPercentages: number[] = [];
    let passedScripts = 0;
    const bands = { distinction: 0, credit: 0, pass: 0, weakPass: 0, fail: 0 };

    const byFormat: Record<
        AssessmentCategory,
        { count: number; subs: number; pcts: number[]; passed: number }
    > = {
        CBT: { count: 0, subs: 0, pcts: [], passed: 0 },
        CBP: { count: 0, subs: 0, pcts: [], passed: 0 },
        CBE: { count: 0, subs: 0, pcts: [], passed: 0 },
    };

    const byClass = new Map<
        string,
        { className: string; count: number; subs: number; pcts: number[]; passed: number }
    >();
    const bySubject = new Map<
        string,
        { subjectName: string; count: number; subs: number; pcts: number[] }
    >();

    for (const item of items) {
        const cat = resolveAssessmentCategory(item);
        const manualNeeded = isManualGradingRequired(item);
        const passMark = item.passMark ?? 50;
        const enrolled = item.class?._count?.students || 0;
        const itemSubCount = item._count?.submissions || (item.submissions || []).length || 0;

        totalEligible += enrolled;
        totalSubmissions += itemSubCount;

        byFormat[cat].count += 1;
        byFormat[cat].subs += itemSubCount;

        const className = item.class?.name || "Class";
        const classEntry: {
            className: string;
            count: number;
            subs: number;
            pcts: number[];
            passed: number;
        } = byClass.get(className) || {
            className,
            count: 0,
            subs: 0,
            pcts: [] as number[],
            passed: 0,
        };
        classEntry.count += 1;
        classEntry.subs += itemSubCount;

        const subjectName = item.subject?.name || "Subject";
        const subEntry: {
            subjectName: string;
            count: number;
            subs: number;
            pcts: number[];
        } = bySubject.get(subjectName) || {
            subjectName,
            count: 0,
            subs: 0,
            pcts: [] as number[],
        };
        subEntry.count += 1;
        subEntry.subs += itemSubCount;

        for (const s of item.submissions || []) {
            if (s.studentId) uniqueStudents.add(s.studentId);
            if (s.status === "IN_PROGRESS") inProgressCount += 1;
            else if (s.status === "GRADED") gradedCount += 1;
            else if (s.status === "SUBMITTED" && manualNeeded) pendingManualGrading += 1;

            if (s.submissionMethod === "NORMAL") normalSubmitCount += 1;
            else if (s.submissionMethod === "TIMEOUT") timeoutSubmitCount += 1;
            else if (s.submissionMethod === "APP_EXIT") appExitSubmitCount += 1;

            if (typeof s.percentage === "number" && !Number.isNaN(s.percentage)) {
                allPercentages.push(s.percentage);
                byFormat[cat].pcts.push(s.percentage);
                classEntry.pcts.push(s.percentage);
                subEntry.pcts.push(s.percentage);

                if (s.percentage >= passMark) {
                    passedScripts += 1;
                    byFormat[cat].passed += 1;
                    classEntry.passed += 1;
                }
                if (s.percentage >= 75) bands.distinction += 1;
                else if (s.percentage >= 60) bands.credit += 1;
                else if (s.percentage >= 50) bands.pass += 1;
                else if (s.percentage >= 40) bands.weakPass += 1;
                else bands.fail += 1;
            }
        }

        byClass.set(className, classEntry);
        bySubject.set(subjectName, subEntry);
    }

    const scoredCount = allPercentages.length;
    const avgScore =
        scoredCount > 0
            ? Math.round((allPercentages.reduce((a, b) => a + b, 0) / scoredCount) * 10) / 10
            : 0;
    const medianScore = calcMedian(allPercentages);
    const stdDev = calcStdDev(allPercentages, avgScore);
    const highScore = scoredCount > 0 ? Math.round(Math.max(...allPercentages)) : 0;
    const lowScore = scoredCount > 0 ? Math.round(Math.min(...allPercentages)) : 0;
    const passRate = scoredCount > 0 ? Math.round((passedScripts / scoredCount) * 100) : 0;
    const turnoutRate =
        totalEligible > 0 ? Math.min(100, Math.round((totalSubmissions / totalEligible) * 100)) : 0;

    return {
        totalCount,
        activeCount,
        draftCount,
        closedCount,
        uniqueStudentsCount: uniqueStudents.size,
        totalSubmissions,
        totalEligible,
        turnoutRate,
        scoredCount,
        avgScore,
        medianScore,
        stdDev,
        highScore,
        lowScore,
        passedScripts,
        passRate,
        pendingManualGrading,
        gradedCount,
        inProgressCount,
        normalSubmitCount,
        timeoutSubmitCount,
        appExitSubmitCount,
        bands,
        formatBreakdown: (["CBT", "CBP", "CBE"] as AssessmentCategory[]).map((fmt) => {
            const d = byFormat[fmt];
            const mean =
                d.pcts.length > 0
                    ? Math.round(d.pcts.reduce((a, b) => a + b, 0) / d.pcts.length)
                    : 0;
            const rate = d.pcts.length > 0 ? Math.round((d.passed / d.pcts.length) * 100) : 0;
            return {
                format: fmt,
                count: d.count,
                submissions: d.subs,
                meanScore: mean,
                passRate: rate,
            };
        }),
        classBreakdown: Array.from(byClass.values())
            .map((c) => ({
                className: c.className,
                count: c.count,
                submissions: c.subs,
                meanScore:
                    c.pcts.length > 0
                        ? Math.round(c.pcts.reduce((a, b) => a + b, 0) / c.pcts.length)
                        : 0,
                passRate: c.pcts.length > 0 ? Math.round((c.passed / c.pcts.length) * 100) : 0,
            }))
            .sort((a, b) => b.meanScore - a.meanScore),
        subjectBreakdown: Array.from(bySubject.values())
            .map((s) => ({
                subjectName: s.subjectName,
                count: s.count,
                submissions: s.subs,
                meanScore:
                    s.pcts.length > 0
                        ? Math.round(s.pcts.reduce((a, b) => a + b, 0) / s.pcts.length)
                        : 0,
            }))
            .sort((a, b) => b.meanScore - a.meanScore),
    };
}

export interface AssessmentFilterParams {
    searchQuery: string;
    selectedClassId: string;
    selectedSessionId: string;
    selectedTermId: string;
    selectedStatus: string;
    selectedType: string;
    sessions?: any[];
    terms?: any[];
    activeTermId?: string | null;
}

export function filterAssessmentRecords<T extends Record<string, any>>(
    items: T[],
    params: AssessmentFilterParams
): T[] {
    const now = Date.now();
    const q = params.searchQuery.trim().toLowerCase();

    const windowed = filterAssessmentsByAcademicWindow(items as any[], {
        sessions: params.sessions,
        terms: params.terms,
        selectedSessionId: params.selectedSessionId,
        selectedTermId: params.selectedTermId,
        activeTermId: params.activeTermId,
        now,
    }) as T[];

    return windowed.filter((item) => {
        if (q) {
            const hay = [item.title, item.subject?.name, item.class?.name]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();
            if (!hay.includes(q)) return false;
        }

        if (params.selectedClassId !== "all" && item.classId !== params.selectedClassId) {
            return false;
        }

        if (params.selectedStatus !== "all") {
            if (params.selectedStatus === "ACTIVE") {
                if (!getAssessmentWindowState(item, now).isLive) return false;
            } else if (item.status !== params.selectedStatus) {
                return false;
            }
        }

        if (params.selectedType !== "all") {
            const cat = resolveAssessmentCategory(item);
            if (cat !== params.selectedType.toUpperCase()) return false;
        }

        return true;
    });
}

export async function parseDocxQuestionsBuffer(
    arrayBuffer: ArrayBuffer,
    assessmentType: string
): Promise<ParseResult> {
    try {
        const mammoth = await import("mammoth");
        const res = await mammoth.extractRawText({ arrayBuffer });
        const cat = resolveAssessmentCategory({ assessmentType });
        if (cat === "CBP") return parsePracticalTxtContent(res.value || "");
        if (cat === "CBE") return parseCombinedTxtContent(res.value || "");
        return parseTxtContent(res.value || "");
    } catch {
        return {
            questions: [],
            errors: [
                {
                    line: 0,
                    message: "Failed to extract text from DOCX file. Ensure it is a valid Word (.docx) document.",
                },
            ],
        };
    }
}

export function toLocalDateTimeInput(val?: string | Date | null): string {
    const d = val ? new Date(val) : new Date();
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
        d.getHours()
    )}:${pad(d.getMinutes())}`;
}

export function formatCbtDuration(mins: number, isAssignment: boolean): string {
    if (!mins || mins <= 0) return "—";
    if (!isAssignment) {
        if (mins < 60) return `${mins} mins`;
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem > 0 ? `${hrs}h ${rem}m` : `${hrs} hr${hrs === 1 ? "" : "s"}`;
    }
    if (mins < 60) return `${mins} mins`;
    if (mins < 1440) {
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem > 0 ? `${hrs}h ${rem}m` : `${hrs} hr${hrs === 1 ? "" : "s"}`;
    }
    const days = Math.floor(mins / 1440);
    return `${days} day${days === 1 ? "" : "s"}`;
}

export function buildSampleTxtContent(type: "cbt" | "cbp" | "cbe"): string {
    if (type === "cbp") {
        return [
            "1. Using Microsoft Excel, create a payroll worksheet calculating Gross Pay, Tax (7.5%), Pension (8%), and Net Pay.",
            "File: Upload your completed payroll workbook as a .xlsx file",
            "",
            "2. Write a short HTML & CSS profile card displaying student name, class badge, and skills list.",
            "File: Upload your code as a .html file or .zip archive",
            "",
        ].join("\n");
    }
    if (type === "cbe") {
        return [
            "SECTION A: MULTIPLE CHOICE QUESTIONS",
            "",
            "1. What is the capital of Nigeria?",
            "A. Lagos",
            "B. Abuja",
            "C. Ibadan",
            "D. Kano",
            "Answer: B",
            "",
            "SECTION B: PRACTICAL TASKS",
            "",
            "2. Design a relational database schema for a school library management system with Books, Members, and Loans.",
            "File: Upload your SQL script or diagram PDF",
            "",
        ].join("\n");
    }
    return [
        "1. What is the capital of Nigeria?",
        "A. Lagos",
        "B. Abuja",
        "C. Ibadan",
        "D. Kano",
        "Answer: B",
        "",
        "2. Which gas do plants absorb during photosynthesis?",
        "A. Oxygen",
        "B. Nitrogen",
        "C. Carbon Dioxide",
        "D. Hydrogen",
        "Answer: C",
        "",
    ].join("\n");
}

export function parsePracticalOpenAnswer(raw?: string | null): {
    word?: string;
    spreadsheetSheets?: Array<{ name: string; cells: Record<string, string> }>;
    slides?: Array<{ title: string; content: string }>;
} {
    if (!raw || !raw.trim()) return {};
    try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.__multiTool) {
            return {
                word: parsed.word || "",
                ...parsePracticalOpenAnswer(parsed.spreadsheet),
                slides: parsePracticalOpenAnswer(parsed.presentation).slides,
            };
        }
        if (parsed?.version === 2 && Array.isArray(parsed.sheets)) {
            return {
                spreadsheetSheets: parsed.sheets.map((s: any) => ({
                    name: s.name || "Sheet",
                    cells: Object.fromEntries(
                        Object.entries(s.cells || {}).map(([k, v]: any) => [k, String(v?.v ?? v ?? "")])
                    ),
                })),
            };
        }
        if (parsed?.version === 2 && Array.isArray(parsed.slides)) {
            return {
                slides: parsed.slides.map((sl: any, idx: number) => ({
                    title:
                        sl.elements?.find((e: any) => e.type === "text" && e.style?.bold)?.content ||
                        `Slide ${idx + 1}`,
                    content: (sl.elements || [])
                        .filter((e: any) => e.type === "text" && !e.style?.bold)
                        .map((e: any) => e.content)
                        .join("\n"),
                })),
            };
        }
    } catch {
        // Plain or HTML text
    }
    return { word: raw };
}

export function parseExamTimestamp(raw: unknown): number | null {
    if (!raw) return null;
    const ms = raw instanceof Date ? raw.getTime() : new Date(String(raw)).getTime();
    return Number.isNaN(ms) ? null : ms;
}

export function isExamWindowClosed(exam: any, now: number = Date.now()): boolean {
    const end = parseExamTimestamp(exam?.endAt ?? exam?.endTime ?? null);
    if (end === null) return false;
    return end < now;
}

export function isExamNotStarted(exam: any, now: number = Date.now()): boolean {
    if (isExamWindowClosed(exam, now)) return false;
    const start = parseExamTimestamp(exam?.startAt ?? exam?.startTime ?? null);
    if (start === null) return false;
    return start > now;
}

export function formatExamStartCountdown(exam: any, now: number = Date.now()): string | null {
    const start = parseExamTimestamp(exam?.startAt ?? exam?.startTime ?? null);
    if (start === null || start <= now) return null;
    const diff = start - now;
    const mins = Math.ceil(diff / 60_000);
    if (mins < 60) return `Opens in ${mins}m`;
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours < 24) {
        return remMins > 0 ? `Opens in ${hours}h ${remMins}m` : `Opens in ${hours}h`;
    }
    const days = Math.floor(hours / 24);
    return `Opens in ${days}d`;
}

export function formatExamScheduleDate(raw: unknown): string {
    const ms = parseExamTimestamp(raw);
    if (ms === null) return "Scheduled Time";
    return new Date(ms).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

/**
 * Converts a 0-based rendered option position into a sequential uppercase letter
 * (`0 -> "A"`, `1 -> "B"`, ..., `25 -> "Z"`, `26 -> "AA"`), ensuring displayed
 * option lettering stays alphabetical even when options are auto-shuffled.
 */
export function getOptionDisplayLetter(index: number): string {
    if (!Number.isFinite(index) || index < 0) return "";
    let n = Math.floor(index);
    let label = "";
    while (n >= 0) {
        label = String.fromCharCode(65 + (n % 26)) + label;
        n = Math.floor(n / 26) - 1;
    }
    return label;
}

export interface UniPortTargetAudienceArmOption {
    id?: string;
    name: string;
}

const naturalArmSort = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

export function resolveUniPortTargetArms(params: {
    arms?: UniPortTargetAudienceArmOption[];
    targetArmIds?: string[];
    singleArmName?: string | null;
    explicitTargetArmsLabel?: string | null;
}): {
    isAllArms: boolean;
    armNames: string[];
    inlineText: string;
    countLabel: string | null;
} {
    const selectedIds = Array.isArray(params.targetArmIds)
        ? params.targetArmIds.filter(Boolean)
        : [];
    const availableArms = Array.isArray(params.arms) ? params.arms : [];

    let armNames: string[] = [];
    if (selectedIds.length > 0 && availableArms.length > 0) {
        armNames = availableArms
            .filter((a) => a.id && selectedIds.includes(a.id))
            .map((a) => a.name)
            .filter(Boolean);
    } else if (params.singleArmName) {
        armNames = [params.singleArmName];
    } else if (
        params.explicitTargetArmsLabel &&
        !/^all(\s+class)?\s+arms$/i.test(params.explicitTargetArmsLabel.trim())
    ) {
        armNames = params.explicitTargetArmsLabel
            .split(",")
            .map((s) => s.trim())
            .filter((s) => Boolean(s) && !/^selected arms$/i.test(s));
    }

    armNames = Array.from(new Set(armNames)).sort(naturalArmSort);

    const isAllArms = armNames.length === 0 && selectedIds.length === 0;
    if (isAllArms) {
        return {
            isAllArms: true,
            armNames: [],
            inlineText: "All Arms",
            countLabel: null,
        };
    }

    if (armNames.length === 0 && selectedIds.length > 0) {
        return {
            isAllArms: false,
            armNames: [],
            inlineText: `${selectedIds.length} Selected`,
            countLabel: String(selectedIds.length),
        };
    }

    if (armNames.length <= 2) {
        return {
            isAllArms: false,
            armNames,
            inlineText: armNames.join(", "),
            countLabel: null,
        };
    }

    return {
        isAllArms: false,
        armNames,
        inlineText: `${armNames.slice(0, 2).join(", ")} +${armNames.length - 2}`,
        countLabel: String(armNames.length),
    };
}
