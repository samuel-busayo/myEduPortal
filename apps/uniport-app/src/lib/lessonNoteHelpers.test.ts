import { describe, expect, it } from "vitest";
import {
    createDefaultPresentationRows,
    getStatusBadgeStyle,
    hasRichTextContent,
    renderSafeLessonNoteHtml,
    sumPresentationDuration,
    validateLessonNoteForSubmit,
} from "./lessonNoteHelpers";

describe("lessonNoteHelpers (UniPort Offline Studio)", () => {
    it("creates 4 default Nigerian 5-column presentation rows summing to 40 mins", () => {
        const rows = createDefaultPresentationRows();
        expect(rows.length).toBe(4);
        expect(sumPresentationDuration(rows)).toBe(40);
    });

    it("validates required sections and detects missing fields before submit", () => {
        const sections = [
            {
                key: "instructionalObjectives",
                label: "Instructional Objectives",
                kind: "text" as const,
                enabled: true,
                required: true,
                order: 1,
            },
            {
                key: "presentationTable",
                label: "Presentation Table",
                kind: "presentation_table" as const,
                enabled: true,
                required: true,
                order: 2,
            },
        ];

        const missing = validateLessonNoteForSubmit(
            "",
            { sections: {}, presentationRows: createDefaultPresentationRows() },
            sections
        );
        expect(missing).toContain("Topic");
        expect(missing).toContain("Instructional Objectives");
        expect(missing).toContain("Presentation Table");

        const rows = createDefaultPresentationRows();
        rows[0]!.teacherActivity = "Explains concept";
        const ok = validateLessonNoteForSubmit(
            "Fractions",
            {
                sections: { instructionalObjectives: "<p>Students identify fractions.</p>" },
                presentationRows: rows,
            },
            sections
        );
        expect(ok).toEqual([]);
    });

    it("renders KaTeX formulas safely and strips XSS event handlers", () => {
        const html = `<p onclick="alert(1)">Solve <span class="ql-formula" data-value="x^2">x^2</span></p>`;
        const rendered = renderSafeLessonNoteHtml(html);
        expect(rendered).not.toContain("onclick");
        expect(rendered).toContain("katex");
        expect(hasRichTextContent(rendered)).toBe(true);
    });

    it("formats workflow status badges consistently", () => {
        expect(getStatusBadgeStyle("SUBMITTED_HOD").label).toBe("With HOD");
        expect(getStatusBadgeStyle("SUBMITTED_ADMIN").label).toBe("With Principal");
        expect(getStatusBadgeStyle("RETURNED").label).toBe("Returned");
        expect(getStatusBadgeStyle("APPROVED").label).toBe("Approved");
    });
});

