import assert from "node:assert/strict";
import test from "node:test";
import {
    buildDirectorAcademicPeriodOptions,
    computeDirectorExamSummaries,
    filterAssessmentsByAcademicWindow,
    filterDirectorExamsByPeriod,
    resolveDefaultAcademicWindow,
} from "./cbt-category";
import { summarizeParentAssessments } from "./parent-analytics-utils";

const SESSIONS = [
    {
        id: "sess_26",
        name: "2026/2027",
        startDate: "2026-09-01T00:00:00.000Z",
        endDate: "2027-07-25T00:00:00.000Z",
        isActive: true,
        terms: [
            {
                id: "term_first",
                name: "First Term",
                sessionId: "sess_26",
                startDate: "2026-09-01T00:00:00.000Z",
                endDate: "2026-12-20T00:00:00.000Z",
                isActive: true,
            },
            {
                id: "term_second",
                name: "Second Term",
                sessionId: "sess_26",
                startDate: "2027-01-10T00:00:00.000Z",
                endDate: "2027-04-05T00:00:00.000Z",
                isActive: false,
            },
        ],
    },
    {
        id: "sess_25",
        name: "2025/2026",
        startDate: "2025-09-01T00:00:00.000Z",
        endDate: "2026-07-25T00:00:00.000Z",
        isActive: false,
        terms: [
            {
                id: "term_prev_third",
                name: "Third Term",
                sessionId: "sess_25",
                startDate: "2026-04-20T00:00:00.000Z",
                endDate: "2026-07-25T00:00:00.000Z",
                isActive: false,
            },
        ],
    },
];

test("resolveDefaultAcademicWindow defaults to active session & active term when set", () => {
    const res = resolveDefaultAcademicWindow(SESSIONS);
    assert.equal(res.activeSessionId, "sess_26");
    assert.equal(res.activeTermId, "term_first");
    assert.equal(res.defaultSessionId, "sess_26");
    assert.equal(res.defaultTermId, "term_first");
    assert.equal(res.allTerms.length, 3);
});

test("resolveDefaultAcademicWindow falls back to 'all' when no active term/session exists", () => {
    const inactive = SESSIONS.map((s) => ({
        ...s,
        isActive: false,
        terms: s.terms.map((t) => ({ ...t, isActive: false })),
    }));
    const res = resolveDefaultAcademicWindow(inactive);
    assert.equal(res.activeSessionId, null);
    assert.equal(res.activeTermId, null);
    assert.equal(res.defaultSessionId, "all");
    assert.equal(res.defaultTermId, "all");
});

test("filterAssessmentsByAcademicWindow isolates active term while keeping currently live boundary assessments", () => {
    const now = Date.parse("2026-10-15T12:00:00.000Z");
    const items = [
        {
            id: "old_term",
            status: "CLOSED",
            startAt: "2026-05-10T09:00:00.000Z",
            endAt: "2026-05-12T09:00:00.000Z",
        },
        {
            id: "current_term",
            status: "PUBLISHED",
            startAt: "2026-10-10T09:00:00.000Z",
            endAt: "2026-10-20T09:00:00.000Z",
        },
        {
            id: "live_early_start",
            status: "ACTIVE",
            startAt: "2026-08-29T09:00:00.000Z",
            endAt: "2026-10-25T09:00:00.000Z",
        },
    ];

    const activeTermOnly = filterAssessmentsByAcademicWindow(items, {
        sessions: SESSIONS,
        selectedSessionId: "sess_26",
        selectedTermId: "term_first",
        activeTermId: "term_first",
        now,
    });
    assert.deepEqual(
        activeTermOnly.map((x) => x.id),
        ["current_term", "live_early_start"]
    );

    const prevTermOnly = filterAssessmentsByAcademicWindow(items, {
        sessions: SESSIONS,
        selectedSessionId: "sess_25",
        selectedTermId: "term_prev_third",
        activeTermId: "term_first",
        now,
    });
    assert.deepEqual(
        prevTermOnly.map((x) => x.id),
        ["old_term"]
    );

    const allItems = filterAssessmentsByAcademicWindow(items, {
        sessions: SESSIONS,
        selectedSessionId: "all",
        selectedTermId: "all",
        activeTermId: "term_first",
        now,
    });
    assert.equal(allItems.length, 3);
});

test("filterAssessmentsByAcademicWindow passes records through when active term dates are missing", () => {
    const partialSessions = [
        {
            id: "s1",
            name: "2026/2027",
            isActive: true,
            terms: [{ id: "t1", name: "First Term", sessionId: "s1", isActive: true }],
        },
    ];
    const items = [{ id: "e1", status: "PUBLISHED", startAt: "2026-10-01T10:00:00.000Z" }];
    const filtered = filterAssessmentsByAcademicWindow(items, {
        sessions: partialSessions,
        selectedSessionId: "s1",
        selectedTermId: "t1",
        activeTermId: "t1",
    });
    assert.equal(filtered.length, 1);
});

test("Director cross-campus period options and summaries recompute accurately per period", () => {
    const campuses = [
        { id: "c1", campusName: "Ipaja Campus", sessions: SESSIONS },
        {
            id: "c2",
            campusName: "Isolo Campus",
            sessions: [
                {
                    id: "c2_s26",
                    name: "2026/2027",
                    startDate: "2026-09-05T00:00:00.000Z",
                    endDate: "2027-07-25T00:00:00.000Z",
                    isActive: true,
                    terms: [
                        {
                            id: "c2_t1",
                            name: "First Term",
                            sessionId: "c2_s26",
                            startDate: "2026-09-05T00:00:00.000Z",
                            endDate: "2026-12-20T00:00:00.000Z",
                            isActive: true,
                        },
                    ],
                },
            ],
        },
    ];

    const periodMeta = buildDirectorAcademicPeriodOptions(campuses);
    assert.equal(periodMeta.defaultPeriodKey, "ACTIVE_TERM");
    assert.ok(periodMeta.options.some((o) => o.key === "ALL"));
    assert.ok(periodMeta.options.some((o) => o.key === "TERM::2025/2026::third term"));

    const exams = [
        {
            id: "ex_curr",
            campusId: "c1",
            status: "PUBLISHED",
            startAt: "2026-10-05T09:00:00.000Z",
            endAt: "2026-10-06T09:00:00.000Z",
            questionCount: 20,
            submissionsCount: 10,
            gradedCount: 10,
            passCount: 8,
            avgPercentage: 72,
        },
        {
            id: "ex_past",
            campusId: "c1",
            status: "CLOSED",
            startAt: "2026-05-15T09:00:00.000Z",
            endAt: "2026-05-16T09:00:00.000Z",
            questionCount: 30,
            submissionsCount: 40,
            gradedCount: 40,
            passCount: 20,
            avgPercentage: 54,
        },
    ];

    const now = Date.parse("2026-10-05T10:00:00.000Z");
    const activeOnly = filterDirectorExamsByPeriod(exams, campuses, "ACTIVE_TERM", now);
    assert.deepEqual(
        activeOnly.map((e) => e.id),
        ["ex_curr"]
    );

    const summary = computeDirectorExamSummaries(activeOnly, campuses, now);
    assert.equal(summary.kpis.totalExams, 1);
    assert.equal(summary.kpis.totalQuestions, 20);
    assert.equal(summary.kpis.overallMeanPct, 72);
    assert.equal(summary.kpis.overallPassRate, 80);
});

test("summarizeParentAssessments recalculates KPIs, subject breakdown, and insights cleanly", () => {
    const res = summarizeParentAssessments([
        {
            examId: "1",
            title: "Midterm CBT",
            subjectId: "math",
            subjectName: "Mathematics",
            isAssignment: false,
            attemptStatus: "GRADED",
            wardPercentage: 85,
            classAveragePct: 68,
        },
        {
            examId: "2",
            title: "Lab Homework",
            subjectId: "sci",
            subjectName: "Basic Science",
            isAssignment: true,
            attemptStatus: "PENDING_GRADING",
            wardPercentage: null,
            classAveragePct: null,
        },
    ]);
    assert.equal(res.summary.totalAssessments, 2);
    assert.equal(res.summary.overallWardAvgPct, 85);
    assert.equal(res.summary.overallClassAvgPct, 68);
    assert.equal(res.summary.aboveAverageCount, 1);
    assert.equal(res.subjectBreakdown.length, 2);
    assert.ok(res.insights.some((i) => i.title === "Outperforming Class Benchmark"));
});

