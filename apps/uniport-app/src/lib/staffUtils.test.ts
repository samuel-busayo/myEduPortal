import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
    ADMIN_ROLE_PRESETS,
    buildSampleTeachersCsvBlob,
    buildSampleTeachersXlsxBlob,
    buildStructuredSubjectAllocations,
    formatDateDdMmmYyyy,
    getInitials,
    groupTeacherSubjects,
    normalizeImportedTeacherRow,
    parseTeacherSpreadsheetBuffer,
} from "./staffUtils";

describe("staffUtils UI & formatting helpers", () => {
    it("computes initials and formatted dates cleanly", () => {
        expect(getInitials("Samuel Adeyemi", "ST")).toBe("SA");
        expect(getInitials("Bello", "AD")).toBe("BE");
        expect(getInitials("", "PA")).toBe("PA");

        expect(formatDateDdMmmYyyy("2026-04-08T10:00:00Z")).toContain("2026");
        expect(formatDateDdMmmYyyy("invalid-date")).toBe("—");
        expect(formatDateDdMmmYyyy(null)).toBe("—");
    });

    it("groups teacher subject assignments by subject name and deduplicates class arms", () => {
        const grouped = groupTeacherSubjects([
            {
                subject: { name: "Mathematics" },
                class: { name: "J.S.S. 1" },
                classArm: { name: "Gold" },
            },
            {
                subject: { name: "Mathematics" },
                class: { name: "J.S.S. 1" },
                classArm: { name: "Gold" },
            },
            {
                subject: { name: "Mathematics" },
                class: { name: "J.S.S. 2" },
                classArm: null,
            },
            {
                subject: { name: "Physics" },
                class: { name: "S.S.S. 1" },
                classArm: { name: "Science" },
            },
        ]);

        expect(grouped).toEqual([
            {
                subjectName: "Mathematics",
                placements: ["J.S.S. 1 Gold", "J.S.S. 2"],
                classesLabel: "J.S.S. 1 Gold, J.S.S. 2",
            },
            {
                subjectName: "Physics",
                placements: ["S.S.S. 1 Science"],
                classesLabel: "S.S.S. 1 Science",
            },
        ]);
    });

    it("builds naturally sorted structured subject allocations across admin and director shapes", () => {
        const structured = buildStructuredSubjectAllocations([
            {
                subject: { name: "ICT" },
                class: { name: "Year 12" },
                classArm: { name: "Sapphire" },
            },
            {
                subject: { name: "ICT" },
                class: { name: "Year 7" },
                classArm: { name: "Emerald" },
            },
            {
                subject: { name: "ICT" },
                class: { name: "Year 7" },
                classArm: { name: "Beryl" },
            },
            {
                subject: { name: "ICT" },
                class: { name: "Year 8" },
                classArm: { name: "Ruby" },
            },
            {
                subject: { name: "ICT" },
                class: { name: "Year 9" },
                classArm: { name: "Diamond" },
            },
            {
                subjectName: "Mathematics",
                className: "Year 7",
                classArmName: "",
            },
        ]);

        expect(structured).toHaveLength(2);
        expect(structured[0]).toMatchObject({
            subjectName: "ICT",
            totalPlacements: 5,
            inlineSummary: "Year 7 (2), Year 8 +2 classes",
        });
        expect(structured[0]?.classGroups.map((cg) => cg.className)).toEqual([
            "Year 7",
            "Year 8",
            "Year 9",
            "Year 12",
        ]);
        expect(structured[0]?.classGroups[0]?.arms).toEqual(["Beryl", "Emerald"]);

        expect(structured[1]).toMatchObject({
            subjectName: "Mathematics",
            totalPlacements: 1,
            inlineSummary: "Year 7",
        });
        expect(structured[1]?.classGroups[0]?.wholeClass).toBe(true);
    });

    it("provides Web admin role presets", () => {
        expect(ADMIN_ROLE_PRESETS).toEqual([
            "Principal",
            "Vice Principal",
            "Registrar",
            "Bursar",
            "Exam Officer",
            "IT Coordinator",
        ]);
    });
});

describe("staffUtils bulk spreadsheet parsing", () => {
    it("normalizes teacher header aliases, emails, phones, and gender", () => {
        const normalized = normalizeImportedTeacherRow({
            FName: " Ngozi ",
            Surname: " Eze ",
            "Email Address": " NGOZI.EZE@SCHOOL.EDU ",
            "Phone Number": "8012345678",
            sex: "F",
            "Home Address": " 18 Broad Street ",
        });

        expect(normalized).toMatchObject({
            firstName: "Ngozi",
            lastName: "Eze",
            email: "ngozi.eze@school.edu",
            phone: "08012345678",
            gender: "Female",
            address: "18 Broad Street",
        });
    });

    it("round-trips CSV and XLSX teacher sample templates cleanly", async () => {
        const csvParsed = parseTeacherSpreadsheetBuffer(
            await buildSampleTeachersCsvBlob().arrayBuffer()
        );
        expect(csvParsed.error).toBeUndefined();
        expect(csvParsed.teachers).toHaveLength(1);
        expect(csvParsed.teachers[0]).toMatchObject({
            firstName: "Jane",
            lastName: "Smith",
            email: "jane.smith@example.com",
            phone: "08011122233",
            gender: "Female",
            address: "123 Educators Lane",
        });

        const xlsxParsed = parseTeacherSpreadsheetBuffer(
            await buildSampleTeachersXlsxBlob().arrayBuffer()
        );
        expect(xlsxParsed.error).toBeUndefined();
        expect(xlsxParsed.teachers).toHaveLength(2);
        expect(xlsxParsed.teachers[1].email).toBe("chuka.okafor@example.com");
    });

    it("rejects empty teacher spreadsheets cleanly", () => {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet([["firstName", "lastName", "email"]]);
        XLSX.utils.book_append_sheet(wb, ws, "Empty");
        const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;

        const parsed = parseTeacherSpreadsheetBuffer(buf);
        expect(parsed.teachers).toEqual([]);
        expect(parsed.error).toBe("Spreadsheet file is empty or missing data rows.");
    });
});

