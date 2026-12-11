import { describe, expect, it } from "vitest";
import {
    buildCsvBlobContent,
    computeDirectorReportCohortStats,
    computeMedian,
    computeStdDev,
    mapDirectorBroadsheetPayloads,
} from "./directorUtils";

describe("directorUtils", () => {
    it("computes median and standard deviation accurately", () => {
        expect(computeMedian([])).toBe(0);
        expect(computeMedian([72])).toBe(72);
        expect(computeMedian([50, 90, 70])).toBe(70);
        expect(computeMedian([60, 70, 80, 90])).toBe(75);
        expect(computeMedian([61, 62])).toBe(61.5);

        expect(computeStdDev([], 0)).toBe(0);
        expect(computeStdDev([80], 80)).toBe(0);
        expect(computeStdDev([60, 80], 70)).toBe(10);
    });

    it("computes report card cohort statistics, attendance ratio, grade breakdown, and subject averages", () => {
        const students = [
            {
                student: { id: "s1" },
                isPublished: true,
                attendance: { daysOpened: 100, daysPresent: 90 },
                summary: { totalObtainable: 200, percentage: 80, grade: "A" },
                subjectScores: [
                    { subjectId: "sub1", subjectName: "Mathematics", total: 85 },
                    { subjectId: "sub2", subjectName: "English", total: 75 },
                ],
            },
            {
                student: { id: "s2" },
                isPublished: false,
                attendance: { daysOpened: 100, daysPresent: 80 },
                summary: { totalObtainable: 200, percentage: 40, grade: "E" },
                subjectScores: [
                    { subjectId: "sub1", subjectName: "Mathematics", total: 45 },
                    { subjectId: "sub2", subjectName: "English", total: 35 },
                ],
            },
            {
                student: { id: "s3" },
                isPublished: false,
                attendance: { daysOpened: 100, daysPresent: null },
                summary: { totalObtainable: 0, percentage: 0, grade: "—" },
                subjectScores: [],
            },
        ];

        const stats = computeDirectorReportCohortStats(students, 50);
        expect(stats.totalStudents).toBe(3);
        expect(stats.gradedCount).toBe(2);
        expect(stats.publishedCount).toBe(1);
        expect(stats.publishRate).toBe(33.3);
        expect(stats.meanPct).toBe(60);
        expect(stats.medianPct).toBe(60);
        expect(stats.stdDevPct).toBe(20);
        expect(stats.highestPct).toBe(80);
        expect(stats.lowestPct).toBe(40);
        expect(stats.passCount).toBe(1);
        expect(stats.failCount).toBe(1);
        expect(stats.passRate).toBe(50);
        expect(stats.avgAttendanceRate).toBe(85);
        expect(stats.gradeBreakdown).toEqual([
            { grade: "A", count: 1, share: 50 },
            { grade: "E", count: 1, share: 50 },
        ]);
        expect(stats.subjectSummaries[0]).toEqual({
            id: "sub1",
            name: "Mathematics",
            count: 2,
            avg: 65,
            highest: 85,
            lowest: 45,
            passRate: 50,
        });
    });

    it("maps Director broadsheet payloads into matrices with exclusions, approved gating, and tied competition ranks", () => {
        const payloads = [
            {
                classTitle: "JSS 1 - Gold",
                subjects: [
                    { id: "m", name: "Math" },
                    { id: "e", name: "English" },
                    { id: "f", name: "French" },
                ],
                approvedSubjectIds: ["m", "e"],
                students: [
                    {
                        id: "s1",
                        firstName: "Ada",
                        lastName: "Obi",
                        admissionNumber: "ADM01",
                        subjectExclusions: [{ subjectId: "e" }],
                    },
                    {
                        id: "s2",
                        firstName: "Bola",
                        lastName: "Ade",
                        admissionNumber: "ADM02",
                        subjectExclusions: [],
                    },
                    {
                        id: "s3",
                        firstName: "Chidi",
                        lastName: "Okafor",
                        admissionNumber: "ADM03",
                        subjectExclusions: [],
                    },
                ],
                scoreMap: {
                    s1: { m: 80, e: 90, f: 99 },
                    s2: { m: 80, e: 80, f: null },
                    s3: { m: 60, e: 40, f: 90 },
                },
            },
        ];

        const matrices = mapDirectorBroadsheetPayloads(payloads, [
            { id: "arm-gold", name: "Gold" },
        ]);
        expect(matrices).toHaveLength(1);
        const m = matrices[0];
        expect(m.armId).toBe("arm-gold");
        expect(m.armName).toBe("Gold");

        const s1 = m.students.find((s) => s.studentId === "s1")!;
        const s2 = m.students.find((s) => s.studentId === "s2")!;
        const s3 = m.students.find((s) => s.studentId === "s3")!;

        // s1 excluded English and French isn't approved -> Math 80 only -> avg 80 -> Rank 1
        expect(s1.subjectsTaken).toBe(1);
        expect(s1.grandTotal).toBe(80);
        expect(s1.average).toBe(80);
        expect(s1.position).toBe(1);

        // s2 took Math (80) + English (80) -> avg 80 -> Tied Rank 1
        expect(s2.subjectsTaken).toBe(2);
        expect(s2.grandTotal).toBe(160);
        expect(s2.average).toBe(80);
        expect(s2.position).toBe(1);

        // s3 took Math (60) + English (40), French not approved -> avg 50 -> Rank 3
        expect(s3.subjectsTaken).toBe(2);
        expect(s3.grandTotal).toBe(100);
        expect(s3.average).toBe(50);
        expect(s3.position).toBe(3);
    });

    it("escapes CSV quotes properly", () => {
        const csv = buildCsvBlobContent(
            ["Student", "Notes"],
            [['Ada "Star" Obi', "Rank 1, JSS1"]]
        );
        expect(csv).toBe('"Student","Notes"\n"Ada ""Star"" Obi","Rank 1, JSS1"');
    });
});

