/**
 * CBT & CBP Question File Parser
 * Supports .txt and .docx question and practical task upload formats.
 */

export interface ParsedOption {
    label: string; // "A" | "B" | "C" | "D"
    body: string;
    isCorrect: boolean;
}

export interface ParsedQuestion {
    body: string;
    questionType?: string; // "MCQ" | "PRACTICAL"
    filePrompt?: string | null;
    options: ParsedOption[];
}

export interface ParseResult {
    questions: ParsedQuestion[];
    errors: { line: number; message: string }[];
}

// ─── Multiple Choice Parser (CBT / CBE MCQ Section) ──────────────────────────

export function parseTxtContent(text: string): ParseResult {
    const lines = text
        .split(/\r?\n/)
        .map((l, i) => ({ raw: l, trimmed: l.trim(), lineNum: i + 1 }));

    const questions: ParsedQuestion[] = [];
    const errors: { line: number; message: string }[] = [];

    let currentQuestion: Partial<ParsedQuestion> & { answerLabel?: string } | null = null;

    const QUESTION_RE = /^(\d+)[.):\s]+(.+)/;
    const OPTION_RE = /^([A-Da-d])[.):\s]+(.+)/;
    const ANSWER_RE = /^answer\s*:\s*([A-Da-d])/i;

    const flushQuestion = (currentLine: number) => {
        if (!currentQuestion) return;

        const body = currentQuestion.body;
        const options = currentQuestion.options;
        const answerLabel = currentQuestion.answerLabel;

        if (!body) {
            errors.push({ line: currentLine, message: "Question has no body text." });
            currentQuestion = null;
            return;
        }
        if (!options || options.length < 2) {
            errors.push({ line: currentLine, message: `Question "${body.slice(0, 40)}..." has fewer than 2 options.` });
            currentQuestion = null;
            return;
        }
        if (!answerLabel) {
            errors.push({ line: currentLine, message: `Question "${body.slice(0, 40)}..." is missing an Answer line.` });
            currentQuestion = null;
            return;
        }

        const correctLabel = answerLabel.toUpperCase();
        const optionsWithCorrect: ParsedOption[] = options.map(opt => ({
            ...opt,
            isCorrect: opt.label === correctLabel,
        }));

        const hasCorrect = optionsWithCorrect.some(o => o.isCorrect);
        if (!hasCorrect) {
            errors.push({ line: currentLine, message: `Answer "${correctLabel}" doesn't match any option in "${body.slice(0, 40)}..."` });
            currentQuestion = null;
            return;
        }

        questions.push({ 
            body, 
            questionType: "MCQ", 
            filePrompt: null,
            options: optionsWithCorrect 
        });
        currentQuestion = null;
    };

    for (const { raw, trimmed, lineNum } of lines) {
        if (!trimmed) continue; // skip blank lines

        const questionMatch = trimmed.match(QUESTION_RE);
        const optionMatch = trimmed.match(OPTION_RE);
        const answerMatch = trimmed.match(ANSWER_RE);

        if (questionMatch) {
            flushQuestion(lineNum);
            const qBody = questionMatch[1] ? questionMatch[2] ?? "" : "";
            currentQuestion = { body: qBody.trim(), options: [] };
        } else if (answerMatch && currentQuestion) {
            currentQuestion.answerLabel = (answerMatch[1] ?? "").toUpperCase();
        } else if (optionMatch && currentQuestion) {
            currentQuestion.options = currentQuestion.options || [];
            currentQuestion.options.push({
                label: (optionMatch[1] ?? "").toUpperCase(),
                body: (optionMatch[2] ?? "").trim(),
                isCorrect: false,
            });
        } else if (currentQuestion && !optionMatch && !answerMatch) {
            if (!QUESTION_RE.test(trimmed)) {
                currentQuestion.body = (currentQuestion.body || "") + " " + trimmed;
            }
        }
    }

    // Flush final question
    flushQuestion(lines.length);

    return { questions, errors };
}

// ─── Practical Tasks Parser (CBP / CBE Practical Section) ─────────────────────

export function parsePracticalTxtContent(text: string): ParseResult {
    const lines = text
        .split(/\r?\n/)
        .map((l, i) => ({ raw: l, trimmed: l.trim(), lineNum: i + 1 }));

    const questions: ParsedQuestion[] = [];
    const errors: { line: number; message: string }[] = [];

    let currentTask: { bodyLines: string[]; filePrompt?: string | null } | null = null;

    const TASK_RE = /^(\d+|task\s*\d+)[.):\s]+(.+)/i;
    const FILE_RE = /^(file\s*(requirement|submission|prompt)?|attachment)\s*:\s*(.+)/i;

    const flushTask = (currentLine: number) => {
        if (!currentTask) return;
        const body = currentTask.bodyLines.join(" ").trim();
        if (!body) {
            errors.push({ line: currentLine, message: "Practical task has no instruction or question body." });
            currentTask = null;
            return;
        }

        questions.push({
            body,
            questionType: "PRACTICAL",
            filePrompt: currentTask.filePrompt || null,
            options: []
        });
        currentTask = null;
    };

    for (const { raw, trimmed, lineNum } of lines) {
        if (!trimmed) continue;

        const taskMatch = trimmed.match(TASK_RE);
        const fileMatch = trimmed.match(FILE_RE);

        if (taskMatch) {
            flushTask(lineNum);
            currentTask = {
                bodyLines: [taskMatch[2]?.trim() || ""],
                filePrompt: null,
            };
        } else if (fileMatch && currentTask) {
            currentTask.filePrompt = fileMatch[3]?.trim();
        } else if (currentTask) {
            currentTask.bodyLines.push(trimmed);
        }
    }

    flushTask(lines.length);

    return { questions, errors };
}


// ─── Combined Mode Parser (CBE: Both MCQ and Practical in same exam) ─────────

export function parseCombinedTxtContent(text: string): ParseResult {
    const lines = text
        .split(/\r?\n/)
        .map((l, i) => ({ raw: l, trimmed: l.trim(), lineNum: i + 1 }));

    const questions: ParsedQuestion[] = [];
    const errors: { line: number; message: string }[] = [];

    let currentSectionType: "MCQ" | "PRACTICAL" | null = null;
    let currentItem: {
        startLine: number;
        rawBodyLines: string[];
        options: ParsedOption[];
        answerLabel?: string;
        filePrompt?: string | null;
        explicitType?: "MCQ" | "PRACTICAL";
    } | null = null;

    const QUESTION_START_RE = /^(\d+|task\s*\d+|q\s*\d+)[.):\s]+(.+)/i;
    const OPTION_RE = /^([A-Da-d])[.):\s]+(.+)/;
    const ANSWER_RE = /^(answer|ans|correct)\s*:\s*([A-Da-d])/i;
    const FILE_RE = /^(file\s*(requirement|submission|prompt)?|attachment)\s*:\s*(.+)/i;
    const SECTION_HEADER_RE = /^(section|part|---|===\s*)/i;
    const TYPE_TAG_RE = /^\[(mcq|cbt|practical|cbp)\]/i;

    const flushItem = (endLine: number) => {
        if (!currentItem) return;

        const rawBody = currentItem.rawBodyLines.join(" ").trim();
        if (!rawBody && currentItem.options.length === 0) {
            currentItem = null;
            return;
        }

        let isPractical = false;

        if (currentItem.explicitType === "PRACTICAL") {
            isPractical = true;
        } else if (currentItem.explicitType === "MCQ") {
            isPractical = false;
        } else if (currentItem.filePrompt) {
            isPractical = true;
        } else if (currentSectionType === "PRACTICAL") {
            isPractical = true;
        } else if (currentSectionType === "MCQ") {
            isPractical = false;
        } else if (currentItem.options.length >= 2 && currentItem.answerLabel) {
            isPractical = false;
        } else if (currentItem.options.length === 0) {
            isPractical = true;
        } else {
            isPractical = false;
        }

        if (isPractical) {
            if (!rawBody) {
                errors.push({ line: currentItem.startLine, message: "Practical task has no instruction or question body." });
                currentItem = null;
                return;
            }

            questions.push({
                body: rawBody,
                questionType: "PRACTICAL",
                filePrompt: currentItem.filePrompt || null,
                options: [],
            });
        } else {
            if (!rawBody) {
                errors.push({ line: currentItem.startLine, message: "Question has no body text." });
                currentItem = null;
                return;
            }

            if (currentItem.options.length < 2) {
                errors.push({ 
                    line: currentItem.startLine, 
                    message: `Question "${rawBody.slice(0, 40)}..." has fewer than 2 options.` 
                });
                currentItem = null;
                return;
            }

            if (!currentItem.answerLabel) {
                errors.push({ 
                    line: currentItem.startLine, 
                    message: `Question "${rawBody.slice(0, 40)}..." is missing an Answer line.` 
                });
                currentItem = null;
                return;
            }

            const correctLabel = currentItem.answerLabel.toUpperCase();
            const optionsWithCorrect: ParsedOption[] = currentItem.options.map(opt => ({
                ...opt,
                isCorrect: opt.label === correctLabel,
            }));

            const hasCorrect = optionsWithCorrect.some(o => o.isCorrect);
            if (!hasCorrect) {
                errors.push({ 
                    line: currentItem.startLine, 
                    message: `Answer "${correctLabel}" doesn't match any option in "${rawBody.slice(0, 40)}..."` 
                });
                currentItem = null;
                return;
            }

            questions.push({
                body: rawBody,
                questionType: "MCQ",
                filePrompt: null,
                options: optionsWithCorrect,
            });
        }

        currentItem = null;
    };

    for (const { raw, trimmed, lineNum } of lines) {
        if (!trimmed) continue;

        if (SECTION_HEADER_RE.test(trimmed)) {
            const lower = trimmed.toLowerCase();
            if (lower.includes("practical") || lower.includes("cbp") || lower.includes("task")) {
                flushItem(lineNum);
                currentSectionType = "PRACTICAL";
                continue;
            } else if (lower.includes("mcq") || lower.includes("cbt") || lower.includes("choice") || lower.includes("objective")) {
                flushItem(lineNum);
                currentSectionType = "MCQ";
                continue;
            }
        }

        const qMatch = trimmed.match(QUESTION_START_RE);
        const optMatch = trimmed.match(OPTION_RE);
        const ansMatch = trimmed.match(ANSWER_RE);
        const fileMatch = trimmed.match(FILE_RE);

        if (qMatch) {
            flushItem(lineNum);
            let bodyText = qMatch[2]?.trim() || "";
            let explicitType: "MCQ" | "PRACTICAL" | undefined = undefined;

            const innerTag = bodyText.match(TYPE_TAG_RE);
            if (innerTag) {
                const tag = innerTag[1]?.toLowerCase();
                if (tag === "practical" || tag === "cbp") explicitType = "PRACTICAL";
                if (tag === "mcq" || tag === "cbt") explicitType = "MCQ";
                bodyText = bodyText.slice(innerTag[0].length).trim();
            }

            currentItem = {
                startLine: lineNum,
                rawBodyLines: [bodyText],
                options: [],
                explicitType,
            };
        } else if (fileMatch && currentItem) {
            currentItem.filePrompt = fileMatch[3]?.trim();
        } else if (ansMatch && currentItem) {
            currentItem.answerLabel = (ansMatch[2] ?? "").toUpperCase();
        } else if (optMatch && currentItem && currentItem.explicitType !== "PRACTICAL" && currentSectionType !== "PRACTICAL") {
            currentItem.options.push({
                label: (optMatch[1] ?? "").toUpperCase(),
                body: (optMatch[2] ?? "").trim(),
                isCorrect: false,
            });
        } else if (currentItem) {
            if (currentItem.options.length > 0 && !ansMatch && !fileMatch) {
                const lastOpt = currentItem.options[currentItem.options.length - 1];
                if (lastOpt) {
                    lastOpt.body = lastOpt.body + " " + trimmed;
                }
            } else {
                currentItem.rawBodyLines.push(trimmed);
            }
        }
    }

    flushItem(lines.length);

    return { questions, errors };
}

// ─── DOCX Support ─────────────────────────────────────────────────────────────

export async function parseDocxBuffer(
    buffer: ArrayBuffer | Buffer,
    assessmentType: string = "CBT"
): Promise<ParseResult> {
    try {
        const mammoth = await import("mammoth");
        const isBuffer = typeof Buffer !== "undefined" && Buffer.isBuffer(buffer);
        const input = isBuffer ? { buffer: buffer as Buffer } : { arrayBuffer: buffer as ArrayBuffer };
        
        const result = await mammoth.extractRawText(input);
        const raw = (assessmentType || "CBT").toUpperCase().trim();
        const isCbe = raw.endsWith("_CBE") || raw === "CBE" || raw.includes("COMBINED");
        const isCbp = !isCbe && (
            raw.endsWith("_CBP") || raw === "CBP" || raw.includes("CBP") ||
            raw.includes("PRACTICAL") || raw === "ASSIGNMENT" || (raw.startsWith("ASSIGNMENT") && !raw.endsWith("_CBT"))
        );
        if (isCbp) {
            return parsePracticalTxtContent(result.value);
        } else if (isCbe) {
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

    const raw = (assessmentType || "CBT").toUpperCase().trim();
    const isCbe = raw.endsWith("_CBE") || raw === "CBE" || raw.includes("COMBINED");
    const isCbp = !isCbe && (
        raw.endsWith("_CBP") || raw === "CBP" || raw.includes("CBP") ||
        raw.includes("PRACTICAL") || raw === "ASSIGNMENT" || (raw.startsWith("ASSIGNMENT") && !raw.endsWith("_CBT"))
    );
    if (isCbp) {
        return parsePracticalTxtContent(text);
    } else if (isCbe) {
        return parseCombinedTxtContent(text);
    } else {
        return parseTxtContent(text);
    }
}
