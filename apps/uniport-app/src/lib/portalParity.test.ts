import { describe, expect, it } from "vitest";
import { buildCsvBlob, parseCsvText } from "./csvExport";
import {
    clampScoreValue,
    computeArmMatrixStats,
    computeBroadsheetSummary,
    computeENotesStats,
    detectENoteFormat,
    formatFileSize,
    getBroadsheetCellState,
    getReportSheetStageFlags,
    parseTeacherScoreCsv,
} from "./parityHelpers";
import { PORTAL_ENDPOINTS, resolveAbsolutePortalUrl } from "./portalEndpoints";

describe("csvExport helpers", () => {
    it("escapes commas, quotes, and newlines properly and round-trips via parseCsvText", async () => {
        const blob = buildCsvBlob(
            ["Student Name", "Remark"],
            [
                ["Ada, Okafor", 'Said "Excellent" work'],
                ["Chinedu Eze", "Line 1\nLine 2"],
            ]
        );
        const raw = await blob.text();
        const rows = parseCsvText(raw);

        expect(rows).toEqual([
            ["Student Name", "Remark"],
            ["Ada, Okafor", 'Said "Excellent" work'],
            ["Chinedu Eze", "Line 1\nLine 2"],
        ]);
    });
});

describe("portalEndpoints builders", () => {
    it("builds query parameters without empty keys and encodes dynamic IDs", () => {
        expect(PORTAL_ENDPOINTS.PROFILE()).toMatch(/\/api\/portal\/profile$/);
        expect(
            PORTAL_ENDPOINTS.ENOTES({ studentId: "stu_123", subjectId: "" })
        ).toMatch(/\/api\/enotes\?studentId=stu_123$/);
        expect(PORTAL_ENDPOINTS.ENOTE_DOWNLOAD_INLINE("note/a+b")).toMatch(
            /\/api\/enotes\/note%2Fa%2Bb\/download\?inline=1$/
        );
        expect(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "analytics", tab: "cbt" })).toMatch(
            /\/api\/portal\/director\/actions\?view=analytics&tab=cbt$/
        );
    });

    it("resolves relative portal paths to absolute URLs and preserves external HTTPS URLs", () => {
        const external = "https://cdn.example.com/file.pdf";
        expect(resolveAbsolutePortalUrl(external)).toBe(external);
        expect(resolveAbsolutePortalUrl("/api/enotes/1/download")).toMatch(
            /^https?:\/\/.*\/api\/enotes\/1\/download$/
        );
    });
});

describe("parityHelpers domain logic", () => {
    it("computes broadsheet pending vs approved vs excluded cell states and arm/cohort KPIs", () => {
        const matrix = {
            armId: "arm_a",
            armName: "Gold",
            subjects: [
                { id: "math", name: "Math" },
                { id: "eng", name: "English" },
                { id: "art", name: "Fine Art" },
            ],
            approvedSubjectIds: ["math", "eng"],
            students: [
                {
                    studentId: "s1",
                    admissionNumber: "ADM01",
                    fullName: "Ada Obi",
                    scores: { math: { total: 80 }, eng: { total: 60 }, art: { total: 90 } },
                    excludedSubjectIds: [],
                    grandTotal: 140,
                    subjectsTaken: 2,
                    average: 70,
                },
                {
                    studentId: "s2",
                    admissionNumber: "ADM02",
                    fullName: "Bola Ade",
                    scores: { math: { total: 35 }, eng: null, art: null },
                    excludedSubjectIds: ["eng"],
                    grandTotal: 35,
                    subjectsTaken: 1,
                    average: 35,
                },
            ],
        };

        const approvedSet = new Set(matrix.approvedSubjectIds);
        expect(getBroadsheetCellState(matrix.students[0], "art", approvedSet)).toEqual({
            kind: "PENDING",
        });
        expect(getBroadsheetCellState(matrix.students[1], "eng", approvedSet)).toEqual({
            kind: "EXCLUDED",
        });
        expect(getBroadsheetCellState(matrix.students[0], "math", approvedSet)).toEqual({
            kind: "SCORE",
            total: 80,
        });

        const armStats = computeArmMatrixStats(matrix);
        expect(armStats.approvedCount).toBe(2);
        expect(armStats.pendingCount).toBe(1);
        expect(armStats.subjectAverages.math).toBe("57.5");
        expect(armStats.subjectAverages.art).toBe("—");
        expect(armStats.armMean).toBeCloseTo(52.5, 5);

        const summary = computeBroadsheetSummary([matrix], 2);
        expect(summary.totalStudents).toBe(2);
        expect(summary.passCount).toBe(1);
        expect(summary.passRate).toBe(50);
        expect(summary.pendingSubmissionsCount).toBe(2);
    });

    it("detects E-Note file formats and aggregates repository statistics", () => {
        expect(detectENoteFormat("application/pdf", "notes.pdf").bucket).toBe("PDF");
        expect(detectENoteFormat("", "slides.pptx").bucket).toBe("SLIDE");
        expect(formatFileSize(1536)).toBe("1.5 KB");

        const stats = computeENotesStats(
            [
                {
                    subjectId: "s1",
                    subject: { id: "s1", class: { id: "c1" } },
                    fileSize: 1024 * 1024,
                    createdAt: new Date().toISOString(),
                },
                {
                    subjectId: "s2",
                    subject: { id: "s2", class: { id: "c2" } },
                    fileSize: 512 * 1024,
                    createdAt: "2020-01-01T00:00:00.000Z",
                },
            ],
            5
        );
        expect(stats.totalResources).toBe(2);
        expect(stats.classesCovered).toBe(2);
        expect(stats.totalClassesCount).toBe(5);
        expect(stats.subjectsCovered).toBe(2);
        expect(stats.recent7dCount).toBe(1);
    });

    it("parses both 4-column UniPort and 5-column Web score CSVs with bounds clamping", () => {
        expect(clampScoreValue("ca", 45)).toBeNull();
        expect(clampScoreValue("ca", 32)).toBe(32);

        const webCsv = [
            ["Admission Number", "Last Name", "First Name", "CA Score (40)", "Exam Score (60)"],
            ["ADM/001", "Okafor", "Chidi", "35", "52"],
            ["ADM/002", "Bello", "Zainab", "50", "40"],
        ];
        expect(parseTeacherScoreCsv(webCsv, "TERMLY")).toEqual([
            { admissionNumber: "ADM/001", caScore: 35, examScore: 52 },
            { admissionNumber: "ADM/002", caScore: "", examScore: 40 },
        ]);

        const mockCsv = [
            ["AdmissionNumber", "StudentName", "MockScore"],
            ["ADM/001", "Okafor Chidi", "78"],
        ];
        expect(parseTeacherScoreCsv(mockCsv, "MOCK")).toEqual([
            { admissionNumber: "ADM/001", examScore: 78 },
        ]);
    });

    it("evaluates 6-stage Class Teacher report sheet completion checklist accurately", () => {
        expect(
            getReportSheetStageFlags({
                daysPresent: 58,
                psyNeatness: 4,
                affHonesty: 5,
                clubs: ["Jets Club"],
                prefectRoles: [],
                classPosition: "Class Monitor",
                teacherComment: "Excellent performance this term.",
            })
        ).toEqual([true, true, true, true, true, true]);

        expect(getReportSheetStageFlags(null)).toEqual([false, false, false, false, false, false]);
    });
});

