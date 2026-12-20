import {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    Packer,
    PageBreak,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
} from "docx";
import {
    LESSON_NOTE_STATUS_META,
    LessonNoteContentPayload,
    LessonNoteSectionDef,
    normalizeTemplateSections,
} from "./constants";
import { stripHtmlToPlainText } from "./sanitize";

export interface LessonNoteDocxItem {
    id: string;
    schoolName: string;
    campusName?: string | null;
    schoolAddress?: string | null;
    teacherName: string;
    subjectName: string;
    departmentName?: string | null;
    className: string;
    classArmName?: string | null;
    sessionName: string;
    termName: string;
    weekNumber: number;
    lessonDate?: string | Date | null;
    durationMinutes: number;
    periodLabel?: string | null;
    topic: string;
    subtopic?: string | null;
    status: string;
    currentVersion: number;
    approvedAt?: string | Date | null;
    content: LessonNoteContentPayload;
    templateSections?: LessonNoteSectionDef[];
}

function htmlToDocxParagraphs(html: string): Paragraph[] {
    const clean = String(html || "")
        .replace(/<span[^>]*data-(?:formula|value)="([^"]*)"[^>]*>[\s\S]*?<\/span>/gi, (_m, f) => ` [Formula: ${f}] `)
        .trim();

    if (!clean) {
        return [new Paragraph({ children: [new TextRun({ text: "—", color: "64748B", italics: true })] })];
    }

    const blocks: Paragraph[] = [];
    // Split on block tags while keeping list items cleanly marked
    const normalized = clean
        .replace(/<li[^>]*>/gi, "\n• ")
        .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n");

    const rawLines = normalized
        .split(/\r?\n/)
        .map((line) => stripHtmlToPlainText(line))
        .filter((line) => line.length > 0);

    if (rawLines.length === 0) {
        const plain = stripHtmlToPlainText(clean);
        return [new Paragraph({ text: plain || "—" })];
    }

    for (const line of rawLines) {
        blocks.push(
            new Paragraph({
                spacing: { after: 90, line: 276 },
                children: [
                    new TextRun({
                        text: line,
                        size: 21,
                        font: "Calibri",
                        color: "1E293B",
                    }),
                ],
            })
        );
    }
    return blocks;
}

function metaRow(labelA: string, valA: string, labelB: string, valB: string): TableRow {
    const cellBorder = {
        top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
    };
    const makeCell = (label: string, val: string) =>
        new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: cellBorder,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
                new Paragraph({
                    spacing: { after: 20 },
                    children: [
                        new TextRun({ text: `${label}: `, bold: true, size: 19, color: "334155" }),
                        new TextRun({ text: val || "—", size: 20, color: "0F172A" }),
                    ],
                }),
            ],
        });

    return new TableRow({
        children: [makeCell(labelA, valA), makeCell(labelB, valB)],
    });
}

function buildSingleNoteChildren(note: LessonNoteDocxItem): Array<Paragraph | Table> {
    const sections = normalizeTemplateSections(note.templateSections);
    const statusLabel = LESSON_NOTE_STATUS_META[note.status]?.label || note.status;
    const formattedDate = note.lessonDate
        ? new Date(note.lessonDate).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
          })
        : "Not scheduled";

    const children: Array<Paragraph | Table> = [];

    // Header
    children.push(
        new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: [
                new TextRun({
                    text: note.schoolName.toUpperCase(),
                    bold: true,
                    size: 30,
                    color: "092957",
                }),
            ],
        })
    );

    if (note.campusName || note.schoolAddress) {
        children.push(
            new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [
                    new TextRun({
                        text: [note.campusName, note.schoolAddress].filter(Boolean).join(" • "),
                        size: 19,
                        color: "475569",
                    }),
                ],
            })
        );
    }

    children.push(
        new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_2,
            spacing: { after: 160 },
            children: [
                new TextRun({
                    text: `WEEKLY LESSON NOTE — WEEK ${note.weekNumber} (${note.termName.toUpperCase()})`,
                    bold: true,
                    size: 22,
                    color: "0F172A",
                }),
            ],
        })
    );

    // Sections 1-6 Hydrated Administrative Block Table
    children.push(
        new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
                metaRow("Teacher", note.teacherName, "Subject", `${note.subjectName}${note.departmentName ? ` (${note.departmentName})` : ""}`),
                metaRow("Class / Arm", `${note.className}${note.classArmName ? ` — ${note.classArmName}` : ""}`, "Session / Term", `${note.sessionName} • ${note.termName}`),
                metaRow("Week & Date", `Week ${note.weekNumber} (${formattedDate})`, "Duration / Period", `${note.durationMinutes} mins${note.periodLabel ? ` • ${note.periodLabel}` : ""}`),
                metaRow("Topic", note.topic, "Sub-Topic", note.subtopic || "—"),
                metaRow("Review Status", statusLabel, "Version", `v${note.currentVersion}`),
            ],
        })
    );

    children.push(new Paragraph({ text: "", spacing: { after: 120 } }));

    // Configured Curriculum Sections
    for (const sec of sections) {
        if (!sec.enabled) continue;

        children.push(
            new Paragraph({
                spacing: { before: 160, after: 80 },
                children: [
                    new TextRun({
                        text: sec.label.toUpperCase(),
                        bold: true,
                        size: 21,
                        color: "092957",
                    }),
                ],
            })
        );

        if (sec.kind === "presentation_table") {
            const border = {
                top: { style: BorderStyle.SINGLE, size: 6, color: "94A3B8" },
                bottom: { style: BorderStyle.SINGLE, size: 6, color: "94A3B8" },
                left: { style: BorderStyle.SINGLE, size: 6, color: "94A3B8" },
                right: { style: BorderStyle.SINGLE, size: 6, color: "94A3B8" },
            };
            const headerBg = { fill: "092957", type: ShadingType.CLEAR, color: "auto" };

            const headerRow = new TableRow({
                tableHeader: true,
                children: [
                    { text: "Step / Stage", width: 16 },
                    { text: "Time", width: 10 },
                    { text: "Teacher's Activity", width: 28 },
                    { text: "Students' Activity", width: 26 },
                    { text: "Learning Points", width: 20 },
                ].map(
                    (col) =>
                        new TableCell({
                            width: { size: col.width, type: WidthType.PERCENTAGE },
                            shading: headerBg,
                            borders: border,
                            margins: { top: 80, bottom: 80, left: 80, right: 80 },
                            children: [
                                new Paragraph({
                                    children: [
                                        new TextRun({
                                            text: col.text,
                                            bold: true,
                                            size: 18,
                                            color: "FFFFFF",
                                        }),
                                    ],
                                }),
                            ],
                        })
                ),
            });

            const dataRows = (note.content.presentationRows || []).map(
                (r) =>
                    new TableRow({
                        children: [
                            { text: r.step || "Step", width: 16 },
                            { text: `${r.durationMinutes || 0} min`, width: 10 },
                            { text: stripHtmlToPlainText(r.teacherActivity) || "—", width: 28 },
                            { text: stripHtmlToPlainText(r.studentActivity) || "—", width: 26 },
                            { text: stripHtmlToPlainText(r.learningPoints) || "—", width: 20 },
                        ].map(
                            (col) =>
                                new TableCell({
                                    width: { size: col.width, type: WidthType.PERCENTAGE },
                                    borders: border,
                                    margins: { top: 70, bottom: 70, left: 80, right: 80 },
                                    children: [
                                        new Paragraph({
                                            children: [
                                                new TextRun({
                                                    text: col.text,
                                                    size: 19,
                                                    color: "1E293B",
                                                }),
                                            ],
                                        }),
                                    ],
                                })
                        ),
                    })
            );

            children.push(
                new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    rows: [headerRow, ...dataRows],
                })
            );
        } else {
            children.push(...htmlToDocxParagraphs(note.content.sections?.[sec.key] || ""));
        }
    }

    // Signatures block
    children.push(
        new Paragraph({
            spacing: { before: 280, after: 40 },
            children: [
                new TextRun({
                    text: `Prepared by: ${note.teacherName}    |    HOD / Principal Approval: ${
                        note.status === "APPROVED"
                            ? `APPROVED${
                                  note.approvedAt
                                      ? ` (${new Date(note.approvedAt).toLocaleDateString("en-GB")})`
                                      : ""
                              }`
                            : statusLabel
                    }`,
                    size: 18,
                    bold: true,
                    color: "475569",
                }),
            ],
        })
    );

    return children;
}

export async function buildLessonNoteDocxBuffer(
    notes: LessonNoteDocxItem[]
): Promise<Buffer> {
    const allChildren: Array<Paragraph | Table> = [];
    notes.forEach((note, index) => {
        if (index > 0) {
            allChildren.push(new Paragraph({ children: [new PageBreak()] }));
        }
        allChildren.push(...buildSingleNoteChildren(note));
    });

    const doc = new Document({
        sections: [
            {
                properties: {
                    page: {
                        margin: { top: 720, bottom: 720, left: 840, right: 840 },
                    },
                },
                children: allChildren,
            },
        ],
    });

    return Buffer.from(await Packer.toBuffer(doc));
}
