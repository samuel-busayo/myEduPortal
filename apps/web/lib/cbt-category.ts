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

export interface TargetAudienceArmOption {
    id?: string;
    name: string;
}

const naturalArmSort = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

export function resolveAssessmentTargetArms(params: {
    arms?: TargetAudienceArmOption[];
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

// ── Academic Session & Term Assessment Filtering Helpers ───────────────────

export interface AcademicTermWindow {
    id: string;
    name: string;
    sessionId?: string | null;
    startDate?: string | Date | null;
    endDate?: string | Date | null;
    isActive?: boolean | null;
}

export interface AcademicSessionWindow {
    id: string;
    name: string;
    startDate?: string | Date | null;
    endDate?: string | Date | null;
    isActive?: boolean | null;
    terms?: AcademicTermWindow[];
}

export interface ResolvedAcademicWindow {
    activeSessionId: string | null;
    activeTermId: string | null;
    defaultSessionId: string;
    defaultTermId: string;
    allTerms: AcademicTermWindow[];
}

function collectUniqueTerms(
    sessions: AcademicSessionWindow[] = [],
    flatTerms: AcademicTermWindow[] = []
): AcademicTermWindow[] {
    const map = new Map<string, AcademicTermWindow>();
    for (const s of sessions) {
        for (const t of s.terms || []) {
            if (!t?.id) continue;
            map.set(t.id, { ...t, sessionId: t.sessionId ?? s.id });
        }
    }
    for (const t of flatTerms) {
        if (!t?.id) continue;
        const prev = map.get(t.id);
        map.set(t.id, {
            ...prev,
            ...t,
            sessionId: t.sessionId ?? prev?.sessionId ?? null,
        });
    }
    return Array.from(map.values());
}

/**
 * Resolves the active session & term and the default filter IDs (`"all"` if no
 * active term/session exists so records remain visible when school dates are unset).
 */
export function resolveDefaultAcademicWindow(
    sessions: AcademicSessionWindow[] = [],
    flatTerms: AcademicTermWindow[] = []
): ResolvedAcademicWindow {
    const allTerms = collectUniqueTerms(sessions, flatTerms);
    const activeTerm = allTerms.find((t) => Boolean(t.isActive)) ?? null;
    const activeSession =
        (activeTerm?.sessionId
            ? sessions.find((s) => s.id === activeTerm.sessionId)
            : null) ??
        sessions.find((s) => Boolean(s.isActive)) ??
        null;

    return {
        activeSessionId: activeSession?.id ?? null,
        activeTermId: activeTerm?.id ?? null,
        defaultSessionId: activeSession?.id ?? activeTerm?.sessionId ?? "all",
        defaultTermId: activeTerm?.id ?? "all",
        allTerms,
    };
}

function computeDateWindowBounds(
    startRaw?: string | Date | null,
    endRaw?: string | Date | null
): { startMs: number; endMs: number } | null {
    const startMs = toValidEpochMs(startRaw);
    const endBaseMs = toValidEpochMs(endRaw);
    if (startMs === null || endBaseMs === null) return null;

    const localStart = new Date(startMs);
    localStart.setHours(0, 0, 0, 0);
    const normalizedStartMs = Math.min(startMs, localStart.getTime());

    const localEnd = new Date(endBaseMs);
    localEnd.setHours(23, 59, 59, 999);
    const utcEnd = new Date(endBaseMs);
    utcEnd.setUTCHours(23, 59, 59, 999);
    const normalizedEndMs = Math.max(endBaseMs, localEnd.getTime(), utcEnd.getTime());

    return { startMs: normalizedStartMs, endMs: normalizedEndMs };
}

function resolveItemAnchorEpochMs(item: {
    startAt?: string | Date | null;
    startTime?: string | Date | null;
    createdAt?: string | Date | null;
}): number | null {
    return (
        toValidEpochMs(item?.startAt) ??
        toValidEpochMs(item?.startTime) ??
        toValidEpochMs(item?.createdAt) ??
        null
    );
}

/**
 * Filters assessment records by Session/Term date range. When filtering to the active
 * term, currently LIVE assessments remain visible even if scheduled around term edges.
 * If the chosen term/session has no valid startDate/endDate configured, items pass through
 * unchanged so misconfigured calendars never hide assessments.
 */
export function filterAssessmentsByAcademicWindow<
    T extends WindowCheckable & { createdAt?: string | Date | null },
>(
    items: T[],
    opts: {
        sessions?: AcademicSessionWindow[];
        terms?: AcademicTermWindow[];
        selectedSessionId?: string | null;
        selectedTermId?: string | null;
        activeTermId?: string | null;
        now?: number;
    }
): T[] {
    const selectedTermId = (opts.selectedTermId || "all").trim() || "all";
    const selectedSessionId = (opts.selectedSessionId || "all").trim() || "all";
    if (selectedTermId === "all" && selectedSessionId === "all") {
        return items;
    }

    const sessions = opts.sessions || [];
    const allTerms = collectUniqueTerms(sessions, opts.terms || []);
    const now = opts.now ?? Date.now();

    let bounds: { startMs: number; endMs: number } | null = null;
    let isFilteringActiveTerm = false;

    if (selectedTermId !== "all") {
        const term = allTerms.find((t) => t.id === selectedTermId);
        if (!term) return items;
        bounds = computeDateWindowBounds(term.startDate, term.endDate);
        isFilteringActiveTerm = Boolean(
            term.isActive || (opts.activeTermId && term.id === opts.activeTermId)
        );
    } else if (selectedSessionId !== "all") {
        const session = sessions.find((s) => s.id === selectedSessionId);
        if (!session) return items;
        bounds = computeDateWindowBounds(session.startDate, session.endDate);
        if (!bounds && session.terms?.length) {
            const starts = session.terms
                .map((t) => toValidEpochMs(t.startDate))
                .filter((n): n is number => n !== null);
            const ends = session.terms
                .map((t) => toValidEpochMs(t.endDate))
                .filter((n): n is number => n !== null);
            if (starts.length > 0 && ends.length > 0) {
                bounds = computeDateWindowBounds(
                    new Date(Math.min(...starts)),
                    new Date(Math.max(...ends))
                );
            }
        }
        isFilteringActiveTerm = Boolean(session.isActive);
    }

    if (!bounds) return items;

    return items.filter((item) => {
        if (isFilteringActiveTerm && getAssessmentWindowState(item, now).isLive) {
            return true;
        }
        const anchorMs = resolveItemAnchorEpochMs(item);
        if (anchorMs === null) return false;
        return anchorMs >= bounds!.startMs && anchorMs <= bounds!.endMs;
    });
}

// ── Multi-Campus Director Period Filtering Helpers ─────────────────────────

export interface DirectorCampusPeriodConfig {
    id: string;
    campusName?: string | null;
    sessions?: AcademicSessionWindow[];
}

export interface DirectorPeriodOption {
    key: string;
    label: string;
    isActiveTerm?: boolean;
}

export function normalizePeriodName(name?: string | null): string {
    return (name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Builds canonical academic period selector options across all campuses in a SchoolGroup.
 * Defaults to `"ACTIVE_TERM"` whenever at least one campus has an active term.
 */
export function buildDirectorAcademicPeriodOptions(
    campuses: DirectorCampusPeriodConfig[] = []
): {
    defaultPeriodKey: string;
    options: DirectorPeriodOption[];
} {
    const hasAnyActiveTerm = campuses.some((c) =>
        (c.sessions || []).some(
            (s) => Boolean(s.isActive) && (s.terms || []).some((t) => Boolean(t.isActive))
        ) || (c.sessions || []).some((s) => (s.terms || []).some((t) => Boolean(t.isActive)))
    );

    const options: DirectorPeriodOption[] = [];
    if (hasAnyActiveTerm) {
        options.push({
            key: "ACTIVE_TERM",
            label: "Active Term (Current)",
            isActiveTerm: true,
        });
    }
    options.push({ key: "ALL", label: "All Sessions & Terms" });

    const seenSessions = new Set<string>();
    const seenTerms = new Set<string>();

    for (const c of campuses) {
        for (const s of c.sessions || []) {
            const sNorm = normalizePeriodName(s.name);
            if (!sNorm) continue;
            const sKey = `SESSION::${sNorm}`;
            if (!seenSessions.has(sKey)) {
                seenSessions.add(sKey);
                options.push({
                    key: sKey,
                    label: `${s.name.trim()} — Entire Session`,
                });
            }
            for (const t of s.terms || []) {
                const tNorm = normalizePeriodName(t.name);
                if (!tNorm) continue;
                const tKey = `TERM::${sNorm}::${tNorm}`;
                if (!seenTerms.has(tKey)) {
                    seenTerms.add(tKey);
                    options.push({
                        key: tKey,
                        label: `${s.name.trim()} · ${t.name.trim()}${t.isActive ? " (Active)" : ""}`,
                    });
                }
            }
        }
    }

    return {
        defaultPeriodKey: hasAnyActiveTerm ? "ACTIVE_TERM" : "ALL",
        options,
    };
}

/**
 * Filters cross-campus Director exam rows by normalized period key (`ACTIVE_TERM`, `ALL`,
 * `SESSION::<session>`, or `TERM::<session>::<term>`), matching each exam against its own campus calendar.
 */
export function filterDirectorExamsByPeriod<
    T extends WindowCheckable & { campusId?: string; schoolId?: string; createdAt?: string | Date | null },
>(
    exams: T[],
    campuses: DirectorCampusPeriodConfig[] = [],
    periodKey: string = "ACTIVE_TERM",
    now: number = Date.now()
): T[] {
    if (!periodKey || periodKey === "ALL" || campuses.length === 0) {
        return exams;
    }

    const campusById = new Map<string, DirectorCampusPeriodConfig>();
    for (const c of campuses) {
        campusById.set(c.id, c);
    }

    return exams.filter((ex) => {
        const cid = ex.campusId || ex.schoolId || "";
        const campus = campusById.get(cid);
        const sessions = campus?.sessions || [];
        if (sessions.length === 0) return true;

        if (periodKey === "ACTIVE_TERM") {
            const win = resolveDefaultAcademicWindow(sessions);
            if (!win.activeTermId) {
                return win.activeSessionId
                    ? filterAssessmentsByAcademicWindow([ex], {
                          sessions,
                          selectedSessionId: win.activeSessionId,
                          selectedTermId: "all",
                          now,
                      }).length > 0
                    : true;
            }
            return (
                filterAssessmentsByAcademicWindow([ex], {
                    sessions,
                    terms: win.allTerms,
                    selectedSessionId: win.defaultSessionId,
                    selectedTermId: win.activeTermId,
                    activeTermId: win.activeTermId,
                    now,
                }).length > 0
            );
        }

        if (periodKey.startsWith("SESSION::")) {
            const targetSessionNorm = periodKey.slice("SESSION::".length);
            const matchedSession = sessions.find(
                (s) => normalizePeriodName(s.name) === targetSessionNorm
            );
            if (!matchedSession) return false;
            return (
                filterAssessmentsByAcademicWindow([ex], {
                    sessions: [matchedSession],
                    selectedSessionId: matchedSession.id,
                    selectedTermId: "all",
                    now,
                }).length > 0
            );
        }

        if (periodKey.startsWith("TERM::")) {
            const parts = periodKey.slice("TERM::".length).split("::");
            const targetSessionNorm = parts[0] || "";
            const targetTermNorm = parts[1] || "";
            const matchedSession = sessions.find(
                (s) => normalizePeriodName(s.name) === targetSessionNorm
            );
            const matchedTerm = (matchedSession?.terms || []).find(
                (t) => normalizePeriodName(t.name) === targetTermNorm
            );
            if (!matchedTerm) return false;
            return (
                filterAssessmentsByAcademicWindow([ex], {
                    sessions: matchedSession ? [matchedSession] : sessions,
                    terms: [matchedTerm],
                    selectedSessionId: matchedSession?.id || "all",
                    selectedTermId: matchedTerm.id,
                    activeTermId: matchedTerm.isActive ? matchedTerm.id : null,
                    now,
                }).length > 0
            );
        }

        return true;
    });
}

export interface DirectorExamComputable extends WindowCheckable {
    campusId: string;
    questionCount: number;
    submissionsCount: number;
    gradedCount: number;
    passCount: number;
    avgPercentage: number;
}

export function computeDirectorExamSummaries<
    T extends DirectorExamComputable,
    C extends { id: string; campusName: string },
>(
    exams: T[],
    campuses: C[],
    now: number = Date.now()
) {
    const campusSummaries = campuses.map((c) => {
        const cExams = exams.filter((e) => e.campusId === c.id);
        const cWithGraded = cExams.filter((e) => e.gradedCount > 0);
        const totalSubs = cExams.reduce((acc, e) => acc + e.submissionsCount, 0);
        const totalGraded = cExams.reduce((acc, e) => acc + e.gradedCount, 0);
        const totalPassed = cExams.reduce((acc, e) => acc + e.passCount, 0);
        const meanPct = cWithGraded.length
            ? parseFloat(
                  (
                      cWithGraded.reduce((acc, e) => acc + e.avgPercentage, 0) /
                      cWithGraded.length
                  ).toFixed(1)
              )
            : 0;
        const passRate =
            totalGraded > 0
                ? parseFloat(((totalPassed / totalGraded) * 100).toFixed(1))
                : 0;

        return {
            campusId: c.id,
            campusName: c.campusName || "Main Campus",
            totalExams: cExams.length,
            activeExams: cExams.filter((e) => getAssessmentWindowState(e, now).isLive).length,
            totalQuestions: cExams.reduce((acc, e) => acc + e.questionCount, 0),
            totalSubmissions: totalSubs,
            meanPercentage: meanPct,
            passRate,
        };
    });

    const totalGradedAll = exams.reduce((acc, e) => acc + e.gradedCount, 0);
    const totalPassedAll = exams.reduce((acc, e) => acc + e.passCount, 0);
    const examsWithResults = exams.filter((e) => e.gradedCount > 0);
    const overallMeanPct = examsWithResults.length
        ? parseFloat(
              (
                  examsWithResults.reduce((acc, e) => acc + e.avgPercentage, 0) /
                  examsWithResults.length
              ).toFixed(1)
          )
        : 0;
    const overallPassRate =
        totalGradedAll > 0
            ? parseFloat(((totalPassedAll / totalGradedAll) * 100).toFixed(1))
            : 0;

    return {
        campusSummaries,
        kpis: {
            totalExams: exams.length,
            activeOrPublished: exams.filter((e) => getAssessmentWindowState(e, now).isLive).length,
            totalQuestions: exams.reduce((acc, e) => acc + e.questionCount, 0),
            totalSubmissions: exams.reduce((acc, e) => acc + e.submissionsCount, 0),
            overallMeanPct,
            overallPassRate,
        },
    };
}
