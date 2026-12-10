import { NextRequest, NextResponse } from "next/server";
import {
    Document, Paragraph, TextRun, HeadingLevel, Packer
} from "docx";
import { portalJson, portalOptionsResponse, withPortalCors } from "@/lib/portal-cors";

export async function OPTIONS() {
    return portalOptionsResponse();
}

const SAMPLE_QUESTIONS = [
    {
        number: 1,
        body: "What is the capital of Nigeria?",
        options: { A: "Lagos", B: "Abuja", C: "Ibadan", D: "Kano" },
        answer: "B",
    },
    {
        number: 2,
        body: "Which gas do plants absorb during photosynthesis?",
        options: { A: "Oxygen", B: "Nitrogen", C: "Carbon Dioxide", D: "Hydrogen" },
        answer: "C",
    },
    {
        number: 3,
        body: "What is 15 + 27?",
        options: { A: "32", B: "40", C: "42", D: "52" },
        answer: "C",
    },
    {
        number: 4,
        body: "Which planet is closest to the Sun?",
        options: { A: "Venus", B: "Earth", C: "Mercury", D: "Mars" },
        answer: "C",
    },
    {
        number: 5,
        body: "What is the chemical symbol for water?",
        options: { A: "CO2", B: "H2O", C: "NaCl", D: "O2" },
        answer: "B",
    },
];

const SAMPLE_PRACTICAL_TASKS = [
    {
        number: 1,
        body: "Using Microsoft Excel, create a payroll worksheet for 10 employees calculating Gross Pay, Tax (7.5%), Pension (8%), and Net Pay. Apply conditional formatting to highlight Net Pay values above 150,000 in green.",
        filePrompt: "Upload your completed payroll workbook as a .xlsx file",
    },
    {
        number: 2,
        body: "Write a modern HTML and CSS webpage creating a responsive student profile card. The card must include a round avatar photo, student name, Year/Grade badge, a 3-item skills list, and a styled 'Send Message' button.",
        filePrompt: "Upload your code as a .html file or .zip archive",
    },
    {
        number: 3,
        body: "Design a relational database schema for a school library management system. List all necessary tables (Books, Members, Loans), identify primary keys, and define foreign key relationships. Write an SQL query to retrieve all currently overdue books.",
        filePrompt: null,
    },
    {
        number: 4,
        body: "Write a Python script that reads a text file, counts the frequency of every word, and prints the top 5 most frequent words in descending order.",
        filePrompt: "Upload your solution script as word_freq.py",
    },
];

// GET /api/cbt/sample-download?format=txt|docx&type=cbt|cbp
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") ?? "txt";
    const type = (searchParams.get("type") || searchParams.get("assessmentType") || "cbt").toLowerCase();
    const isPractical = type === "cbp" || type === "practical";
    const isCombined = type === "cbe" || type === "combined";

    // ─── Combined Mode Sample (CBE) ───────────────────────────────────────────
    if (isCombined) {
        if (format === "txt") {
            const lines: string[] = [
                "SECTION A: MULTIPLE CHOICE QUESTIONS",
                ""
            ];
            for (const q of SAMPLE_QUESTIONS.slice(0, 3)) {
                lines.push(`${q.number}. ${q.body}`);
                for (const [label, text] of Object.entries(q.options)) {
                    lines.push(`${label}. ${text}`);
                }
                lines.push(`Answer: ${q.answer}`);
                lines.push("");
            }

            lines.push("SECTION B: PRACTICAL TASKS");
            lines.push("");
            let practicalIdx = 4;
            for (const q of SAMPLE_PRACTICAL_TASKS.slice(0, 2)) {
                lines.push(`${practicalIdx}. ${q.body}`);
                if (q.filePrompt) {
                    lines.push(`File: ${q.filePrompt}`);
                }
                lines.push("");
                practicalIdx++;
            }

            return withPortalCors(new NextResponse(lines.join("\n"), {
                status: 200,
                headers: {
                    "Content-Type": "text/plain; charset=utf-8",
                    "Content-Disposition": 'attachment; filename="sample_combined_cbe_questions.txt"',
                },
            }));
        }

        if (format === "docx") {
            const children: Paragraph[] = [];

            children.push(
                new Paragraph({
                    text: "Sample CBE Combined Assessment — MCQ & Practical Tasks",
                    heading: HeadingLevel.HEADING_1,
                    spacing: { after: 200 },
                })
            );

            children.push(
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Combined Mode Rules: ",
                            bold: true,
                            size: 22,
                        }),
                        new TextRun({
                            text: "You can include both Multiple Choice Questions (A–D + Answer line) and Practical Tasks (instructions + optional File: attachment line) in the same assessment file.",
                            size: 22,
                        }),
                    ],
                    spacing: { after: 300 },
                })
            );

            // Section A: MCQ
            children.push(
                new Paragraph({
                    text: "SECTION A: MULTIPLE CHOICE QUESTIONS",
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 200, after: 150 },
                })
            );

            for (const q of SAMPLE_QUESTIONS.slice(0, 3)) {
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({ text: `${q.number}. ${q.body}`, bold: true, size: 24 }),
                        ],
                        spacing: { before: 150, after: 80 },
                    })
                );

                for (const [label, text] of Object.entries(q.options)) {
                    const isCorrect = label === q.answer;
                    children.push(
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: `${label}. ${text}`,
                                    size: 22,
                                    bold: isCorrect,
                                    color: isCorrect ? "1D6F42" : "333333",
                                }),
                            ],
                            indent: { left: 360 },
                            spacing: { after: 60 },
                        })
                    );
                }

                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({ text: `Answer: ${q.answer}`, bold: true, size: 22, color: "1D6F42" }),
                        ],
                        indent: { left: 360 },
                        spacing: { after: 80 },
                    })
                );

                children.push(new Paragraph({ text: "", spacing: { after: 80 } }));
            }

            // Section B: Practical
            children.push(
                new Paragraph({
                    text: "SECTION B: PRACTICAL TASKS",
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 300, after: 150 },
                })
            );

            let practicalIdx = 4;
            for (const q of SAMPLE_PRACTICAL_TASKS.slice(0, 2)) {
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({ text: `${practicalIdx}. ${q.body}`, bold: true, size: 23 }),
                        ],
                        spacing: { before: 150, after: 80 },
                    })
                );

                if (q.filePrompt) {
                    children.push(
                        new Paragraph({
                            children: [
                                new TextRun({ text: `File: ${q.filePrompt}`, bold: true, size: 21, color: "7C3AED" }),
                            ],
                            indent: { left: 360 },
                            spacing: { after: 80 },
                        })
                    );
                }

                children.push(new Paragraph({ text: "", spacing: { after: 80 } }));
                practicalIdx++;
            }

            const doc = new Document({ sections: [{ children }] });
            const buffer = await Packer.toBuffer(doc);

            return withPortalCors(new NextResponse(new Uint8Array(buffer), {
                status: 200,
                headers: {
                    "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "Content-Disposition": 'attachment; filename="sample_combined_cbe_questions.docx"',
                },
            }));
        }
    }

    if (isPractical) {
        if (format === "txt") {
            const lines: string[] = [];
            for (const q of SAMPLE_PRACTICAL_TASKS) {
                lines.push(`${q.number}. ${q.body}`);
                if (q.filePrompt) {
                    lines.push(`File: ${q.filePrompt}`);
                }
                lines.push("");
            }

            return withPortalCors(new NextResponse(lines.join("\n"), {
                status: 200,
                headers: {
                    "Content-Type": "text/plain; charset=utf-8",
                    "Content-Disposition": "attachment; filename=\"sample_practical_tasks.txt\"",
                },
            }));
        }

        if (format === "docx") {
            const children: Paragraph[] = [];

            // Title
            children.push(
                new Paragraph({
                    text: "Sample CBP Practical Tasks — Computer-Based Practical Format",
                    heading: HeadingLevel.HEADING_1,
                    spacing: { after: 300 },
                })
            );

            // Instructions
            children.push(
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Practical Upload Rules: ",
                            bold: true,
                            size: 22,
                        }),
                        new TextRun({
                            text: "Number each practical task (1. 2. 3. ...). Multi-line instructions, scenarios, or numbered sub-steps are supported. To specify an optional file attachment requirement, add a line starting with 'File: ...'. Leave a blank line between tasks.",
                            size: 22,
                        }),
                    ],
                    spacing: { after: 400 },
                })
            );

            // Tasks
            for (const q of SAMPLE_PRACTICAL_TASKS) {
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({ text: `${q.number}. ${q.body}`, bold: true, size: 23 }),
                        ],
                        spacing: { before: 200, after: 80 },
                    })
                );

                if (q.filePrompt) {
                    children.push(
                        new Paragraph({
                            children: [
                                new TextRun({ text: `File: ${q.filePrompt}`, bold: true, size: 21, color: "7C3AED" }),
                            ],
                            indent: { left: 360 },
                            spacing: { after: 80 },
                        })
                    );
                }

                children.push(new Paragraph({ text: "", spacing: { after: 120 } }));
            }

            const doc = new Document({ sections: [{ children }] });
            const buffer = await Packer.toBuffer(doc);

            return withPortalCors(new NextResponse(new Uint8Array(buffer), {
                status: 200,
                headers: {
                    "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "Content-Disposition": "attachment; filename=\"sample_practical_tasks.docx\"",
                },
            }));
        }
    }

    // Standard Multiple Choice CBT Sample
    if (format === "txt") {
        const lines: string[] = [];
        for (const q of SAMPLE_QUESTIONS) {
            lines.push(`${q.number}. ${q.body}`);
            for (const [label, text] of Object.entries(q.options)) {
                lines.push(`${label}. ${text}`);
            }
            lines.push(`Answer: ${q.answer}`);
            lines.push("");
        }

        return withPortalCors(new NextResponse(lines.join("\n"), {
            status: 200,
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Content-Disposition": "attachment; filename=\"sample_questions.txt\"",
            },
        }));
    }

    if (format === "docx") {
        const children: Paragraph[] = [];

        // Title
        children.push(
            new Paragraph({
                text: "Sample CBT Questions — Follow this format exactly",
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 300 },
            })
        );

        // Instructions
        children.push(
            new Paragraph({
                children: [
                    new TextRun({
                        text: "Rules: ",
                        bold: true,
                        size: 22,
                    }),
                    new TextRun({
                        text: "Number each question (1. 2. 3. ...). List options as A. B. C. D. Mark the correct answer with \"Answer: X\" on the line after the options. Leave a blank line between questions.",
                        size: 22,
                    }),
                ],
                spacing: { after: 400 },
            })
        );

        // Questions
        for (const q of SAMPLE_QUESTIONS) {
            children.push(
                new Paragraph({
                    children: [
                        new TextRun({ text: `${q.number}. ${q.body}`, bold: true, size: 24 }),
                    ],
                    spacing: { before: 200, after: 80 },
                })
            );

            // Options
            for (const [label, text] of Object.entries(q.options)) {
                const isCorrect = label === q.answer;
                children.push(
                    new Paragraph({
                        children: [
                            new TextRun({
                                text: `${label}. ${text}`,
                                size: 22,
                                bold: isCorrect,
                                color: isCorrect ? "1D6F42" : "333333",
                            }),
                        ],
                        indent: { left: 360 },
                        spacing: { after: 60 },
                    })
                );
            }

            // Answer line
            children.push(
                new Paragraph({
                    children: [
                        new TextRun({ text: `Answer: ${q.answer}`, bold: true, size: 22, color: "1D6F42" }),
                    ],
                    indent: { left: 360 },
                    spacing: { after: 80 },
                })
            );

            children.push(new Paragraph({ text: "", spacing: { after: 120 } }));
        }

        const doc = new Document({ sections: [{ children }] });
        const buffer = await Packer.toBuffer(doc);

        return withPortalCors(new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "Content-Disposition": "attachment; filename=\"sample_questions.docx\"",
            },
        }));
    }

    return portalJson({ error: "format must be txt or docx" }, { status: 400 });
}
