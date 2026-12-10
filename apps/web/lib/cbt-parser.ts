import { resolveAssessmentCategory } from "./cbt-category";
import {
    parseCombinedTxtContent,
    parsePracticalTxtContent,
    parseTxtContent,
    type ParseResult,
} from "./cbt-txt-parser";

export * from "./cbt-txt-parser";

// ─── DOCX Support ─────────────────────────────────────────────────────────────

export async function parseDocxBuffer(
    buffer: ArrayBuffer | Buffer,
    assessmentType: string = "CBT"
): Promise<ParseResult> {
    try {
        const mammothMod: any = typeof window !== "undefined"
            ? await import("mammoth/mammoth.browser.js")
            : await import("mammoth");
        const mammoth = mammothMod.default || mammothMod;
        const isBuffer = typeof Buffer !== "undefined" && Buffer.isBuffer(buffer);
        const input = isBuffer ? { buffer: buffer as Buffer } : { arrayBuffer: buffer as ArrayBuffer };

        const result = await mammoth.extractRawText(input);
        const category = resolveAssessmentCategory({ assessmentType });
        if (category === "CBP") {
            return parsePracticalTxtContent(result.value);
        } else if (category === "CBE") {
            return parseCombinedTxtContent(result.value);
        } else {
            return parseTxtContent(result.value);
        }
    } catch (error) {
        console.error("DOCX parse error:", error);
        return {
            questions: [],
            errors: [{ line: 0, message: "Failed to extract text from DOCX file. Ensure it's a valid .docx file." }],
        };
    }
}

// ─── Main Entry Point ─────────────────────────────────────────────────────────

export async function parseQuestionFile(
    content: string | Buffer | ArrayBuffer,
    format: "txt" | "docx",
    assessmentType: string = "CBT"
): Promise<ParseResult> {
    if (format === "docx") {
        if (typeof content === "string") {
            return { questions: [], errors: [{ line: 0, message: "DOCX requires a Buffer or ArrayBuffer, not a string." }] };
        }
        return parseDocxBuffer(content, assessmentType);
    }

    let text: string;
    if (typeof content === "string") text = content;
    else if (content instanceof ArrayBuffer) text = new TextDecoder().decode(content);
    else text = content.toString("utf-8");

    const category = resolveAssessmentCategory({ assessmentType });
    if (category === "CBP") {
        return parsePracticalTxtContent(text);
    } else if (category === "CBE") {
        return parseCombinedTxtContent(text);
    } else {
        return parseTxtContent(text);
    }
}
