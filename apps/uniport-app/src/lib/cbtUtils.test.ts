import { describe, expect, it } from "vitest";
import {
    computeAssessmentStats,
    filterAssessmentRecords,
    getAssessmentStatusBadge,
    getAssessmentWindowState,
    getOptionDisplayLetter,
    getOptionIssue,
    hasRichContent,
    isExamNotStarted,
    isExamWindowClosed,
    parseCombinedTxtContent,
    parsePracticalTxtContent,
    parseTxtContent,
    resolveDefaultAcademicWindow,
    resolveUniPortTargetArms,
    validateMcqOptionSetDraft,
} from "./cbtUtils";

describe("cbtUtils", () => {
    it("parses standard CBT MCQ files and combined CBE files accurately", () => {
        const cbtTxt = `1. What is the chemical symbol for Water?
A. CO2
B. H2O
C. O2
D. NaCl
Answer: B`;
        const res = parseTxtContent(cbtTxt);
        expect(res.errors).toHaveLength(0);
        expect(res.questions).toHaveLength(1);
        expect(res.questions[0]?.options.find((o) => o.isCorrect)?.label).toBe("B");

        const cbeTxt = `SECTION A: MCQ
1. Simplify 2 + 3.
A. 4
B. 5
C. 6
D. 7
Answer: B

SECTION B: PRACTICAL
2. Create an Excel payroll table.
File: Upload workbook as .xlsx`;
        const cbe = parseCombinedTxtContent(cbeTxt);
        expect(cbe.questions).toHaveLength(2);
        expect(cbe.questions[0]?.questionType).toBe("MCQ");
        expect(cbe.questions[1]?.questionType).toBe("PRACTICAL");
        expect(cbe.questions[1]?.filePrompt).toContain(".xlsx");

        const practical = parsePracticalTxtContent(`1. Write a Python loop.\nFile: script.py`);
        expect(practical.questions).toHaveLength(1);
        expect(practical.questions[0]?.questionType).toBe("PRACTICAL");
    });

    it("detects option gaps and accepts rich-image/formula option bodies", () => {
        expect(getOptionIssue([{ label: "A" }, { label: "B" }, { label: "D" }])?.level).toBe(
            "error"
        );
        expect(getOptionIssue([{ label: "A" }, { label: "B" }, { label: "C" }])?.level).toBe(
            "warn"
        );
        expect(
            getOptionIssue([{ label: "A" }, { label: "B" }, { label: "C" }, { label: "D" }])
        ).toBeNull();

        expect(hasRichContent('<p><img src="data:image/png;base64,AAA" /></p>')).toBe(true);
        expect(hasRichContent('<p><span class="ql-formula" data-value="\\frac{1}{2}"></span></p>')).toBe(
            true
        );
        expect(hasRichContent("<p>   </p>")).toBe(false);

        const valid = validateMcqOptionSetDraft([
            { label: "A", body: "<p>Opt 1</p>", isCorrect: true },
            { label: "B", body: '<img src="x" />', isCorrect: false },
            { label: "C", body: "Opt 3", isCorrect: false },
            { label: "D", body: "Opt 4", isCorrect: false },
        ]);
        expect(valid).toBeNull();
    });

    it("computes cohort stats and filters by class, format, status, and term date window", () => {
        const now = Date.now();
        const items = [
            {
                id: "1",
                title: "Mid-Term Maths",
                assessmentType: "CBT",
                classId: "cls-1",
                status: "PUBLISHED",
                passMark: 50,
                startAt: new Date(now - 3600_000).toISOString(),
                endAt: new Date(now + 3600_000).toISOString(),
                subject: { name: "Mathematics" },
                class: { name: "JSS 1", _count: { students: 2 } },
                _count: { questions: 10, submissions: 2 },
                submissions: [
                    { studentId: "s1", status: "GRADED", percentage: 80, submissionMethod: "NORMAL" },
                    { studentId: "s2", status: "GRADED", percentage: 40, submissionMethod: "TIMEOUT" },
                ],
            },
            {
                id: "2",
                title: "ICT Spreadsheet Lab",
                assessmentType: "ASSIGNMENT_CBP",
                classId: "cls-2",
                status: "DRAFT",
                passMark: 50,
                startAt: "2025-02-01T08:00:00Z",
                endAt: "2025-02-02T08:00:00Z",
                subject: { name: "ICT" },
                class: { name: "SS 1", _count: { students: 1 } },
                _count: { questions: 2, submissions: 1 },
                submissions: [{ studentId: "s3", status: "SUBMITTED", percentage: null }],
            },
        ];

        const stats = computeAssessmentStats(items);
        expect(stats.totalCount).toBe(2);
        expect(stats.activeCount).toBe(1);
        expect(stats.draftCount).toBe(1);
        expect(stats.avgScore).toBe(60);
        expect(stats.passRate).toBe(50);
        expect(stats.pendingManualGrading).toBe(1);
        expect(stats.bands.distinction).toBe(1);
        expect(stats.bands.weakPass).toBe(1);

        const filtered = filterAssessmentRecords(items, {
            searchQuery: "maths",
            selectedClassId: "cls-1",
            selectedSessionId: "all",
            selectedTermId: "all",
            selectedStatus: "ACTIVE",
            selectedType: "CBT",
        });
        expect(filtered).toHaveLength(1);
        expect(filtered[0]?.id).toBe("1");
    });

    it("formats sequential display letters for shuffled options cleanly", () => {
        expect(getOptionDisplayLetter(0)).toBe("A");
        expect(getOptionDisplayLetter(1)).toBe("B");
        expect(getOptionDisplayLetter(2)).toBe("C");
        expect(getOptionDisplayLetter(3)).toBe("D");
        expect(getOptionDisplayLetter(26)).toBe("AA");
        expect(getOptionDisplayLetter(-1)).toBe("");
    });

    it("keeps published/active future assessments as Scheduled and excludes them from active counts", () => {
        const now = Date.now();
        const upcomingPublished = {
            id: "future-1",
            title: "Next Week Physics CBT",
            assessmentType: "CBT",
            classId: "cls-1",
            status: "PUBLISHED",
            passMark: 50,
            startAt: new Date(now + 3600_000).toISOString(),
            endAt: new Date(now + 7200_000).toISOString(),
            subject: { name: "Physics" },
            class: { name: "SS 2", _count: { students: 10 } },
            _count: { questions: 20, submissions: 0 },
            submissions: [],
        };
        const upcomingActiveFlagged = {
            ...upcomingPublished,
            id: "future-2",
            status: "ACTIVE",
        };
        const liveExam = {
            ...upcomingPublished,
            id: "live-1",
            status: "PUBLISHED",
            startAt: new Date(now - 1800_000).toISOString(),
            endAt: new Date(now + 3600_000).toISOString(),
        };
        const endedExam = {
            ...upcomingPublished,
            id: "ended-1",
            status: "PUBLISHED",
            startAt: new Date(now - 7200_000).toISOString(),
            endAt: new Date(now - 3600_000).toISOString(),
        };

        expect(isExamNotStarted(upcomingPublished, now)).toBe(true);
        expect(isExamWindowClosed(upcomingPublished, now)).toBe(false);
        expect(getAssessmentWindowState(upcomingPublished, now)).toMatchObject({
            phase: "UPCOMING",
            isUpcoming: true,
            isLive: false,
            isClosed: false,
        });
        expect(getAssessmentWindowState(upcomingActiveFlagged, now).phase).toBe("UPCOMING");
        expect(getAssessmentStatusBadge(upcomingPublished)).toEqual({
            label: "Scheduled",
            tone: "published",
        });
        expect(getAssessmentStatusBadge(upcomingActiveFlagged)).toEqual({
            label: "Scheduled",
            tone: "published",
        });
        expect(getAssessmentStatusBadge(liveExam)).toEqual({
            label: "Active Now",
            tone: "live",
        });
        expect(getAssessmentStatusBadge(endedExam)).toEqual({
            label: "Window Ended",
            tone: "closed",
        });

        const cohort = [upcomingPublished, upcomingActiveFlagged, liveExam, endedExam];
        const stats = computeAssessmentStats(cohort);
        expect(stats.activeCount).toBe(1);

        const activeFiltered = filterAssessmentRecords(cohort, {
            searchQuery: "",
            selectedClassId: "all",
            selectedSessionId: "all",
            selectedTermId: "all",
            selectedStatus: "ACTIVE",
            selectedType: "all",
        });
        expect(activeFiltered.map((x) => x.id)).toEqual(["live-1"]);
    });

    it("resolves and compacts multi-arm assessment targets naturally", () => {
        const all = resolveUniPortTargetArms({
            arms: [{ id: "1", name: "Gold" }],
            targetArmIds: [],
        });
        expect(all).toEqual({
            isAllArms: true,
            armNames: [],
            inlineText: "All Arms",
            countLabel: null,
        });

        const multi = resolveUniPortTargetArms({
            arms: [
                { id: "1", name: "Ruby" },
                { id: "2", name: "Emerald" },
                { id: "3", name: "Diamond" },
            ],
            targetArmIds: ["1", "2", "3"],
        });
        expect(multi).toEqual({
            isAllArms: false,
            armNames: ["Diamond", "Emerald", "Ruby"],
            inlineText: "Diamond, Emerald +1",
            countLabel: "3",
        });
    });

    it("resolves active term default and filters assessment records by term date window", () => {
        const sessions = [
            {
                id: "s-curr",
                name: "2026/2027",
                isActive: true,
                terms: [
                    {
                        id: "t-curr",
                        name: "First Term",
                        sessionId: "s-curr",
                        startDate: "2026-09-01T00:00:00Z",
                        endDate: "2026-12-20T00:00:00Z",
                        isActive: true,
                    },
                ],
            },
            {
                id: "s-prev",
                name: "2025/2026",
                isActive: false,
                terms: [
                    {
                        id: "t-prev",
                        name: "Third Term",
                        sessionId: "s-prev",
                        startDate: "2026-04-20T00:00:00Z",
                        endDate: "2026-07-25T00:00:00Z",
                        isActive: false,
                    },
                ],
            },
        ];

        const win = resolveDefaultAcademicWindow(sessions);
        expect(win.defaultSessionId).toBe("s-curr");
        expect(win.defaultTermId).toBe("t-curr");

        const items = [
            {
                id: "curr-exam",
                title: "Bio Test",
                classId: "c1",
                status: "PUBLISHED",
                startAt: "2026-10-12T09:00:00Z",
                endAt: "2026-10-13T09:00:00Z",
            },
            {
                id: "prev-exam",
                title: "Old Term Bio",
                classId: "c1",
                status: "CLOSED",
                startAt: "2026-06-05T09:00:00Z",
                endAt: "2026-06-06T09:00:00Z",
            },
        ];

        const activeOnly = filterAssessmentRecords(items, {
            searchQuery: "",
            selectedClassId: "all",
            selectedSessionId: win.defaultSessionId,
            selectedTermId: win.defaultTermId,
            activeTermId: win.activeTermId,
            selectedStatus: "all",
            selectedType: "all",
            sessions,
            terms: win.allTerms,
        });
        expect(activeOnly.map((x) => x.id)).toEqual(["curr-exam"]);
    });
});

