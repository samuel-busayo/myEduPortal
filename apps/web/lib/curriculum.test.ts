import assert from "node:assert/strict";
import test from "node:test";
import {
    computeTermTeachingSchedule,
    isWeekOverdueAlertSuppressed,
} from "./curriculum/calendar";
import {
    analyzeSchemeDiagnostics,
    distributeTopicsAcrossWeeks,
    parseSchemeExcelRows,
} from "./curriculum/diagnostics";
import {
    canUserAuthorScheme,
    validateSchemeApprovalAuthority,
} from "./curriculum/access";
import { computeSubjectSchemeCompliance } from "./curriculum/metrics";
import { projectPublishedSchemeForStakeholder } from "./curriculum/workflow";
import { toStakeholderDeliveryLabel } from "./curriculum/constants";

test("Calendar suppresses overdue alerts until Official Week 1 is confirmed and skips full break weeks cleanly", () => {
    const provisional = computeTermTeachingSchedule(
        {
            termStartDate: "2026-09-07",
            resumptionDate: "2026-09-07",
            officialWeekOneStartDate: "2026-09-14",
            weekOneVerified: false,
            plannedTeachingWeeks: 4,
            nonTeachingBlocks: [],
        },
        "2026-10-15"
    );
    assert.equal(provisional.weekOneVerified, false);
    assert.equal(provisional.overdueAlertsSuppressed, true);
    assert.equal(isWeekOverdueAlertSuppressed(provisional, 1), true);

    const verifiedWithBreak = computeTermTeachingSchedule(
        {
            termStartDate: "2026-09-07",
            resumptionDate: "2026-09-07",
            officialWeekOneStartDate: "2026-09-14",
            weekOneVerified: true,
            plannedTeachingWeeks: 3,
            nonTeachingBlocks: [
                {
                    startDate: "2026-09-21",
                    endDate: "2026-09-25",
                    label: "Mid-Term Break",
                    type: "MIDTERM_BREAK",
                },
            ],
        },
        "2026-09-29"
    );
    assert.equal(verifiedWithBreak.weekOneVerified, true);
    assert.equal(verifiedWithBreak.weeks[0]?.effectiveStartDate, "2026-09-14");
    // Week 2 jumps cleanly past the Sept 21-25 full break week to Sept 28 while staying Week 2
    assert.equal(verifiedWithBreak.weeks[1]?.weekNumber, 2);
    assert.equal(verifiedWithBreak.weeks[1]?.effectiveStartDate, "2026-09-28");
    assert.equal(verifiedWithBreak.currentVerifiedWeekNumber, 2);
    assert.equal(isWeekOverdueAlertSuppressed(verifiedWithBreak, 1), false);
    assert.equal(isWeekOverdueAlertSuppressed(verifiedWithBreak, 3), true);
});

test("RBAC prevents FINANCE_BILLS admin from authoring schemes and blocks self-approval unless override enabled", () => {
    const bursar = canUserAuthorScheme({
        userId: "u_bursar",
        role: "ADMIN",
        adminPermissionScope: "FINANCE_BILLS",
        adminPermissions: ["FINANCE_BILLS"],
    });
    assert.equal(bursar.allowed, false);

    const academicAdminSelfDefault = validateSchemeApprovalAuthority({
        reviewerUserId: "u_admin_1",
        reviewerRole: "ADMIN",
        reviewerAdminScope: "ACADEMICS_EXAMS",
        isReviewerHodForDepartment: false,
        schemeStatus: "SUBMITTED_ADMIN",
        authoredByAdminUserId: "u_admin_1",
        allowSingleAdminSchemeOverride: false,
    });
    assert.equal(academicAdminSelfDefault.allowed, false);

    const academicAdminWithOverride = validateSchemeApprovalAuthority({
        reviewerUserId: "u_admin_1",
        reviewerRole: "ADMIN",
        reviewerAdminScope: "ACADEMICS_EXAMS",
        isReviewerHodForDepartment: false,
        schemeStatus: "SUBMITTED_ADMIN",
        authoredByAdminUserId: "u_admin_1",
        allowSingleAdminSchemeOverride: true,
    });
    assert.equal(academicAdminWithOverride.allowed, true);
    assert.equal(academicAdminWithOverride.usedSingleAdminOverride, true);
});

test("Scheme diagnostics, Excel parsing, and topic distribution identify unallocated topics & empty weeks", () => {
    const parsed = parseSchemeExcelRows(
        [
            { Week: "Week 1", Topic: "Fractions", Objectives: "Define fractions\nAdd fractions" },
            { Week: "3", Topic: "Decimals", Subtopic: "Place Value" },
        ],
        4
    );
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0]?.weekNumber, 1);
    assert.deepEqual(parsed[0]?.learningObjectives, ["Define fractions", "Add fractions"]);

    const distributed = distributeTopicsAcrossWeeks({
        topics: [
            { id: "ct1", topic: "Fractions" },
            { id: "ct2", topic: "Percentages", recommendedWeek: 2 },
        ],
        plannedTeachingWeeks: 3,
        existingWeeks: parsed,
    });
    assert.equal(distributed.find((w) => w.weekNumber === 2)?.topic, "Percentages");

    const diag = analyzeSchemeDiagnostics({
        weeks: parsed,
        plannedTeachingWeeks: 3,
        curriculumTopics: [
            { id: "ct1", topic: "Fractions" },
            { id: "ct2", topic: "Percentages", recommendedWeek: 2 },
        ],
    });
    assert.deepEqual(diag.emptyTeachingWeeks, [2]);
    assert.equal(diag.unallocatedCurriculumTopics.length, 1);
});

test("Three-metric compliance separates preparation, approval readiness, and delivery coverage", () => {
    const summary = computeSubjectSchemeCompliance({
        schemeId: "sch_1",
        subjectId: "sub_1",
        subjectName: "Mathematics",
        classId: "cls_1",
        className: "Year 7",
        hasHod: false,
        schemeStatus: "SUBMITTED_ADMIN",
        submittedAt: new Date(Date.now() - 72 * 3600 * 1000),
        plannedTeachingWeeks: 12,
        verifiedActiveWeeksToDate: 4,
        weekOneVerified: true,
        preparedWeekNumbers: [1, 2, 3, 4],
        submittedNoteCount: 4,
        approvedNoteCount: 2,
        taughtWeekCount: 3,
    });
    assert.equal(summary.preparationCoveragePct, 100);
    assert.equal(summary.approvalReadinessPct, 50);
    assert.equal(summary.deliveryCoveragePct, 75);
    assert.equal(summary.pacingStatus, "SLIGHTLY_BEHIND");
    assert.equal(summary.awaitingApprovalOver48h, true);
});

test("Stakeholder firewall blocks draft/unpublished schemes and sanitizes delivery labels cleanly", () => {
    assert.equal(toStakeholderDeliveryLabel("IN_PROGRESS"), "Currently Being Taught");
    assert.equal(toStakeholderDeliveryLabel("TAUGHT"), "Completed");
    assert.equal(toStakeholderDeliveryLabel("NOT_STARTED"), "Planned");

    const blockedDraft = projectPublishedSchemeForStakeholder({
        scheme: {
            id: "s1",
            status: "DRAFT",
            publishedToStudents: true,
            publishedToParents: true,
            currentVersion: 1,
            subjectId: "sub1",
            subjectName: "Physics",
            classId: "c1",
            className: "SS1",
            sessionName: "2026/2027",
            termName: "First Term",
            weeks: [],
        },
        audience: "STUDENT",
    });
    assert.equal(blockedDraft, null);

    const visiblePublished = projectPublishedSchemeForStakeholder({
        scheme: {
            id: "s2",
            status: "APPROVED",
            publishedToStudents: true,
            publishedToParents: false,
            currentVersion: 2,
            subjectId: "sub1",
            subjectName: "Physics",
            classId: "c1",
            className: "SS1",
            sessionName: "2026/2027",
            termName: "First Term",
            weeks: [
                {
                    id: "w1",
                    weekNumber: 1,
                    topic: "Measurement",
                    subtopic: "SI Units",
                    learningObjectivesJson: ["Identify fundamental quantities"],
                    deliveryStatus: "IN_PROGRESS",
                },
            ],
        },
        audience: "STUDENT",
    });
    assert.ok(visiblePublished);
    assert.equal(visiblePublished.weeks[0]?.deliveryLabel, "Currently Being Taught");
    assert.equal("reviews" in (visiblePublished as unknown as Record<string, unknown>), false);
    assert.equal("compliance" in (visiblePublished as unknown as Record<string, unknown>), false);

    // Parent audience stays hidden until publishedToParents === true
    const parentHidden = projectPublishedSchemeForStakeholder({
        scheme: {
            id: "s2",
            status: "APPROVED",
            publishedToStudents: true,
            publishedToParents: false,
            currentVersion: 2,
            subjectId: "sub1",
            subjectName: "Physics",
            classId: "c1",
            className: "SS1",
            sessionName: "2026/2027",
            termName: "First Term",
            weeks: [],
        },
        audience: "PARENT",
    });
    assert.equal(parentHidden, null);
});
