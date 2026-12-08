import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatRangeLabel, groupTemplatesByRange } from "./management-comment-groups";
import type { CommentTemplateCandidate } from "./management-comments";

describe("management-comment-groups", () => {
    it("formats range labels and general fallback labels consistently", () => {
        assert.equal(formatRangeLabel(90, 99), "90% – 99%");
        assert.equal(formatRangeLabel(null, null), "General Fallback (Unmatched Scores)");
    });

    it("groups templates by score band descending with General Fallback last", () => {
        const templates: CommentTemplateCandidate[] = [
            { id: "fb", content: "Keep pushing.", minPercentage: null, maxPercentage: null, isActive: true },
            { id: "b80", content: "Very good work.", minPercentage: 80, maxPercentage: 89, isActive: true },
            { id: "b90a", content: "Excellent result!", minPercentage: 90, maxPercentage: 99, isActive: true },
            { id: "b90b", content: "Outstanding performance!", minPercentage: 90, maxPercentage: 99, isActive: true },
            { id: "b90c", content: "Paused 90s comment", minPercentage: 90, maxPercentage: 99, isActive: false },
            { id: "b95", content: "Top scholar!", minPercentage: 95, maxPercentage: 100, isActive: true },
        ];

        const groups = groupTemplatesByRange(templates);
        assert.deepEqual(
            groups.map((g) => g.label),
            [
                "95% – 100%",
                "90% – 99%",
                "80% – 89%",
                "General Fallback (Unmatched Scores)",
            ]
        );
        assert.equal(groups[1]?.activeCount, 2);
        assert.equal(groups[1]?.templates.length, 3);
        assert.equal(groups[3]?.isFallback, true);
    });
});

