import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    findMatchingCommentPool,
    normalizePercentageRange,
    pickRandomCommentContentForStudent,
    resolveManagementCommentsForStudent,
    validateCommentContent,
    type CommentCategoryWithTemplates,
} from "./management-comments";

describe("management-comments range validation", () => {
    it("normalizes empty bounds to fallback null/null and validates numeric bands", () => {
        assert.deepEqual(normalizePercentageRange("", ""), {
            ok: true,
            minPercentage: null,
            maxPercentage: null,
        });
        assert.deepEqual(normalizePercentageRange(90, 99), {
            ok: true,
            minPercentage: 90,
            maxPercentage: 99,
        });
        assert.equal(normalizePercentageRange(90, "").ok, false);
        assert.equal(normalizePercentageRange(95, 80).ok, false);
        assert.equal(normalizePercentageRange(-5, 50).ok, false);
        assert.equal(normalizePercentageRange(50, 105).ok, false);
    });

    it("enforces non-empty text and max 20 words", () => {
        assert.equal(validateCommentContent("   ").ok, false);
        assert.deepEqual(
            validateCommentContent("Excellent work! Keep soaring higher."),
            {
                ok: true,
                content: "Excellent work! Keep soaring higher.",
            }
        );
        const twentyOne = Array.from({ length: 21 }, (_, i) => `w${i}`).join(" ");
        assert.equal(validateCommentContent(twentyOne).ok, false);
    });
});

describe("management-comments percentage matching & randomized selection", () => {
    const sampleCategory: CommentCategoryWithTemplates = {
        id: "cat_principal",
        name: "Principal's Remark",
        commenterName: "Dr. A. Bello",
        signatureUrl: "/uploads/signatures/p.png",
        randomSeed: 0,
        isActive: true,
        templates: [
            {
                id: "t1",
                content: "Outstanding scholarship! Keep leading the class.",
                minPercentage: 90,
                maxPercentage: 99,
                isActive: true,
            },
            {
                id: "t2",
                content: "Exceptional excellence! Keep shining brightly.",
                minPercentage: 90,
                maxPercentage: 99,
                isActive: true,
            },
            {
                id: "t3",
                content: "Remarkable distinction across subjects. Proud of you!",
                minPercentage: 90,
                maxPercentage: 99,
                isActive: true,
            },
            {
                id: "t4",
                content: "Paused top remark that should not be drawn.",
                minPercentage: 90,
                maxPercentage: 99,
                isActive: false,
            },
            {
                id: "t5",
                content: "Very commendable performance. Aim for distinction!",
                minPercentage: 80,
                maxPercentage: 89,
                isActive: true,
            },
            {
                id: "t6",
                content: "Narrow elite band for 95-100 students.",
                minPercentage: 95,
                maxPercentage: 100,
                isActive: true,
            },
            {
                id: "t7",
                content: "General encouragement fallback remark.",
                minPercentage: null,
                maxPercentage: null,
                isActive: true,
            },
        ],
    };

    it("selects exact range pool and ignores inactive templates", () => {
        const pool = findMatchingCommentPool(sampleCategory.templates, 92.3);
        assert.deepEqual(
            pool.map((t) => t.id),
            ["t1", "t2", "t3"]
        );
    });

    it("handles fractional gaps between integer ranges via rounded score fallback", () => {
        assert.deepEqual(
            findMatchingCommentPool(sampleCategory.templates, 89.6).map((t) => t.id),
            ["t1", "t2", "t3"]
        );
        assert.deepEqual(
            findMatchingCommentPool(sampleCategory.templates, 89.4).map((t) => t.id),
            ["t5"]
        );
    });

    it("prefers narrowest matching band when ranges overlap and falls back when unmatched", () => {
        assert.deepEqual(
            findMatchingCommentPool(sampleCategory.templates, 96).map((t) => t.id),
            ["t6"]
        );
        assert.deepEqual(
            findMatchingCommentPool(sampleCategory.templates, 42).map((t) => t.id),
            ["t7"]
        );
    });

    it("assigns randomized comments across students in 90-99% while remaining consistent per student", () => {
        const picks = new Set<string>();
        for (let i = 0; i < 30; i++) {
            const first = pickRandomCommentContentForStudent({
                category: sampleCategory,
                percentage: 93.1,
                studentId: `stu_${i}`,
                termId: "term_1",
                sessionId: "ses_1",
            });
            const second = pickRandomCommentContentForStudent({
                category: sampleCategory,
                percentage: 93.1,
                studentId: `stu_${i}`,
                termId: "term_1",
                sessionId: "ses_1",
            });
            assert.ok(first);
            assert.equal(first, second);
            if (first) picks.add(first);
        }
        assert.ok(picks.size >= 2);
    });

    it("produces fresh distributions when randomSeed is incremented", () => {
        const before = Array.from({ length: 12 }, (_, i) =>
            pickRandomCommentContentForStudent({
                category: { ...sampleCategory, randomSeed: 0 },
                percentage: 92,
                studentId: `stu_${i}`,
                termId: "t1",
                sessionId: "s1",
            })
        );
        const after = Array.from({ length: 12 }, (_, i) =>
            pickRandomCommentContentForStudent({
                category: { ...sampleCategory, randomSeed: 1 },
                percentage: 92,
                studentId: `stu_${i}`,
                termId: "t1",
                sessionId: "s1",
            })
        );
        assert.notDeepEqual(after, before);
    });

    it("returns empty array when principalCommentsEnabled is false", () => {
        assert.deepEqual(
            resolveManagementCommentsForStudent({
                categories: [sampleCategory],
                percentage: 92,
                studentId: "stu_1",
                termId: "t1",
                sessionId: "s1",
                principalCommentsEnabled: false,
            }),
            []
        );
    });
});
