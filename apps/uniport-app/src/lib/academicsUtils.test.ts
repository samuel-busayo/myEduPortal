import { describe, expect, it } from "vitest";
import {
    buildSubjectTargetsFromInstances,
    computeCohortReportStats,
    countMetadataFieldsFilled,
    filterAdminSubmissions,
    flattenSubjectTargetPlacements,
    formatOrdinal,
    GRADING_SCALE_PRESETS,
    groupCurriculumSubjects,
    validateGradingScaleDraft,
} from "./academicsUtils";

describe("academicsUtils curriculum & grading helpers", () => {
    it("formats ordinals matching Web Report Sheets table", () => {
        expect(formatOrdinal(1)).toBe("1st");
        expect(formatOrdinal(2)).toBe("2nd");
        expect(formatOrdinal(3)).toBe("3rd");
        expect(formatOrdinal(11)).toBe("11th");
        expect(formatOrdinal(22)).toBe("22nd");
        expect(formatOrdinal(null)).toBe("—");
    });

    it("validates custom grading scales and normalizes bands", () => {
        const waec = GRADING_SCALE_PRESETS[1]!;
        const valid = validateGradingScaleDraft(waec.name, waec.rules);
        expect(valid.ok).toBe(true);

        const blankName = validateGradingScaleDraft("  ", waec.rules);
        expect(blankName).toEqual({ ok: false, error: "Grading scale name is required." });

        const inverted = validateGradingScaleDraft("Bad Scale", [
            { minScore: 80, maxScore: 50, grade: "A", remark: "GOOD" },
        ]);
        expect(inverted.ok).toBe(false);

        const normalized = validateGradingScaleDraft("Test Scale", [
            { minScore: "70", maxScore: "100", grade: " a ", remark: " excellent " },
        ]);
        expect(normalized).toEqual({
            ok: true,
            name: "Test Scale",
            rules: [{ minScore: 70, maxScore: 100, grade: "A", remark: "EXCELLENT" }],
        });
    });

    it("groups subjects by name and converts arm allocations to and from sync payloads", () => {
        const grouped = groupCurriculumSubjects([
            {
                id: "s1",
                name: "Mathematics",
                classId: "c1",
                classArmId: null,
                status: "ACTIVE",
                class: { id: "c1", name: "J.S.S. 1" },
                classArm: null,
            },
            {
                id: "s2",
                name: "mathematics",
                classId: "c2",
                classArmId: "a1",
                status: "ACTIVE",
                class: { id: "c2", name: "J.S.S. 2" },
                classArm: { id: "a1", name: "Gold" },
            },
        ]);

        expect(grouped).toHaveLength(1);
        expect(grouped[0]?.classSummary).toEqual([
            { classId: "c1", className: "J.S.S. 1", allArms: true, armNames: [] },
            { classId: "c2", className: "J.S.S. 2", allArms: false, armNames: ["Gold"] },
        ]);

        const targets = buildSubjectTargetsFromInstances(grouped[0]!.instances);
        expect(flattenSubjectTargetPlacements(targets)).toEqual([
            { classId: "c1", classArmId: null },
            { classId: "c2", classArmId: "a1" },
        ]);
    });
});

describe("academicsUtils submissions & report cohort KPIs", () => {
    it("filters term and mock score submissions across category, period, class, arm, and query", () => {
        const rows = [
            {
                id: "1",
                isMock: false,
                typeLabel: "Term Results",
                subject: { id: "sub1", name: "English" },
                class: { id: "cls1", name: "J.S.S. 1" },
                classArm: { id: "arm1", name: "Gold" },
                session: { id: "ses1", name: "2026/2027" },
                term: { id: "trm1", name: "First Term" },
                teacherName: "Mrs. Obi",
            },
            {
                id: "2",
                isMock: true,
                typeLabel: "Mock 1",
                subject: { id: "sub2", name: "Physics" },
                class: { id: "cls2", name: "S.S.S. 3" },
                classArm: null,
                session: { id: "ses1", name: "2026/2027" },
                term: { id: "trm1", name: "First Term" },
                teacherName: "Mr. Ade",
            },
        ];

        expect(
            filterAdminSubmissions(rows, {
                searchQuery: "ade",
                categoryFilter: "MOCK",
                periodFilter: "ses1::trm1",
                classFilter: "all",
                armFilter: "all",
                subjectFilter: "all",
            })
        ).toHaveLength(1);

        expect(
            filterAdminSubmissions(rows, {
                searchQuery: "",
                categoryFilter: "TERM",
                periodFilter: "all",
                classFilter: "cls2",
                armFilter: "all",
                subjectFilter: "all",
            })
        ).toHaveLength(0);
    });

    it("computes cohort report KPIs and metadata completion count accurately", () => {
        const stats = computeCohortReportStats(
            [
                { student: { id: "st1" }, summary: { percentage: 80, isPromoted: true } },
                { student: { id: "st2" }, summary: { percentage: 40, isPromoted: false } },
            ],
            { st1: true, st2: false }
        );

        expect(stats).toMatchObject({
            total: 2,
            publishedCount: 1,
            unpublishedCount: 1,
            mean: 60,
            minPct: 40,
            maxPct: 80,
            passCount: 1,
            passRate: 50,
            promotedCount: 1,
            allPublished: false,
        });

        expect(
            countMetadataFieldsFilled({
                address: "10 School Rd",
                telephone: "080123",
                email: "",
                slogan: "Knowledge",
                nextTermDate: "Sept 2026",
            })
        ).toBe(4);
    });
});

