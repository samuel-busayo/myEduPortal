import type { CommentTemplateCandidate } from "./management-comments";

export interface RangePoolGroup {
    key: string;
    minPercentage: number | null;
    maxPercentage: number | null;
    label: string;
    isFallback: boolean;
    templates: CommentTemplateCandidate[];
    activeCount: number;
}

export function formatRangeLabel(
    minPct: number | null | undefined,
    maxPct: number | null | undefined
): string {
    if (
        minPct === null ||
        minPct === undefined ||
        maxPct === null ||
        maxPct === undefined
    ) {
        return "General Fallback (Unmatched Scores)";
    }
    return `${minPct}% – ${maxPct}%`;
}

export function groupTemplatesByRange(
    templates: CommentTemplateCandidate[]
): RangePoolGroup[] {
    const map = new Map<string, RangePoolGroup>();

    for (const tpl of templates || []) {
        const hasMin = tpl.minPercentage !== null && tpl.minPercentage !== undefined;
        const hasMax = tpl.maxPercentage !== null && tpl.maxPercentage !== undefined;
        const minVal = hasMin && hasMax ? tpl.minPercentage! : null;
        const maxVal = hasMin && hasMax ? tpl.maxPercentage! : null;
        const key = minVal === null ? "fallback" : `${minVal}:${maxVal}`;

        let existing = map.get(key);
        if (!existing) {
            existing = {
                key,
                minPercentage: minVal,
                maxPercentage: maxVal,
                label: formatRangeLabel(minVal, maxVal),
                isFallback: minVal === null,
                templates: [],
                activeCount: 0,
            };
            map.set(key, existing);
        }

        existing.templates.push(tpl);
        if (tpl.isActive) {
            existing.activeCount += 1;
        }
    }

    return Array.from(map.values()).sort((a, b) => {
        if (a.isFallback !== b.isFallback) return a.isFallback ? 1 : -1;
        if (a.minPercentage !== b.minPercentage) {
            return (b.minPercentage ?? -1) - (a.minPercentage ?? -1);
        }
        return (b.maxPercentage ?? -1) - (a.maxPercentage ?? -1);
    });
}

