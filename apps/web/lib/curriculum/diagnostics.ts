export interface CurriculumTopicSeed {
    id?: string;
    termNumber?: number | null;
    recommendedWeek?: number | null;
    topic: string;
    subtopic?: string | null;
    learningObjectives?: string[] | null;
    contentOutline?: string | null;
}

export interface SchemeWeekSeed {
    id?: string;
    weekNumber: number;
    topic: string;
    subtopic?: string | null;
    learningObjectives: string[];
    contentOutline?: string | null;
    suggestedActivities?: string | null;
    teachingResources?: string | null;
    evaluationPrompt?: string | null;
    curriculumTopicItemId?: string | null;
    isMilestoneWeek?: boolean;
}

export interface SchemeDiagnosticsReport {
    unallocatedCurriculumTopics: Array<{
        id?: string;
        topic: string;
        recommendedWeek?: number | null;
    }>;
    emptyTeachingWeeks: number[];
    overloadedWeeks: Array<{
        weekNumber: number;
        topic: string;
        reason: string;
    }>;
    hasWarnings: boolean;
}

export function normalizeObjectivesArray(raw: unknown): string[] {
    if (Array.isArray(raw)) {
        return raw
            .map((item) => String(item || "").trim())
            .filter(Boolean)
            .slice(0, 20);
    }
    if (typeof raw === "string") {
        return raw
            .split(/\r?\n|;|•/)
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 20);
    }
    return [];
}

/**
 * Computes non-blocking pedagogical planning warnings for HODs & Academic Planners:
 * 1) Topics in linked Curriculum not yet mapped into any SchemeWeek
 * 2) Active teaching weeks missing a topic
 * 3) Heavily overloaded weeks compared to the term median/average
 */
export function analyzeSchemeDiagnostics(params: {
    weeks: SchemeWeekSeed[];
    plannedTeachingWeeks: number;
    curriculumTopics?: CurriculumTopicSeed[] | null;
}): SchemeDiagnosticsReport {
    const plannedCount = Math.max(1, Math.round(params.plannedTeachingWeeks || 12));
    const weekByNum = new Map<number, SchemeWeekSeed>();
    for (const wk of params.weeks || []) {
        if (wk.weekNumber >= 1) {
            weekByNum.set(wk.weekNumber, wk);
        }
    }

    const emptyTeachingWeeks: number[] = [];
    for (let w = 1; w <= plannedCount; w++) {
        const entry = weekByNum.get(w);
        if (!entry || !String(entry.topic || "").trim()) {
            emptyTeachingWeeks.push(w);
        }
    }

    const linkedIds = new Set(
        (params.weeks || [])
            .map((w) => w.curriculumTopicItemId)
            .filter((v): v is string => Boolean(v))
    );
    const normalizedTopicNames = new Set(
        (params.weeks || [])
            .map((w) => String(w.topic || "").trim().toLowerCase())
            .filter(Boolean)
    );

    const unallocatedCurriculumTopics: Array<{
        id?: string;
        topic: string;
        recommendedWeek?: number | null;
    }> = [];

    for (const ct of params.curriculumTopics || []) {
        const cleanTopic = String(ct.topic || "").trim();
        if (!cleanTopic) continue;
        const matchedById = ct.id ? linkedIds.has(ct.id) : false;
        const matchedByName = normalizedTopicNames.has(cleanTopic.toLowerCase());
        if (!matchedById && !matchedByName) {
            unallocatedCurriculumTopics.push({
                id: ct.id,
                topic: cleanTopic,
                recommendedWeek: ct.recommendedWeek ?? null,
            });
        }
    }

    const populated = (params.weeks || []).filter((w) =>
        String(w.topic || "").trim()
    );
    const avgObjectives =
        populated.length > 0
            ? populated.reduce(
                  (sum, w) => sum + (w.learningObjectives?.length || 0),
                  0
              ) / populated.length
            : 0;

    const overloadedWeeks: Array<{
        weekNumber: number;
        topic: string;
        reason: string;
    }> = [];

    for (const w of populated) {
        const objCount = w.learningObjectives?.length || 0;
        const outlineLen = String(w.contentOutline || "").trim().length;
        if (
            (objCount >= 5 && objCount >= Math.max(4, avgObjectives * 1.8)) ||
            outlineLen > 900
        ) {
            overloadedWeeks.push({
                weekNumber: w.weekNumber,
                topic: w.topic,
                reason:
                    objCount >= 5
                        ? `${objCount} learning objectives (higher than term average of ${avgObjectives.toFixed(1)})`
                        : "Content outline exceeds 900 characters — consider splitting across two weeks",
            });
        }
    }

    return {
        unallocatedCurriculumTopics,
        emptyTeachingWeeks,
        overloadedWeeks,
        hasWarnings:
            unallocatedCurriculumTopics.length > 0 ||
            emptyTeachingWeeks.length > 0 ||
            overloadedWeeks.length > 0,
    };
}

/**
 * Automatically distributes unallocated curriculum topics into open teaching weeks.
 */
export function distributeTopicsAcrossWeeks(params: {
    topics: CurriculumTopicSeed[];
    plannedTeachingWeeks: number;
    existingWeeks?: SchemeWeekSeed[];
}): SchemeWeekSeed[] {
    const plannedCount = Math.max(1, Math.min(20, params.plannedTeachingWeeks || 12));
    const result = new Map<number, SchemeWeekSeed>();

    for (let w = 1; w <= plannedCount; w++) {
        const existing = params.existingWeeks?.find((e) => e.weekNumber === w);
        result.set(w, {
            id: existing?.id,
            weekNumber: w,
            topic: existing?.topic || "",
            subtopic: existing?.subtopic || null,
            learningObjectives: existing?.learningObjectives || [],
            contentOutline: existing?.contentOutline || null,
            suggestedActivities: existing?.suggestedActivities || null,
            teachingResources: existing?.teachingResources || null,
            evaluationPrompt: existing?.evaluationPrompt || null,
            curriculumTopicItemId: existing?.curriculumTopicItemId || null,
            isMilestoneWeek: Boolean(existing?.isMilestoneWeek),
        });
    }

    const alreadyLinkedIds = new Set(
        Array.from(result.values())
            .map((r) => r.curriculumTopicItemId)
            .filter(Boolean)
    );
    const alreadyTopics = new Set(
        Array.from(result.values())
            .map((r) => r.topic.trim().toLowerCase())
            .filter(Boolean)
    );

    const remaining: CurriculumTopicSeed[] = [];
    for (const topic of params.topics) {
        const cleanName = String(topic.topic || "").trim();
        if (!cleanName) continue;
        if (
            (topic.id && alreadyLinkedIds.has(topic.id)) ||
            alreadyTopics.has(cleanName.toLowerCase())
        ) {
            continue;
        }
        const preferredWeek = Number(topic.recommendedWeek || 0);
        if (
            preferredWeek >= 1 &&
            preferredWeek <= plannedCount &&
            !result.get(preferredWeek)?.topic.trim()
        ) {
            result.set(preferredWeek, {
                ...result.get(preferredWeek)!,
                topic: cleanName,
                subtopic: topic.subtopic || null,
                learningObjectives: normalizeObjectivesArray(topic.learningObjectives),
                contentOutline: topic.contentOutline || null,
                curriculumTopicItemId: topic.id || null,
            });
            alreadyTopics.add(cleanName.toLowerCase());
        } else {
            remaining.push(topic);
        }
    }

    let openCursor = 1;
    for (const topic of remaining) {
        while (
            openCursor <= plannedCount &&
            result.get(openCursor)?.topic.trim()
        ) {
            openCursor += 1;
        }
        if (openCursor > plannedCount) break;
        const cleanName = String(topic.topic || "").trim();
        result.set(openCursor, {
            ...result.get(openCursor)!,
            topic: cleanName,
            subtopic: topic.subtopic || null,
            learningObjectives: normalizeObjectivesArray(topic.learningObjectives),
            contentOutline: topic.contentOutline || null,
            curriculumTopicItemId: topic.id || null,
        });
        openCursor += 1;
    }

    return Array.from(result.values()).sort(
        (a, b) => a.weekNumber - b.weekNumber
    );
}

/**
 * Normalizes spreadsheet rows parsed from Excel/CSV into clean SchemeWeekSeed records.
 */
export function parseSchemeExcelRows(
    rows: Array<Record<string, unknown>>,
    plannedTeachingWeeks = 12
): SchemeWeekSeed[] {
    const out: SchemeWeekSeed[] = [];
    let fallbackWeek = 1;

    for (const row of rows || []) {
        const lowerMap = new Map<string, unknown>();
        for (const [k, v] of Object.entries(row || {})) {
            lowerMap.set(k.trim().toLowerCase(), v);
        }

        const pick = (...keys: string[]): string => {
            for (const key of keys) {
                for (const [rk, rv] of lowerMap.entries()) {
                    if (rk === key || rk.includes(key)) {
                        const str = String(rv ?? "").trim();
                        if (str) return str;
                    }
                }
            }
            return "";
        };

        const topic = pick("topic", "theme", "unit", "module");
        if (!topic) continue;

        const weekRaw = pick("week", "wk");
        const weekMatch = weekRaw.match(/\d+/);
        const parsedWeek = weekMatch ? Number(weekMatch[0]) : fallbackWeek;
        const weekNumber = Math.max(
            1,
            Math.min(Math.max(20, plannedTeachingWeeks), parsedWeek)
        );
        fallbackWeek = Math.max(fallbackWeek + 1, weekNumber + 1);

        out.push({
            weekNumber,
            topic,
            subtopic: pick("subtopic", "sub-topic", "sub topic") || null,
            learningObjectives: normalizeObjectivesArray(
                pick("objective", "outcome")
            ),
            contentOutline: pick("content", "outline", "summary") || null,
            suggestedActivities: pick("activit", "pedagog") || null,
            teachingResources: pick("resource", "material", "aid") || null,
            evaluationPrompt: pick("evaluat", "assess", "assignment") || null,
            isMilestoneWeek: /true|yes|1/i.test(pick("milestone")),
        });
    }

    const dedup = new Map<number, SchemeWeekSeed>();
    for (const item of out) {
        dedup.set(item.weekNumber, item);
    }
    return Array.from(dedup.values()).sort(
        (a, b) => a.weekNumber - b.weekNumber
    );
}

