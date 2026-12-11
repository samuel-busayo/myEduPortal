export interface GradingRuleDraft {
    id?: string;
    minScore: number | string;
    maxScore: number | string;
    grade: string;
    remark: string;
}

export const GRADING_SCALE_PRESETS: Array<{
    label: string;
    name: string;
    rules: Array<{ minScore: number; maxScore: number; grade: string; remark: string }>;
}> = [
    {
        label: "Standard 6-Point (A–F)",
        name: "Standard 6-Point Grading Scale",
        rules: [
            { minScore: 70, maxScore: 100, grade: "A", remark: "EXCELLENT" },
            { minScore: 60, maxScore: 69, grade: "B", remark: "VERY GOOD" },
            { minScore: 50, maxScore: 59, grade: "C", remark: "CREDIT" },
            { minScore: 45, maxScore: 49, grade: "D", remark: "PASS" },
            { minScore: 40, maxScore: 44, grade: "E", remark: "FAIR" },
            { minScore: 0, maxScore: 39, grade: "F", remark: "FAIL" },
        ],
    },
    {
        label: "WAEC 9-Point (A1–F9)",
        name: "WAEC Senior Secondary Scale (A1–F9)",
        rules: [
            { minScore: 75, maxScore: 100, grade: "A1", remark: "EXCELLENT" },
            { minScore: 70, maxScore: 74, grade: "B2", remark: "VERY GOOD" },
            { minScore: 65, maxScore: 69, grade: "B3", remark: "GOOD" },
            { minScore: 60, maxScore: 64, grade: "C4", remark: "CREDIT" },
            { minScore: 55, maxScore: 59, grade: "C5", remark: "CREDIT" },
            { minScore: 50, maxScore: 54, grade: "C6", remark: "CREDIT" },
            { minScore: 45, maxScore: 49, grade: "D7", remark: "PASS" },
            { minScore: 40, maxScore: 44, grade: "E8", remark: "PASS" },
            { minScore: 0, maxScore: 39, grade: "F9", remark: "FAIL" },
        ],
    },
    {
        label: "Junior / Primary 5-Point",
        name: "Junior & Primary Assessment Scale",
        rules: [
            { minScore: 75, maxScore: 100, grade: "A", remark: "DISTINCTION" },
            { minScore: 60, maxScore: 74, grade: "B", remark: "UPPER CREDIT" },
            { minScore: 50, maxScore: 59, grade: "C", remark: "MERIT" },
            { minScore: 40, maxScore: 49, grade: "D", remark: "PASS" },
            { minScore: 0, maxScore: 39, grade: "F", remark: "NEEDS SUPPORT" },
        ],
    },
];

export const TERM_CYCLE_OPTIONS = [
    { key: "FIRST", label: "First Term" },
    { key: "SECOND", label: "Second Term" },
    { key: "THIRD", label: "Third Term" },
] as const;

export function formatOrdinal(pos?: number | null): string {
    if (!pos || pos <= 0) return "—";
    const s = ["th", "st", "nd", "rd"];
    const v = pos % 100;
    return `${pos}${s[(v - 20) % 10] || s[v] || s[0]!}`;
}

export function validateGradingScaleDraft(
    name: string,
    rules: GradingRuleDraft[]
):
    | {
          ok: true;
          name: string;
          rules: Array<{ minScore: number; maxScore: number; grade: string; remark: string }>;
      }
    | { ok: false; error: string } {
    const cleanName = (name || "").trim();
    if (!cleanName) {
        return { ok: false, error: "Grading scale name is required." };
    }
    if (!Array.isArray(rules) || rules.length === 0) {
        return { ok: false, error: "At least one grade band is required." };
    }

    const normalized: Array<{ minScore: number; maxScore: number; grade: string; remark: string }> =
        [];
    for (const r of rules) {
        const grade = String(r.grade || "").trim().toUpperCase();
        const remark = String(r.remark || "").trim().toUpperCase();
        if (grade === "" || remark === "" || r.minScore === "" || r.maxScore === "") {
            return { ok: false, error: "Please complete every field in all grade bands." };
        }
        const minScore = Number(r.minScore);
        const maxScore = Number(r.maxScore);
        if (Number.isNaN(minScore) || Number.isNaN(maxScore)) {
            return { ok: false, error: "Score boundaries must be valid numbers." };
        }
        if (minScore < 0 || maxScore > 100 || minScore > maxScore) {
            return {
                ok: false,
                error: "Minimum score cannot exceed maximum score in a grade band (0–100).",
            };
        }
        normalized.push({ minScore, maxScore, grade, remark });
    }

    return { ok: true, name: cleanName, rules: normalized };
}

export interface SubjectClassPlacementTarget {
    allArms: boolean;
    specificArms: string[];
}

export interface GroupedSubjectItem {
    key: string;
    name: string;
    status: string;
    instances: any[];
    classSummary: Array<{
        classId: string;
        className: string;
        allArms: boolean;
        armNames: string[];
    }>;
}

export function groupCurriculumSubjects(subjects: any[] = []): GroupedSubjectItem[] {
    const map = new Map<string, GroupedSubjectItem>();
    for (const sub of subjects) {
        const name = String(sub?.name || "").trim();
        if (!name) continue;
        const key = name.toLowerCase();
        if (!map.has(key)) {
            map.set(key, {
                key,
                name,
                status: sub?.status || "ACTIVE",
                instances: [],
                classSummary: [],
            });
        }
        const entry = map.get(key)!;
        entry.instances.push(sub);
        if (sub?.status === "ACTIVE") entry.status = "ACTIVE";
    }

    for (const group of map.values()) {
        const clsMap = new Map<
            string,
            { classId: string; className: string; allArms: boolean; armNames: string[] }
        >();
        for (const inst of group.instances) {
            const cid = inst.classId || inst.class?.id || "";
            if (!cid) continue;
            if (!clsMap.has(cid)) {
                clsMap.set(cid, {
                    classId: cid,
                    className: inst.class?.name || "Class",
                    allArms: false,
                    armNames: [],
                });
            }
            const bucket = clsMap.get(cid)!;
            if (!inst.classArmId) {
                bucket.allArms = true;
            } else if (inst.classArm?.name && !bucket.armNames.includes(inst.classArm.name)) {
                bucket.armNames.push(inst.classArm.name);
            }
        }
        group.classSummary = Array.from(clsMap.values());
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function buildSubjectTargetsFromInstances(
    instances: any[] = []
): Record<string, SubjectClassPlacementTarget> {
    const targets: Record<string, SubjectClassPlacementTarget> = {};
    for (const sub of instances) {
        const cid = sub.classId || sub.class?.id;
        if (!cid) continue;
        if (!targets[cid]) {
            targets[cid] = { allArms: false, specificArms: [] };
        }
        if (sub.classArmId === null || sub.classArmId === undefined) {
            targets[cid].allArms = true;
        } else if (!targets[cid].specificArms.includes(sub.classArmId)) {
            targets[cid].specificArms.push(sub.classArmId);
        }
    }
    return targets;
}

export function flattenSubjectTargetPlacements(
    targets: Record<string, SubjectClassPlacementTarget>
): Array<{ classId: string; classArmId: string | null }> {
    const payload: Array<{ classId: string; classArmId: string | null }> = [];
    for (const [classId, target] of Object.entries(targets)) {
        if (!target) continue;
        if (target.allArms || target.specificArms.length === 0) {
            payload.push({ classId, classArmId: null });
        } else {
            for (const armId of target.specificArms) {
                payload.push({ classId, classArmId: armId });
            }
        }
    }
    return payload;
}

export interface SubmissionFilterParams {
    searchQuery: string;
    categoryFilter: "ALL" | "TERM" | "MOCK";
    periodFilter: string;
    classFilter: string;
    armFilter: string;
    subjectFilter: string;
}

export function filterAdminSubmissions<T extends Record<string, any>>(
    submissions: T[],
    filters: SubmissionFilterParams
): T[] {
    const q = filters.searchQuery.trim().toLowerCase();
    return submissions.filter((sub) => {
        if (filters.categoryFilter === "TERM" && sub.isMock) return false;
        if (filters.categoryFilter === "MOCK" && !sub.isMock) return false;

        if (filters.periodFilter !== "all") {
            const subKey =
                sub.session && sub.term ? `${sub.session.id}::${sub.term.id}` : "";
            if (subKey !== filters.periodFilter) return false;
        }

        if (filters.classFilter !== "all" && sub.class?.id !== filters.classFilter) {
            return false;
        }
        if (filters.armFilter !== "all" && sub.classArm?.id !== filters.armFilter) {
            return false;
        }
        if (filters.subjectFilter !== "all" && sub.subject?.id !== filters.subjectFilter) {
            return false;
        }

        if (q) {
            const haystack = [
                sub.subject?.name || "",
                sub.class?.name || "",
                sub.classArm?.name || "",
                sub.teacherName || "",
                sub.typeLabel || "",
            ]
                .join(" ")
                .toLowerCase();
            if (!haystack.includes(q)) return false;
        }

        return true;
    });
}

export function computeCohortReportStats(
    students: any[] = [],
    publishMap: Record<string, boolean> = {}
) {
    const total = students.length;
    const publishedCount = students.filter((sr) => Boolean(publishMap[sr.student?.id])).length;
    const percentages = students.map((sr) => Number(sr.summary?.percentage ?? 0));
    const mean = total > 0 ? percentages.reduce((a, b) => a + b, 0) / total : 0;
    const maxPct = total > 0 ? Math.max(...percentages) : 0;
    const minPct = total > 0 ? Math.min(...percentages) : 0;
    const passCount = percentages.filter((p) => p >= 50).length;
    const promotedCount = students.filter((sr) => Boolean(sr.summary?.isPromoted)).length;

    return {
        total,
        publishedCount,
        unpublishedCount: total - publishedCount,
        mean,
        maxPct,
        minPct,
        passCount,
        passRate: total > 0 ? Math.round((passCount / total) * 100) : 0,
        promotedCount,
        allPublished: total > 0 && publishedCount === total,
    };
}

export function countMetadataFieldsFilled(settings: Record<string, any> | null | undefined): number {
    if (!settings) return 0;
    return [
        settings.address,
        settings.telephone,
        settings.email,
        settings.slogan,
        settings.nextTermDate,
    ].filter((v) => Boolean(v && String(v).trim())).length;
}

export const PSYCHOMOTOR_LABELS = [
    { key: "psyNeatness", label: "Neatness" },
    { key: "psyHandwriting", label: "Handwriting" },
    { key: "psySports", label: "Sports & Games" },
    { key: "psyCreativity", label: "Creativity" },
    { key: "psyPoliteness", label: "Politeness" },
    { key: "psyPunctuality", label: "Punctuality" },
    { key: "psyVerbalFluency", label: "Speech Fluency" },
] as const;

export const AFFECTIVE_LABELS = [
    { key: "affAttentiveness", label: "Attentiveness" },
    { key: "affHonesty", label: "Honesty" },
    { key: "affCooperation", label: "Cooperation" },
    { key: "affPerseverance", label: "Perseverance" },
] as const;

export function getGradeBadgeClasses(grade?: string | null): string {
    const g = String(grade || "").trim().toUpperCase();
    if (g.startsWith("A")) {
        return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800";
    }
    if (g.startsWith("B")) {
        return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800";
    }
    if (g.startsWith("C")) {
        return "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-800";
    }
    if (g.startsWith("D") || g.startsWith("E")) {
        return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800";
    }
    if (g.startsWith("F")) {
        return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800";
    }
    return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
}

export function getRankBadgeClasses(pos?: number | null): string {
    if (pos === 1) return "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700";
    if (pos === 2) return "bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600";
    if (pos === 3) return "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-700";
    return "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700";
}

export function buildCompiledExportRecord(sr: any, payload: any) {
    return {
        ...sr,
        school: payload?.school,
        term: payload?.term,
        session: payload?.session,
        gradingRules: payload?.gradingRules || [],
        promotionThreshold: payload?.promotionThreshold ?? 40,
    };
}


