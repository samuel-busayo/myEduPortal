import { NextRequest, NextResponse } from "next/server";
import {
    Document, Paragraph, TextRun, HeadingLevel, Packer
} from "docx";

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

// GET /api/cbt/sample-download?format=txt|docx
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") ?? "txt";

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

        return new NextResponse(lines.join("\n"), {
            status: 200,
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Content-Disposition": "attachment; filename=\"sample_questions.txt\"",
            },
        });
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
            // Question body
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

            // Blank spacer
            children.push(new Paragraph({ text: "", spacing: { after: 120 } }));
        }

        const doc = new Document({ sections: [{ children }] });
        const buffer = await Packer.toBuffer(doc);

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "Content-Disposition": "attachment; filename=\"sample_questions.docx\"",
            },
        });
    }

    return NextResponse.json({ error: "format must be txt or docx" }, { status: 400 });
}
