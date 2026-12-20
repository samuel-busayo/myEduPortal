import { describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { optimizeUniPortImageFile } from "./imageOptimizer";
import {
    buildSampleStudentsCsvBlob,
    buildSampleStudentsXlsxBlob,
    formatStudentFullName,
    formatStudentListName,
    getStudentDefaultPasswordHint,
    normalizeImportedStudentRow,
    parseStudentSpreadsheetBuffer,
} from "./studentUtils";
import {
    applySchoolThemeCssVars,
    DEFAULT_SCHOOL_PRIMARY,
    DEFAULT_SCHOOL_SECONDARY,
    getContrastTextColor,
    getDarkSafeAccentRgb,
    hexToRgb,
    normalizeHexColor,
    resetDefaultSchoolThemeCssVars,
} from "./themeColors";

describe("studentUtils naming & password helpers", () => {
    it("formats directory list names with middle initials matching Web portal", () => {
        expect(formatStudentListName("Okafor", "Chinedu", "Emeka")).toBe("Okafor, Chinedu E.");
        expect(formatStudentListName("Adeyemi", "Toluwani Oluwaseun", null)).toBe(
            "Adeyemi, Toluwani O."
        );
        expect(formatStudentListName("Bello", "Amina K.", "Zainab")).toBe("Bello, Amina K. Z.");
        expect(formatStudentListName("", "", "")).toBe("Student");
    });

    it("formats full bio-data display names", () => {
        expect(formatStudentFullName("Okafor", "Chinedu", "Emeka")).toBe("Okafor, Chinedu Emeka");
        expect(formatStudentFullName("Okafor", "Chinedu", "")).toBe("Okafor, Chinedu");
        expect(formatStudentFullName(null, null, null)).toBe("Student");
    });

    it("computes default f.lastname password hint", () => {
        expect(getStudentDefaultPasswordHint("Chinedu", "Okafor")).toBe("c.okafor");
        expect(getStudentDefaultPasswordHint("Mary", "Al Hassan")).toBe("m.alhassan");
        expect(getStudentDefaultPasswordHint("", "")).toBe("s.student");
    });
});

describe("studentUtils bulk spreadsheet import & sample export", () => {
    it("normalizes header aliases, gender, 10-digit Nigerian phones, and Excel Dates", () => {
        const normalized = normalizeImportedStudentRow({
            "Adm No": "  STD/26/0009 ",
            FName: "Ada ",
            Surname: " Nwosu",
            other_names: "Grace",
            sex: "f",
            "Class Level": "J.S.S. 2",
            Section: "Blue",
            "Guardian Name": "Mrs. Nwosu",
            Phone: "8012345678",
            "Guardian Email": "nwosu@example.com",
            "Home Address": "12 Unity Close",
            "Guardian Address": "12 Unity Close",
            DOB: new Date(2013, 3, 5),
            "Admission Date": "2026-01-12",
        });

        expect(normalized.admissionNumber).toBe("STD/26/0009");
        expect(normalized.firstName).toBe("Ada");
        expect(normalized.lastName).toBe("Nwosu");
        expect(normalized.middleName).toBe("Grace");
        expect(normalized.gender).toBe("Female");
        expect(normalized.class).toBe("J.S.S. 2");
        expect(normalized.classArm).toBe("Blue");
        expect(normalized.parentName).toBe("Mrs. Nwosu");
        expect(normalized.parentPhone).toBe("08012345678");
        expect(normalized.parentEmail).toBe("nwosu@example.com");
        expect(normalized.dateOfBirth).toBe("2013-04-05");
        expect(normalized.enrollmentDate).toBe("2026-01-12");

        expect(normalizeImportedStudentRow({ Sex: "BOY" }).gender).toBe("Male");
    });

    it("round-trips XLSX sample template cleanly", async () => {
        const blob = buildSampleStudentsXlsxBlob();
        const buffer = await blob.arrayBuffer();
        const parsed = parseStudentSpreadsheetBuffer(buffer);

        expect(parsed.error).toBeUndefined();
        expect(parsed.students).toHaveLength(2);
        expect(parsed.students[0]).toMatchObject({
            firstName: "John",
            lastName: "Doe",
            middleName: "Junior",
            gender: "Male",
            class: "J.S.S. 1",
            classArm: "Green",
            parentName: "Mr. Doe",
            parentPhone: "08012345678",
            parentEmail: "parent@example.com",
            enrollmentDate: "2026-04-08",
        });
        expect(parsed.students[1]).toMatchObject({
            firstName: "Jane",
            lastName: "Smith",
            classArm: "Gold",
        });
    });

    it("round-trips CSV sample template cleanly and handles leading-zero phone numbers", async () => {
        const blob = buildSampleStudentsCsvBlob();
        const buffer = await blob.arrayBuffer();
        const parsed = parseStudentSpreadsheetBuffer(buffer);

        expect(parsed.error).toBeUndefined();
        expect(parsed.students).toHaveLength(1);
        expect(parsed.students[0]).toMatchObject({
            firstName: "John",
            lastName: "Doe",
            class: "J.S.S. 1",
            classArm: "Green",
            parentPhone: "08012345678",
        });
    });

    it("rejects empty worksheets gracefully", () => {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet([["First Name", "Last Name", "Class"]]);
        XLSX.utils.book_append_sheet(wb, ws, "Empty");
        const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;

        const parsed = parseStudentSpreadsheetBuffer(buf);
        expect(parsed.students).toEqual([]);
        expect(parsed.error).toBe("Spreadsheet file is empty or missing data rows.");
    });
});

describe("themeColors school branding tokens", () => {
    it("parses and normalizes 3, 6, and 8-digit hex colors with fallback", () => {
        expect(hexToRgb("#141f52")).toEqual({ r: 20, g: 31, b: 82 });
        expect(hexToRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
        expect(normalizeHexColor(" #0d9488ff ", "#141f52")).toBe("#0d9488");
        expect(normalizeHexColor("invalid", DEFAULT_SCHOOL_PRIMARY)).toBe(DEFAULT_SCHOOL_PRIMARY);
    });

    it("chooses readable foreground contrast and lifts dark primary colors for dark mode", () => {
        expect(getContrastTextColor("#141f52")).toBe("#ffffff");
        expect(getContrastTextColor("#FFD633")).toBe("#0f172a");

        const liftedNavy = getDarkSafeAccentRgb("#141f52");
        expect(liftedNavy.r).toBeGreaterThan(20);
        expect(liftedNavy.g).toBeGreaterThan(31);
        expect(liftedNavy.b).toBeGreaterThan(82);

        const brightBrand = getDarkSafeAccentRgb("#38bdf8");
        expect(brightBrand).toEqual({ r: 56, g: 189, b: 248 });
    });

    it("applies and resets RGB channel CSS variables on documentElement", () => {
        const props = new Map<string, string>();
        const fakeDocument = {
            documentElement: {
                style: {
                    setProperty: (k: string, v: string) => props.set(k, v),
                },
            },
        };
        vi.stubGlobal("document", fakeDocument);

        try {
            applySchoolThemeCssVars("#065f46", "#f59e0b");
            expect(props.get("--primary-color")).toBe("#065f46");
            expect(props.get("--primary-rgb")).toBe("6 95 70");
            expect(props.get("--primary-foreground")).toBe("#ffffff");
            expect(props.get("--secondary-color")).toBe("#f59e0b");
            expect(props.get("--secondary-rgb")).toBe("245 158 11");
            expect(props.get("--primary-accent-rgb")).toBeTruthy();

            resetDefaultSchoolThemeCssVars();
            expect(props.get("--primary-color")).toBe(DEFAULT_SCHOOL_PRIMARY);
            expect(props.get("--secondary-color")).toBe(DEFAULT_SCHOOL_SECONDARY);
            expect(props.get("--primary-rgb")).toBe("20 31 82");
            expect(props.get("--secondary-rgb")).toBe("255 214 51");
            expect(props.get("--secondary-foreground")).toBe("#0f172a");
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("disregards school branding colors in dark mode to preserve dark UI readability", () => {
        const props = new Map<string, string>();
        const fakeDocument = {
            documentElement: {
                dataset: { theme: "neon-dark" },
                classList: {
                    contains: (cls: string) => cls === "dark",
                },
                style: {
                    setProperty: (k: string, v: string) => props.set(k, v),
                },
            },
        };
        vi.stubGlobal("document", fakeDocument);

        try {
            applySchoolThemeCssVars("#065f46", "#f59e0b");
            expect(props.get("--primary-color")).not.toBe("#065f46");
            expect(props.get("--secondary-color")).not.toBe("#f59e0b");
            expect(props.get("--primary-color")).toBe("#4f46e5");
            expect(props.get("--secondary-color")).toBe("#38bdf8");
            expect(props.get("--primary-foreground")).toBe("#ffffff");
        } finally {
            vi.unstubAllGlobals();
        }
    });
});

describe("UniPort Hybrid imageOptimizer guards", () => {
    it("rejects non-image uploads and restricts SVG strictly to school logos", async () => {
        const txtFile = new File(["hello"], "notes.txt", { type: "text/plain" });
        await expect(optimizeUniPortImageFile(txtFile, "passport")).rejects.toThrow(
            /valid image/i
        );

        const svgFile = new File(
            ['<svg xmlns="http://www.w3.org/2000/svg"></svg>'],
            "crest.svg",
            { type: "image/svg+xml" }
        );
        await expect(optimizeUniPortImageFile(svgFile, "passport")).rejects.toThrow(
            /only for school crests/i
        );
    });
});

