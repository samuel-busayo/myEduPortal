import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compileReportSheets } from "./report-sheet-compiler";
import {
    abbreviateSubject,
    getReadableAccentTextColor,
    ordinal,
} from "./report-sheet-types";

const GRADING_RULES = [
    { minScore: 75, maxScore: 100, grade: "A1", remark: "EXCELLENT" },
    { minScore: 70, maxScore: 74.9, grade: "B2", remark: "VERY GOOD" },
    { minScore: 65, maxScore: 69.9, grade: "B3", remark: "GOOD" },
    { minScore: 50, maxScore: 64.9, grade: "C4", remark: "CREDIT" },
    { minScore: 40, maxScore: 49.9, grade: "D7", remark: "PASS" },
    { minScore: 0, maxScore: 39.9, grade: "F9", remark: "FAIL" },
];

const TERMS = [
    { id: "t1", name: "First Term" },
    { id: "t2", name: "Second Term" },
    { id: "t3", name: "Third Term" },
];

const STUDENTS = [
    {
        id: "s1",
        firstName: "Chinedu",
        lastName: "Eze",
        middleName: null,
        admissionNumber: "SCH/001",
        gender: "Male",
        dateOfBirth: null,
        passportPhoto: null,
        classArmId: "armA",
        class: { name: "JSS 3" },
        classArm: { name: "A" },
    },
    {
        id: "s2",
        firstName: "Amina",
        lastName: "Bello",
        middleName: null,
        admissionNumber: "SCH/002",
        gender: "Female",
        dateOfBirth: null,
        passportPhoto: null,
        classArmId: "armA",
        class: { name: "JSS 3" },
        classArm: { name: "A" },
    },
];

const SUBJECTS = [
    { id: "sub_mth", name: "Mathematics" },
    { id: "sub_mus", name: "Music" },
];

describe("report-sheet-types helpers", () => {
    it("formats ordinal ranks and standard secondary subject abbreviations", () => {
        assert.equal(ordinal(1), "1st");
        assert.equal(ordinal(2), "2nd");
        assert.equal(ordinal(3), "3rd");
        assert.equal(ordinal(11), "11th");
        assert.equal(ordinal(21), "21st");
        assert.equal(abbreviateSubject("Christian Religious Studies"), "CRS");
        assert.equal(abbreviateSubject("Cultural & Creative Arts"), "CCA");
        assert.equal(abbreviateSubject("Physical & Health Education"), "PHE");
        assert.notEqual(getReadableAccentTextColor("#c8a84b"), "#c8a84b");
    });
});

describe("report-sheet-compiler", () => {
    it("compiles 2nd Term single-term scores, class avg, and pending promotion status", () => {
        const res = compileReportSheets({
            students: STUDENTS,
            rawSubjects: SUBJECTS,
            allScores: [
                { studentId: "s1", subjectId: "sub_mth", termId: "t2", caScore: 30, examScore: 50, totalScore: 80 },
                { studentId: "s2", subjectId: "sub_mth", termId: "t2", caScore: 20, examScore: 40, totalScore: 60 },
                { studentId: "s1", subjectId: "sub_mus", termId: "t2", caScore: 35, examScore: 55, totalScore: 90 },
                { studentId: "s2", subjectId: "sub_mus", termId: "t2", caScore: 25, examScore: 35, totalScore: 60 },
            ],
            reportDataList: [{ studentId: "s1", daysPresent: 60 }],
            sharedAttendance: { daysOpened: 64 },
            allTerms: TERMS,
            termId: "t2",
            sessionId: "ses1",
            classArmId: "armA",
            gradingRules: GRADING_RULES,
            promotionThreshold: 50,
            principalCommentsEnabled: true,
            activeCommentCategories: [],
            subjectExclusions: [],
            publishStatuses: [{ studentId: "s1", isPublished: true }],
            targetStudentId: "s1",
        });

        assert.equal(res.isThirdTerm, false);
        assert.equal(res.compiled.length, 1);
        const s1 = res.compiled[0]!;
        assert.equal(s1.student.className, "JSS 3");
        assert.equal(s1.student.classArmName, "A");
        assert.equal(s1.summary.percentage, 85);
        assert.equal(s1.summary.grade, "A1");
        assert.equal(s1.summary.isPromoted, false);
        assert.equal(s1.subjectScores[0]?.classAvg, 70);
        assert.equal(s1.subjectScores[0]?.firstTermTotal, undefined);
    });

    it("compiles Nigerian 3rd Term cumulative scores with transfer-safe term averaging", () => {
        const res = compileReportSheets({
            students: STUDENTS,
            rawSubjects: SUBJECTS,
            allScores: [
                // Chinedu Maths: 70 + 80 + 90 -> cumTotal 240, cumAvg 80.0
                { studentId: "s1", subjectId: "sub_mth", termId: "t1", caScore: 28, examScore: 42, totalScore: 70 },
                { studentId: "s1", subjectId: "sub_mth", termId: "t2", caScore: 30, examScore: 50, totalScore: 80 },
                { studentId: "s1", subjectId: "sub_mth", termId: "t3", caScore: 35, examScore: 55, totalScore: 90 },
                // Chinedu Music (joined 2nd term): null + 81 + 85 -> cumTotal 166, cumAvg 83.0
                { studentId: "s1", subjectId: "sub_mus", termId: "t2", caScore: 31, examScore: 50, totalScore: 81 },
                { studentId: "s1", subjectId: "sub_mus", termId: "t3", caScore: 35, examScore: 50, totalScore: 85 },
                // Amina Maths & Music across terms: lowers annual avg below 50 to test promotion & rank
                { studentId: "s2", subjectId: "sub_mth", termId: "t1", caScore: 15, examScore: 25, totalScore: 40 },
                { studentId: "s2", subjectId: "sub_mth", termId: "t2", caScore: 18, examScore: 26, totalScore: 44 },
                { studentId: "s2", subjectId: "sub_mth", termId: "t3", caScore: 18, examScore: 28, totalScore: 46 },
                { studentId: "s2", subjectId: "sub_mus", termId: "t3", caScore: 20, examScore: 32, totalScore: 52 },
            ],
            reportDataList: [],
            sharedAttendance: { daysOpened: 64 },
            allTerms: TERMS,
            termId: "t3",
            sessionId: "ses1",
            classArmId: "armA",
            gradingRules: GRADING_RULES,
            promotionThreshold: 50,
            principalCommentsEnabled: false,
            activeCommentCategories: [],
            subjectExclusions: [],
            publishStatuses: [],
        });

        assert.equal(res.isThirdTerm, true);
        assert.equal(res.compiled.length, 2);

        const s1 = res.compiled[0]!;
        assert.equal(s1.summary.firstTermAverage, 70);
        assert.equal(s1.summary.secondTermAverage, 80.5);
        assert.equal(s1.summary.thirdTermAverage, 87.5);
        assert.equal(s1.summary.annualAverage, 81.5);
        assert.equal(s1.summary.annualGrade, "A1");
        assert.equal(s1.summary.classPosition, 1);
        assert.equal(s1.summary.isPromoted, true);

        const math = s1.subjectScores.find((s) => s.subjectId === "sub_mth")!;
        assert.equal(math.firstTermTotal, 70);
        assert.equal(math.secondTermTotal, 80);
        assert.equal(math.total, 90);
        assert.equal(math.cumulativeTotal, 240);
        assert.equal(math.cumulativeAverage, 80);
        assert.equal(math.cumulativeGrade, "A1");
        assert.equal(math.cumulativeClassAvg, 61.7);

        const music = s1.subjectScores.find((s) => s.subjectId === "sub_mus")!;
        assert.equal(music.firstTermTotal, null);
        assert.equal(music.secondTermTotal, 81);
        assert.equal(music.total, 85);
        assert.equal(music.cumulativeTotal, 166);
        assert.equal(music.cumulativeAverage, 83);
        assert.equal(music.termsCounted, 2);

        const s2 = res.compiled[1]!;
        assert.equal(s2.summary.classPosition, 2);
        assert.equal(s2.summary.isPromoted, false);
    });
});

