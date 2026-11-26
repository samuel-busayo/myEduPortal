import { resolveAssessmentCategory } from "./cbt-category";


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

// ─── Shared MCQ helpers ───────────────────────────────────────────────────────

const OPTION_LABELS: string[] = ["A", "B", "C", "D"];

// Unambiguous option markers: "A." "A)" "(A)" "A:"
const STRICT_OPTION_RE = /^\(?([A-Da-d])[.):]\s*(.+)$/;
// Looser markers: "C, text" / "C - text" / "C text". These are ONLY trusted when the
// label is exactly the next one we expect (B after A, C after B ...). This stops wrapped
// question text such as "A new technology..." or "C, D and E are..." from being mistaken
// for options, while still rescuing options typed as "C, Smart Chips".
const LOOSE_OPTION_RE = /^\(?([A-Da-d])(?:,|\s-\s|\s)\s*(.+)$/;

function matchOptionLine(trimmed: string, existing: ParsedOption[]): ParsedOption | null {
    const strict = trimmed.match(STRICT_OPTION_RE);
    if (strict) {
        return {
            label: (strict[1] ?? "").toUpperCase(),
            body: (strict[2] ?? "").trim(),
            isCorrect: false,
        };
    }

    // Never treat a bare "A ..." line as option A (it is usually the article "A").
    const expected = OPTION_LABELS[existing.length];
    if (!expected || existing.length === 0) return null;

    const loose = trimmed.match(LOOSE_OPTION_RE);
    if (loose && (loose[1] ?? "").toUpperCase() === expected) {
        return { label: expected, body: (loose[2] ?? "").trim(), isCorrect: false };
    }
    return null;
}

/**
 * Splits "A. Lagos B. Abuja C. Ibadan D. Kano" (all options on one line) into 4 options.
 * Only splits when the chain runs A → D so ordinary option text is never cut by accident.
 */
function splitInlineOptions(first: ParsedOption): ParsedOption[] {
    if (first.label !== "A") return [first];

    const parts: ParsedOption[] = [];
    let label = first.label;
    let rest = first.body;

    while (true) {
        const nextLabel = OPTION_LABELS[OPTION_LABELS.indexOf(label) + 1];
        if (!nextLabel) break;
        const marker = rest.match(new RegExp(`\\s+${nextLabel}[.)]\\s+`));
        if (!marker || marker.index === undefined) break;
        parts.push({ label, body: rest.slice(0, marker.index).trim(), isCorrect: false });
        rest = rest.slice(marker.index + marker[0].length);
        label = nextLabel;
    }
    parts.push({ label, body: rest.trim(), isCorrect: false });

    return label === "D" && parts.every((p) => p.body) ? parts : [first];
}

/**
 * Adds a (non-blocking) warning when an MCQ was parsed with an incomplete option set,
 * including a hint when the missing option text appears to have been merged into the question.
 */
function warnOnIncompleteOptions(
    body: string,
    options: ParsedOption[],
    line: number,
    errors: ParseResult["errors"]
) {
    const labels = options.map((o) => o.label);
    const preview = `Question "${body.slice(0, 40)}..."`;

    const duplicates = [...new Set(labels.filter((l, i) => labels.indexOf(l) !== i))];
    if (duplicates.length > 0) {
        errors.push({ line, message: `${preview} repeats option label(s) ${duplicates.join(", ")}.` });
    }

    const missing = OPTION_LABELS.filter((l) => !labels.includes(l));
    if (missing.length === 0) return;

    const highest = Math.max(...labels.map((l) => OPTION_LABELS.indexOf(l)));
    const gaps = missing.filter((l) => OPTION_LABELS.indexOf(l) < highest);
    const mergedIntoBody = missing.filter((l) =>
        new RegExp(`(^|\\s)${l}[.,):]\\s*\\S`).test(body)
    );

    if (gaps.length > 0) {
        let message = `${preview} is missing option ${gaps.join(", ")} (found ${labels.join(", ")}).`;
        if (mergedIntoBody.length > 0) {
            message += ` Option ${mergedIntoBody.join(", ")} looks merged into the question text.`;
        }
        errors.push({ line, message: `${message} Fix it before importing.` });
    } else if (options.length < 4) {
        let message = `${preview} has only ${options.length} options (${labels.join(", ")}).`;
        if (mergedIntoBody.length > 0) {
            message += ` Option ${mergedIntoBody.join(", ")} looks merged into the question text.`;
        }
        errors.push({ line, message });
    }
}

// ─── Multiple Choice Parser (CBT / CBE MCQ Section) ──────────────────────────

interface PendingQuestion {
    body: string;
    options: ParsedOption[];
    answerLabel?: string;
    startLine: number;
}

export function parseTxtContent(text: string): ParseResult {
    const lines = text
        .split(/\r?\n/)
        .map((l, i) => ({ raw: l, trimmed: l.trim(), lineNum: i + 1 }));

    const questions: ParsedQuestion[] = [];
    const errors: { line: number; message: string }[] = [];

    let currentQuestion = null as PendingQuestion | null;

    // "12. text" / "12) text" / "12: text" (but NOT "3.5 litres")
    const QUESTION_EXPLICIT_RE = /^\d+[.):](?!\d)\s*(.+)/;
    // "12 text" — only accepted when no question is open or the open one already has its answer
    const QUESTION_LOOSE_RE = /^\d+\s+(.+)/;
    const ANSWER_RE = /^(?:answer|ans|correct(?:\s+answer)?)\s*[:=\-]\s*\(?([A-Da-d])\)?/i;

    const flushQuestion = () => {
        const pending = currentQuestion;
        currentQuestion = null;
        if (!pending) return;

        const { body, options, answerLabel, startLine } = pending;

        if (!body) {
            errors.push({ line: startLine, message: "Question has no body text." });
            return;
        }
        if (options.length < 2) {
            errors.push({ line: startLine, message: `Question "${body.slice(0, 40)}..." has fewer than 2 options.` });
            return;
        }
        if (!answerLabel) {
            errors.push({ line: startLine, message: `Question "${body.slice(0, 40)}..." is missing an Answer line.` });
            return;
        }

        const correctLabel = answerLabel.toUpperCase();
        const optionsWithCorrect: ParsedOption[] = options
            .map(opt => ({ ...opt, isCorrect: opt.label === correctLabel }))
            .sort((a, b) => a.label.localeCompare(b.label));

        const hasCorrect = optionsWithCorrect.some(o => o.isCorrect);
        if (!hasCorrect) {
            errors.push({ line: startLine, message: `Answer "${correctLabel}" doesn't match any option in "${body.slice(0, 40)}..."` });
            return;
        }

        warnOnIncompleteOptions(body, optionsWithCorrect, startLine, errors);

        questions.push({
            body,
            questionType: "MCQ",
            filePrompt: null,
            options: optionsWithCorrect
        });
    };

    for (const { trimmed, lineNum } of lines) {
        if (!trimmed) continue; // skip blank lines

        const answerMatch = trimmed.match(ANSWER_RE);
        if (answerMatch && currentQuestion) {
            currentQuestion.answerLabel = (answerMatch[1] ?? "").toUpperCase();
            continue;
        }

        let questionMatch = trimmed.match(QUESTION_EXPLICIT_RE);
        if (!questionMatch && (!currentQuestion || currentQuestion.answerLabel)) {
            questionMatch = trimmed.match(QUESTION_LOOSE_RE);
        }
        if (questionMatch) {
            flushQuestion();
            currentQuestion = {
                body: (questionMatch[1] ?? "").trim(),
                options: [],
                startLine: lineNum,
            };
            continue;
        }

        if (!currentQuestion) continue; // stray text before the first question

        const option = matchOptionLine(trimmed, currentQuestion.options);
        if (option) {
            currentQuestion.options.push(...splitInlineOptions(option));
            continue;
        }

        if (currentQuestion.answerLabel) continue; // ignore trailing notes after the Answer line

        if (currentQuestion.options.length > 0) {
            // Wrapped option text belongs to the last option, not to the question
            const lastOption = currentQuestion.options[currentQuestion.options.length - 1];
            if (lastOption) lastOption.body = `${lastOption.body} ${trimmed}`.trim();
        } else {
            currentQuestion.body = `${currentQuestion.body} ${trimmed}`.trim();
        }
    }

    // Flush final question
    flushQuestion();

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

interface PendingCombinedItem {
    startLine: number;
    rawBodyLines: string[];
    options: ParsedOption[];
    answerLabel?: string;
    filePrompt?: string | null;
    explicitType?: "MCQ" | "PRACTICAL";
}

export function parseCombinedTxtContent(text: string): ParseResult {
    const lines = text
        .split(/\r?\n/)
        .map((l, i) => ({ raw: l, trimmed: l.trim(), lineNum: i + 1 }));

    const questions: ParsedQuestion[] = [];
    const errors: { line: number; message: string }[] = [];

    let currentSectionType = null as "MCQ" | "PRACTICAL" | null;
    let currentItem = null as PendingCombinedItem | null;

    // "1." "1)" "1:" (but NOT "3.5 litres"), "Task 2 ..." and "Q3 ..."
    const QUESTION_EXPLICIT_RE = /^(?:\d+[.):](?!\d)|(?:task|q)\s*\d+[.):\s])\s*(.+)/i;
    const QUESTION_LOOSE_RE = /^\d+\s+(.+)/;
    const ANSWER_RE = /^(?:answer|ans|correct(?:\s+answer)?)\s*[:=\-]\s*\(?([A-Da-d])\)?/i;
    const FILE_RE = /^(file\s*(requirement|submission|prompt)?|attachment)\s*:\s*(.+)/i;
    // "SECTION A: MCQ", "PART B - PRACTICAL", "---", "===" (NOT "Part of the cell ...")
    const SECTION_HEADER_RE = /^(?:(?:section|part)\s+(?:[A-Za-z]|\d+|[IVX]+)\b|---|===)/i;
    const TYPE_TAG_RE = /^\[(mcq|cbt|practical|cbp)\]/i;

    const isPracticalContext = (item: PendingCombinedItem) =>
        item.explicitType === "PRACTICAL" || currentSectionType === "PRACTICAL" || Boolean(item.filePrompt);

    const flushItem = () => {
        const item = currentItem;
        currentItem = null;
        if (!item) return;

        const rawBody = item.rawBodyLines.join(" ").trim();
        if (!rawBody && item.options.length === 0) {
            return;
        }

        let isPractical = false;

        if (item.explicitType === "PRACTICAL") {
            isPractical = true;
        } else if (item.explicitType === "MCQ") {
            isPractical = false;
        } else if (item.filePrompt) {
            isPractical = true;
        } else if (currentSectionType === "PRACTICAL") {
            isPractical = true;
        } else if (currentSectionType === "MCQ") {
            isPractical = false;
        } else if (item.options.length >= 2 && item.answerLabel) {
            isPractical = false;
        } else if (item.options.length === 0) {
            isPractical = true;
        } else {
            isPractical = false;
        }

        if (isPractical) {
            if (!rawBody) {
                errors.push({ line: item.startLine, message: "Practical task has no instruction or question body." });
                return;
            }

            questions.push({
                body: rawBody,
                questionType: "PRACTICAL",
                filePrompt: item.filePrompt || null,
                options: [],
            });
            return;
        }

        if (!rawBody) {
            errors.push({ line: item.startLine, message: "Question has no body text." });
            return;
        }

        if (item.options.length < 2) {
            errors.push({
                line: item.startLine,
                message: `Question "${rawBody.slice(0, 40)}..." has fewer than 2 options.`
            });
            return;
        }

        if (!item.answerLabel) {
            errors.push({
                line: item.startLine,
                message: `Question "${rawBody.slice(0, 40)}..." is missing an Answer line.`
            });
            return;
        }

        const correctLabel = item.answerLabel.toUpperCase();
        const optionsWithCorrect: ParsedOption[] = item.options
            .map(opt => ({ ...opt, isCorrect: opt.label === correctLabel }))
            .sort((a, b) => a.label.localeCompare(b.label));

        const hasCorrect = optionsWithCorrect.some(o => o.isCorrect);
        if (!hasCorrect) {
            errors.push({
                line: item.startLine,
                message: `Answer "${correctLabel}" doesn't match any option in "${rawBody.slice(0, 40)}..."`
            });
            return;
        }

        warnOnIncompleteOptions(rawBody, optionsWithCorrect, item.startLine, errors);

        questions.push({
            body: rawBody,
            questionType: "MCQ",
            filePrompt: null,
            options: optionsWithCorrect,
        });
    };

    for (const { trimmed, lineNum } of lines) {
        if (!trimmed) continue;

        if (SECTION_HEADER_RE.test(trimmed) && trimmed.length <= 80) {
            const lower = trimmed.toLowerCase();
            if (lower.includes("practical") || lower.includes("cbp") || lower.includes("task")) {
                flushItem();
                currentSectionType = "PRACTICAL";
                continue;
            } else if (lower.includes("mcq") || lower.includes("cbt") || lower.includes("choice") || lower.includes("objective")) {
                flushItem();
                currentSectionType = "MCQ";
                continue;
            }
        }

        const ansMatch = trimmed.match(ANSWER_RE);
        const fileMatch = trimmed.match(FILE_RE);

        let qMatch = trimmed.match(QUESTION_EXPLICIT_RE);
        if (!qMatch) {
            const looseAllowed =
                !currentItem ||
                Boolean(currentItem.answerLabel) ||
                (currentItem.options.length === 0 && isPracticalContext(currentItem));
            if (looseAllowed) qMatch = trimmed.match(QUESTION_LOOSE_RE);
        }

        if (qMatch) {
            flushItem();
            let bodyText = qMatch[1]?.trim() || "";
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
            continue;
        }

        if (!currentItem) continue;

        if (fileMatch) {
            currentItem.filePrompt = fileMatch[3]?.trim();
            continue;
        }

        if (ansMatch) {
            currentItem.answerLabel = (ansMatch[1] ?? "").toUpperCase();
            continue;
        }

        const optionsAllowed =
            currentItem.explicitType !== "PRACTICAL" && currentSectionType !== "PRACTICAL";
        const option = optionsAllowed ? matchOptionLine(trimmed, currentItem.options) : null;
        if (option) {
            currentItem.options.push(...splitInlineOptions(option));
            continue;
        }

        if (currentItem.options.length > 0) {
            const lastOpt = currentItem.options[currentItem.options.length - 1];
            if (lastOpt && !currentItem.answerLabel) {
                lastOpt.body = `${lastOpt.body} ${trimmed}`.trim();
            }
        } else {
            currentItem.rawBodyLines.push(trimmed);
        }
    }

    flushItem();

    return { questions, errors };
}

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
