"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
    Download,
    Printer,
    Loader2,
    FileText,
    CheckCircle2,
    FlaskConical,
    Layers,
    Monitor,
} from "lucide-react";
import { toast } from "sonner";
import {
    resolveAssessmentCategory,
    extractCbeScores,
    stripCbeConfig,
} from "@/lib/cbt-category";

export interface ExamPaperSchoolInfo {
    name: string;
    campusName?: string | null;
    logoUrl?: string | null;
    email?: string | null;
    themePrimary?: string | null;
    themeSecondary?: string | null;
    reportSettings?: {
        reportSchoolName?: string | null;
        address?: string | null;
        slogan?: string | null;
        telephone?: string | null;
        email?: string | null;
    } | null;
}

export interface ExamPaperOption {
    id: string;
    label: string;
    body: string;
    isCorrect: boolean;
    imageUrl?: string | null;
}

export interface ExamPaperQuestion {
    id: string;
    orderIndex?: number;
    body: string;
    imageUrl?: string | null;
    scoreValue?: number;
    questionType?: string;
    filePrompt?: string | null;
    options?: ExamPaperOption[];
}

export interface ExamPaperData {
    id: string;
    title: string;
    status?: string;
    totalScore: number;
    duration: number;
    passMark?: number | null;
    instructions?: string | null;
    startAt?: string | Date | null;
    endAt?: string | Date | null;
    assessmentType?: string | null;
    allowFileUpload?: boolean;
    targetArmIds?: string[];
    subject?: { name: string } | null;
    subjectName?: string;
    class?: { name: string; arms?: { id: string; name: string }[] } | null;
    className?: string;
    classArm?: { name: string } | null;
    targetArmsLabel?: string;
    creator?: { name?: string | null } | null;
    creatorName?: string | null;
    school?: ExamPaperSchoolInfo | null;
    questions?: ExamPaperQuestion[];
}

interface ExamPdfExportModalProps {
    isOpen: boolean;
    onClose: () => void;
    exam: ExamPaperData | null;
    questionsOverride?: ExamPaperQuestion[];
    schoolOverride?: ExamPaperSchoolInfo | null;
}

/**
 * Converts HTML from Quill/RichTextEditor into print/PDF-safe HTML with
 * KaTeX formulas pre-rendered to MathML + HTML spans.
 */
function renderRichHtmlWithKatex(rawHtml?: string | null): string {
    if (!rawHtml) return "";
    if (typeof window === "undefined") return rawHtml;

    try {
        const doc = new DOMParser().parseFromString(rawHtml, "text/html");
        const formulas = doc.querySelectorAll("span.ql-formula[data-value]");
        formulas.forEach((span) => {
            const latex = span.getAttribute("data-value") || "";
            if (!latex) return;
            try {
                span.innerHTML = katex.renderToString(latex, {
                    throwOnError: false,
                    displayMode: false,
                });
            } catch {
                // Keep raw text fallback
            }
        });
        return doc.body.innerHTML;
    } catch {
        return rawHtml;
    }
}

function stripHtmlForCheck(html?: string | null): string {
    if (!html) return "";
    return html
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function hasComplexMarkup(html?: string | null): boolean {
    if (!html) return false;
    return /<(img|table|pre|ol|ul|blockquote|br)/i.test(html) || /ql-formula/i.test(html);
}

async function toDataUrl(url: string): Promise<string | null> {
    if (!url) return null;
    if (url.startsWith("data:")) return url;
    try {
        const res = await fetch(url, { mode: "cors" });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob.type.startsWith("image/")) return null;
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch {
        return null;
    }
}

export function ExamPdfExportModal({
    isOpen,
    onClose,
    exam,
    questionsOverride,
    schoolOverride,
}: ExamPdfExportModalProps) {
    const paperRef = useRef<HTMLDivElement>(null);
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const [includeAnswerKey, setIncludeAnswerKey] = useState(false);
    const [showMarks, setShowMarks] = useState(true);
    const [showCandidateBox, setShowCandidateBox] = useState(true);
    const [showAnswerLines, setShowAnswerLines] = useState(true);
    const [resolvedLogoUrl, setResolvedLogoUrl] = useState<string | null>(null);

    const questions = useMemo(() => {
        const list = questionsOverride || exam?.questions || [];
        return [...list].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
    }, [questionsOverride, exam?.questions]);

    const school: ExamPaperSchoolInfo | null = schoolOverride || exam?.school || null;
    const schoolName =
        school?.reportSettings?.reportSchoolName?.trim() ||
        school?.name ||
        "SCHOOL EXAMINATION BOARD";
    const campusName = school?.campusName?.trim() || null;
    const schoolSlogan = school?.reportSettings?.slogan?.trim() || null;
    const schoolAddress = school?.reportSettings?.address?.trim() || null;
    const schoolTelephone = school?.reportSettings?.telephone?.trim() || null;
    const schoolEmail =
        school?.reportSettings?.email?.trim() || school?.email?.trim() || null;
    const primaryColor = school?.themePrimary || "#141f52";
    const secondaryColor = school?.themeSecondary || "#c8a84b";

    // Preload logo as data URL so html2canvas never drops remote logos
    useEffect(() => {
        let cancelled = false;
        const rawLogo = school?.logoUrl;
        if (!isOpen || !rawLogo) {
            setResolvedLogoUrl(null);
            return;
        }
        toDataUrl(rawLogo).then((dataUrl) => {
            if (!cancelled) {
                setResolvedLogoUrl(dataUrl);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [isOpen, school?.logoUrl]);

    const examCat = useMemo(() => {
        if (!exam) return "CBT";
        return resolveAssessmentCategory({
            assessmentType: exam.assessmentType,
            allowFileUpload: exam.allowFileUpload,
            questions,
        });
    }, [exam, questions]);

    const isAssignment = (exam?.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT");
    const cbeScores = exam && examCat === "CBE" ? extractCbeScores(exam) : null;
    const cleanInstructions = stripCbeConfig(exam?.instructions);

    const mcqQuestions = useMemo(
        () => questions.filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL"),
        [questions]
    );
    const practicalQuestions = useMemo(
        () => questions.filter((q) => (q.questionType || "").toUpperCase() === "PRACTICAL"),
        [questions]
    );

    const subjectName = exam?.subject?.name || exam?.subjectName || "Subject";
    const className = exam?.class?.name || exam?.className || "Class";
    const armsLabel = useMemo(() => {
        if (!exam) return "All Arms";
        if (exam.targetArmsLabel) return exam.targetArmsLabel;
        if (exam.targetArmIds && exam.targetArmIds.length > 0 && exam.class?.arms?.length) {
            const matched = exam.class.arms
                .filter((a) => exam.targetArmIds!.includes(a.id))
                .map((a) => a.name);
            if (matched.length > 0) return matched.join(", ");
        }
        return exam.classArm?.name || "All Arms";
    }, [exam]);

    const formatTypeLabel = useMemo(() => {
        const prefix = isAssignment ? "ASSIGNMENT" : "EXAMINATION";
        if (examCat === "CBE") return `COMBINED ASSESSMENT (CBE) — OBJECTIVE & PRACTICAL ${prefix}`;
        if (examCat === "CBP") return `PRACTICAL ASSESSMENT (CBP) — ${prefix}`;
        return `COMPUTER-BASED TEST (CBT) — OBJECTIVE ${prefix}`;
    }, [examCat, isAssignment]);

    const examDateLabel = useMemo(() => {
        if (!exam?.startAt) return "—";
        try {
            const start = new Date(exam.startAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            });
            if (!exam.endAt) return start;
            const end = new Date(exam.endAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            });
            return start === end ? start : `${start} – ${end}`;
        } catch {
            return "—";
        }
    }, [exam?.startAt, exam?.endAt]);

    const buildSafeFilename = () => {
        const raw = `${exam?.title || "Exam"}_${subjectName}_${className}${includeAnswerKey ? "_MarkingScheme" : ""}`;
        return raw.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") + ".pdf";
    };

    const handleDownloadPdf = async () => {
        if (!paperRef.current || !exam) return;
        if (questions.length === 0) {
            toast.error("Cannot export PDF: this examination has no questions yet.");
            return;
        }

        setIsExportingPdf(true);
        try {
            // Convert any cross-origin question/option images inside the container into inline data URLs temporarily
            const container = paperRef.current;
            const imgs = Array.from(container.querySelectorAll("img"));
            const originalSrcs: { img: HTMLImageElement; src: string }[] = [];

            await Promise.all(
                imgs.map(async (img) => {
                    const src = img.getAttribute("src") || "";
                    if (!src || src.startsWith("data:")) return;
                    const converted = await toDataUrl(src);
                    if (converted) {
                        originalSrcs.push({ img, src });
                        img.setAttribute("src", converted);
                    }
                })
            );

            const html2pdfModule = await import("html2pdf.js" as any);
            const html2pdf = html2pdfModule.default || html2pdfModule;

            const opt = {
                margin: [10, 10, 12, 10],
                filename: buildSafeFilename(),
                image: { type: "jpeg", quality: 0.98 },
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: "#ffffff",
                    logging: false,
                },
                jsPDF: {
                    unit: "mm",
                    format: "a4",
                    orientation: "portrait",
                },
                pagebreak: {
                    mode: ["avoid-all", "css", "legacy"],
                },
            };

            await html2pdf().set(opt).from(container).save();

            // Restore original image sources
            for (const item of originalSrcs) {
                item.img.setAttribute("src", item.src);
            }

            toast.success("Exam paper exported as PDF!");
        } catch (err) {
            console.error("[ExamPdfExport] PDF generation error:", err);
            toast.error("Direct PDF generation failed. Try 'Print / Save PDF' as an alternative.");
        } finally {
            setIsExportingPdf(false);
        }
    };

    const handlePrintPaper = () => {
        if (!paperRef.current || !exam) return;
        if (questions.length === 0) {
            toast.error("Cannot print: this examination has no questions yet.");
            return;
        }

        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (!doc) {
            document.body.removeChild(iframe);
            toast.error("Unable to open print preview.");
            return;
        }

        // Collect KaTeX stylesheets from parent document so math renders crisply in vector print
        const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
            .filter((el) => {
                if (el.tagName === "LINK") {
                    const href = el.getAttribute("href") || "";
                    return href.includes("katex");
                }
                return el.textContent?.includes(".katex");
            })
            .map((el) => el.outerHTML)
            .join("\n");

        doc.open();
        doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${exam.title} - ${subjectName}</title>
  ${styleLinks}
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.45/dist/katex.min.css" />
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 0; background: #ffffff; color: #0f172a; font-family: Arial, Helvetica, sans-serif; }
    .exam-q-block { page-break-inside: avoid; break-inside: avoid; }
    .exam-page-break { page-break-before: always; break-before: page; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  ${paperRef.current.outerHTML}
</body>
</html>`);
        doc.close();

        setTimeout(() => {
            try {
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
            } finally {
                setTimeout(() => {
                    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
                }, 1500);
            }
        }, 450);
    };

    if (!exam) return null;

    const renderQuestionBlock = (q: ExamPaperQuestion, displayNumber: number, isPracticalTask: boolean) => {
        const renderedBody = renderRichHtmlWithKatex(q.body);
        const options = q.options || [];

        // Check if all MCQ options can fit neatly in a 2-column grid
        const canUseTwoColumnOptions =
            !isPracticalTask &&
            options.length > 0 &&
            options.every((opt) => {
                const txt = stripHtmlForCheck(opt.body);
                return txt.length <= 42 && !opt.imageUrl && !hasComplexMarkup(opt.body);
            });

        return (
            <div
                key={q.id || displayNumber}
                className="exam-q-block"
                style={{
                    marginBottom: "14px",
                    paddingBottom: "10px",
                    borderBottom: "1px dashed #e2e8f0",
                    pageBreakInside: "avoid",
                    breakInside: "avoid",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "8px",
                        fontSize: "12.5px",
                        lineHeight: 1.55,
                        color: "#0f172a",
                    }}
                >
                    <span
                        style={{
                            fontWeight: 800,
                            minWidth: isPracticalTask ? "62px" : "24px",
                            color: primaryColor,
                            flexShrink: 0,
                        }}
                    >
                        {isPracticalTask ? `Task ${displayNumber}.` : `${displayNumber}.`}
                    </span>

                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                            style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}
                        >
                            <div
                                className="exam-rich-body"
                                style={{ flex: 1, minWidth: 0, wordBreak: "break-word" }}
                                dangerouslySetInnerHTML={{ __html: renderedBody }}
                            />
                            {showMarks && (
                                <span
                                    style={{
                                        fontSize: "10px",
                                        fontWeight: 700,
                                        color: "#475569",
                                        backgroundColor: "#f1f5f9",
                                        border: "1px solid #cbd5e1",
                                        borderRadius: "4px",
                                        padding: "1px 6px",
                                        whiteSpace: "nowrap",
                                        flexShrink: 0,
                                    }}
                                >
                                    {q.scoreValue ?? 1} mark{(q.scoreValue ?? 1) === 1 ? "" : "s"}
                                </span>
                            )}
                        </div>

                        {q.imageUrl && (
                            <div style={{ marginTop: "8px", marginBottom: "6px" }}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={q.imageUrl}
                                    alt={`Question ${displayNumber} figure`}
                                    style={{
                                        maxHeight: "180px",
                                        maxWidth: "100%",
                                        objectFit: "contain",
                                        border: "1px solid #cbd5e1",
                                        borderRadius: "6px",
                                        padding: "3px",
                                        backgroundColor: "#ffffff",
                                    }}
                                />
                            </div>
                        )}

                        {/* Practical Deliverable Prompt */}
                        {isPracticalTask && q.filePrompt && (
                            <div
                                style={{
                                    marginTop: "6px",
                                    padding: "6px 10px",
                                    backgroundColor: "#f8fafc",
                                    borderLeft: `3px solid ${primaryColor}`,
                                    borderTop: "1px solid #e2e8f0",
                                    borderRight: "1px solid #e2e8f0",
                                    borderBottom: "1px solid #e2e8f0",
                                    borderRadius: "4px",
                                    fontSize: "11px",
                                    color: "#334155",
                                }}
                            >
                                <strong style={{ color: primaryColor }}>Required Deliverable / File Submission: </strong>
                                {q.filePrompt}
                            </div>
                        )}

                        {/* Practical Lined Response Space for Printed Papers */}
                        {isPracticalTask && showAnswerLines && !includeAnswerKey && (
                            <div
                                style={{
                                    marginTop: "10px",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "6px",
                                    padding: "8px 10px",
                                    backgroundColor: "#ffffff",
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: "9.5px",
                                        fontWeight: 700,
                                        textTransform: "uppercase",
                                        letterSpacing: "0.06em",
                                        color: "#94a3b8",
                                        marginBottom: "6px",
                                    }}
                                >
                                    Candidate Response / Practical Notes Space
                                </div>
                                {[1, 2, 3, 4].map((lineIdx) => (
                                    <div
                                        key={lineIdx}
                                        style={{
                                            height: "18px",
                                            borderBottom: "1px dotted #cbd5e1",
                                            width: "100%",
                                        }}
                                    />
                                ))}
                            </div>
                        )}

                        {/* Objective Options A–D */}
                        {!isPracticalTask && options.length > 0 && (
                            <div
                                style={{
                                    marginTop: "7px",
                                    display: "grid",
                                    gridTemplateColumns: canUseTwoColumnOptions ? "1fr 1fr" : "1fr",
                                    gap: "5px 16px",
                                }}
                            >
                                {options.map((opt) => {
                                    const highlightCorrect = includeAnswerKey && opt.isCorrect;
                                    return (
                                        <div
                                            key={opt.id || opt.label}
                                            style={{
                                                display: "flex",
                                                alignItems: "flex-start",
                                                gap: "6px",
                                                fontSize: "12px",
                                                padding: highlightCorrect ? "3px 7px" : "2px 0",
                                                borderRadius: "4px",
                                                backgroundColor: highlightCorrect ? "#dcfce7" : "transparent",
                                                border: highlightCorrect ? "1px solid #86efac" : "none",
                                                color: highlightCorrect ? "#166534" : "#1e293b",
                                                fontWeight: highlightCorrect ? 700 : 400,
                                            }}
                                        >
                                            <span style={{ fontWeight: 700, flexShrink: 0 }}>
                                                ({opt.label})
                                            </span>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div
                                                    className="exam-rich-body"
                                                    dangerouslySetInnerHTML={{
                                                        __html: renderRichHtmlWithKatex(opt.body),
                                                    }}
                                                />
                                                {opt.imageUrl && (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={opt.imageUrl}
                                                        alt={`Option ${opt.label}`}
                                                        style={{
                                                            maxHeight: "90px",
                                                            marginTop: "4px",
                                                            border: "1px solid #cbd5e1",
                                                            borderRadius: "4px",
                                                        }}
                                                    />
                                                )}
                                            </div>
                                            {highlightCorrect && (
                                                <span
                                                    style={{
                                                        fontSize: "9.5px",
                                                        fontWeight: 800,
                                                        textTransform: "uppercase",
                                                        color: "#15803d",
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    ✓ Key
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const CategoryBadgeIcon = examCat === "CBP" ? FlaskConical : examCat === "CBE" ? Layers : Monitor;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-5xl w-[96vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-100 rounded-2xl border border-slate-200">
                {/* Modal Top Controls Bar */}
                <DialogHeader className="px-5 py-4 bg-white border-b border-slate-200 shrink-0">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2 flex-wrap">
                                <FileText className="h-4.5 w-4.5 text-primary shrink-0" />
                                <span className="truncate">Export Examination Paper (PDF)</span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    <CategoryBadgeIcon className="h-3 w-3" /> {examCat} Format
                                </span>
                            </DialogTitle>
                            <DialogDescription className="text-xs text-slate-500 mt-0.5">
                                Preview the formatted A4 question paper with school header, exam metadata, and structured sections before exporting.
                            </DialogDescription>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handlePrintPaper}
                                disabled={isExportingPdf || questions.length === 0}
                                className="h-9 px-3.5 rounded-xl text-xs font-bold border-slate-300 text-slate-700 hover:bg-slate-50"
                            >
                                <Printer className="h-3.5 w-3.5 mr-1.5" />
                                Print / Vector PDF
                            </Button>
                            <Button
                                type="button"
                                onClick={handleDownloadPdf}
                                disabled={isExportingPdf || questions.length === 0}
                                className="h-9 px-4 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white shadow-sm"
                            >
                                {isExportingPdf ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                        Generating PDF...
                                    </>
                                ) : (
                                    <>
                                        <Download className="h-3.5 w-3.5 mr-1.5" />
                                        Download PDF
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>

                    {/* Formatting Option Switches */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 mt-3 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                            <Switch
                                id="pdf-answer-key"
                                checked={includeAnswerKey}
                                onCheckedChange={setIncludeAnswerKey}
                            />
                            <Label htmlFor="pdf-answer-key" className="text-xs font-semibold text-slate-700 cursor-pointer flex items-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                Include Marking Scheme / Answer Key
                            </Label>
                        </div>

                        <div className="flex items-center gap-2">
                            <Switch
                                id="pdf-show-marks"
                                checked={showMarks}
                                onCheckedChange={setShowMarks}
                            />
                            <Label htmlFor="pdf-show-marks" className="text-xs font-semibold text-slate-700 cursor-pointer">
                                Show Question Marks
                            </Label>
                        </div>

                        <div className="flex items-center gap-2">
                            <Switch
                                id="pdf-candidate-strip"
                                checked={showCandidateBox}
                                onCheckedChange={setShowCandidateBox}
                            />
                            <Label htmlFor="pdf-candidate-strip" className="text-xs font-semibold text-slate-700 cursor-pointer">
                                Candidate Name / Adm. No Box
                            </Label>
                        </div>

                        {(examCat === "CBP" || examCat === "CBE") && (
                            <div className="flex items-center gap-2">
                                <Switch
                                    id="pdf-answer-lines"
                                    checked={showAnswerLines}
                                    onCheckedChange={setShowAnswerLines}
                                />
                                <Label htmlFor="pdf-answer-lines" className="text-xs font-semibold text-slate-700 cursor-pointer">
                                    Lined Answer Space (Practical)
                                </Label>
                            </div>
                        )}
                    </div>
                </DialogHeader>

                {/* Scrollable A4 Paper Preview Area */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center">
                    <div
                        className="bg-white shadow-lg border border-slate-200 w-full max-w-[210mm]"
                        style={{ minHeight: "297mm" }}
                    >
                        {/* Actual PDF / Print Root (Pure Hex/RGB Styles for html2canvas compatibility) */}
                        <div
                            ref={paperRef}
                            id="exam-paper-print-root"
                            style={{
                                backgroundColor: "#ffffff",
                                color: "#0f172a",
                                fontFamily: "Arial, Helvetica, sans-serif",
                                padding: "22px 26px",
                                lineHeight: 1.45,
                            }}
                        >
                            {/* Scoped resets for rendered Quill HTML */}
                            <style>{`
                                #exam-paper-print-root .exam-rich-body p { margin: 0 0 4px 0; }
                                #exam-paper-print-root .exam-rich-body p:last-child { margin-bottom: 0; }
                                #exam-paper-print-root .exam-rich-body table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 11px; }
                                #exam-paper-print-root .exam-rich-body td, #exam-paper-print-root .exam-rich-body th { border: 1px solid #94a3b8; padding: 4px 6px; text-align: left; }
                                #exam-paper-print-root .exam-rich-body th { background-color: #f1f5f9; font-weight: 700; }
                                #exam-paper-print-root .exam-rich-body ul { list-style-type: disc; padding-left: 18px; margin: 4px 0; }
                                #exam-paper-print-root .exam-rich-body ol { list-style-type: decimal; padding-left: 18px; margin: 4px 0; }
                                #exam-paper-print-root .katex { font-size: 1.02em; }
                            `}</style>

                            {/* ─── SCHOOL LETTERHEAD HEADER ───────────────────────── */}
                            <div
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "14px",
                                    paddingBottom: "12px",
                                    borderBottom: `3px solid ${primaryColor}`,
                                }}
                            >
                                {resolvedLogoUrl && (
                                    <div
                                        style={{
                                            width: "68px",
                                            height: "68px",
                                            flexShrink: 0,
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            border: "1px solid #e2e8f0",
                                            borderRadius: "8px",
                                            padding: "4px",
                                            backgroundColor: "#ffffff",
                                        }}
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={resolvedLogoUrl}
                                            alt={schoolName}
                                            style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }}
                                        />
                                    </div>
                                )}

                                <div style={{ flex: 1, textAlign: "center" }}>
                                    <h1
                                        style={{
                                            margin: 0,
                                            fontSize: "20px",
                                            fontWeight: 900,
                                            letterSpacing: "0.04em",
                                            textTransform: "uppercase",
                                            color: primaryColor,
                                        }}
                                    >
                                        {schoolName}
                                    </h1>
                                    {campusName && (
                                        <p
                                            style={{
                                                margin: "2px 0 0 0",
                                                fontSize: "11px",
                                                fontWeight: 700,
                                                textTransform: "uppercase",
                                                letterSpacing: "0.08em",
                                                color: "#334155",
                                            }}
                                        >
                                            {campusName}
                                        </p>
                                    )}
                                    {schoolSlogan && (
                                        <p
                                            style={{
                                                margin: "2px 0 0 0",
                                                fontSize: "11px",
                                                fontStyle: "italic",
                                                fontWeight: 600,
                                                color: "#475569",
                                            }}
                                        >
                                            &ldquo;{schoolSlogan}&rdquo;
                                        </p>
                                    )}
                                    {(schoolAddress || schoolTelephone || schoolEmail) && (
                                        <p
                                            style={{
                                                margin: "4px 0 0 0",
                                                fontSize: "10px",
                                                color: "#475569",
                                            }}
                                        >
                                            {[
                                                schoolAddress,
                                                schoolTelephone ? `Tel: ${schoolTelephone}` : null,
                                                schoolEmail ? `Email: ${schoolEmail}` : null,
                                            ]
                                                .filter(Boolean)
                                                .join("  •  ")}
                                        </p>
                                    )}
                                </div>

                                {resolvedLogoUrl && <div style={{ width: "68px", flexShrink: 0 }} />}
                            </div>

                            {/* Accent Divider Stripe */}
                            <div
                                style={{
                                    height: "3px",
                                    backgroundColor: secondaryColor,
                                    marginTop: "2px",
                                    marginBottom: "12px",
                                }}
                            />

                            {/* ─── EXAMINATION TITLE & TYPE BANNER ───────────────── */}
                            <div style={{ textAlign: "center", marginBottom: "12px" }}>
                                <div
                                    style={{
                                        display: "inline-block",
                                        fontSize: "9.5px",
                                        fontWeight: 800,
                                        letterSpacing: "0.1em",
                                        textTransform: "uppercase",
                                        color: "#ffffff",
                                        backgroundColor: primaryColor,
                                        padding: "3px 12px",
                                        borderRadius: "4px",
                                        marginBottom: "6px",
                                    }}
                                >
                                    {formatTypeLabel}
                                    {includeAnswerKey ? " • MARKING SCHEME" : ""}
                                </div>
                                <h2
                                    style={{
                                        margin: 0,
                                        fontSize: "15px",
                                        fontWeight: 900,
                                        textTransform: "uppercase",
                                        color: "#0f172a",
                                        letterSpacing: "0.02em",
                                    }}
                                >
                                    {exam.title}
                                </h2>
                            </div>

                            {/* ─── EXAM METADATA GRID ─────────────────────────────── */}
                            <table
                                style={{
                                    width: "100%",
                                    borderCollapse: "collapse",
                                    marginBottom: "12px",
                                    fontSize: "11px",
                                }}
                            >
                                <tbody>
                                    <tr>
                                        <td style={{ border: "1px solid #cbd5e1", padding: "6px 9px", width: "36%", backgroundColor: "#f8fafc" }}>
                                            <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", display: "block" }}>
                                                Subject
                                            </span>
                                            <strong style={{ color: "#0f172a", fontSize: "11.5px" }}>{subjectName}</strong>
                                        </td>
                                        <td style={{ border: "1px solid #cbd5e1", padding: "6px 9px", width: "34%", backgroundColor: "#f8fafc" }}>
                                            <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", display: "block" }}>
                                                Class / Target Arms
                                            </span>
                                            <strong style={{ color: "#0f172a", fontSize: "11.5px" }}>
                                                {className} ({armsLabel})
                                            </strong>
                                        </td>
                                        <td style={{ border: "1px solid #cbd5e1", padding: "6px 9px", width: "30%", backgroundColor: "#f8fafc" }}>
                                            <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", display: "block" }}>
                                                Time Allowed / Duration
                                            </span>
                                            <strong style={{ color: "#0f172a", fontSize: "11.5px" }}>
                                                {exam.duration} Minutes
                                            </strong>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style={{ border: "1px solid #cbd5e1", padding: "6px 9px" }}>
                                            <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", display: "block" }}>
                                                Total Obtainable Marks
                                            </span>
                                            <strong style={{ color: "#0f172a", fontSize: "11.5px" }}>
                                                {exam.totalScore} Marks
                                                {cbeScores
                                                    ? ` (Obj: ${cbeScores.cbtScore} | Prac: ${cbeScores.practicalScore})`
                                                    : ""}
                                            </strong>
                                        </td>
                                        <td style={{ border: "1px solid #cbd5e1", padding: "6px 9px" }}>
                                            <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", display: "block" }}>
                                                Number of Items
                                            </span>
                                            <strong style={{ color: "#0f172a", fontSize: "11.5px" }}>
                                                {examCat === "CBE"
                                                    ? `${mcqQuestions.length} Objective + ${practicalQuestions.length} Practical`
                                                    : examCat === "CBP"
                                                    ? `${questions.length} Practical Task${questions.length === 1 ? "" : "s"}`
                                                    : `${questions.length} Objective Question${questions.length === 1 ? "" : "s"}`}
                                            </strong>
                                        </td>
                                        <td style={{ border: "1px solid #cbd5e1", padding: "6px 9px" }}>
                                            <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", display: "block" }}>
                                                Scheduled Window / Pass Mark
                                            </span>
                                            <strong style={{ color: "#0f172a", fontSize: "11px" }}>
                                                {examDateLabel}
                                                {exam.passMark ? ` · Pass: ${exam.passMark}%` : ""}
                                            </strong>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>

                            {/* ─── CANDIDATE IDENTIFICATION STRIP ─────────────────── */}
                            {showCandidateBox && !includeAnswerKey && (
                                <div
                                    style={{
                                        border: "1px solid #94a3b8",
                                        borderRadius: "6px",
                                        padding: "8px 10px",
                                        marginBottom: "12px",
                                        fontSize: "11px",
                                        display: "grid",
                                        gridTemplateColumns: "2fr 1.1fr 0.9fr",
                                        gap: "10px",
                                        backgroundColor: "#ffffff",
                                    }}
                                >
                                    <div>
                                        <strong style={{ fontSize: "10px", textTransform: "uppercase", color: "#475569" }}>
                                            Candidate Name:{" "}
                                        </strong>
                                        <span style={{ display: "inline-block", borderBottom: "1px solid #64748b", width: "62%", height: "13px" }} />
                                    </div>
                                    <div>
                                        <strong style={{ fontSize: "10px", textTransform: "uppercase", color: "#475569" }}>
                                            Adm. No:{" "}
                                        </strong>
                                        <span style={{ display: "inline-block", borderBottom: "1px solid #64748b", width: "62%", height: "13px" }} />
                                    </div>
                                    <div>
                                        <strong style={{ fontSize: "10px", textTransform: "uppercase", color: "#475569" }}>
                                            Class Arm:{" "}
                                        </strong>
                                        <span style={{ display: "inline-block", borderBottom: "1px solid #64748b", width: "52%", height: "13px" }} />
                                    </div>
                                </div>
                            )}

                            {/* ─── GENERAL INSTRUCTIONS ───────────────────────────── */}
                            <div
                                style={{
                                    backgroundColor: "#f8fafc",
                                    border: "1px solid #cbd5e1",
                                    borderLeft: `4px solid ${primaryColor}`,
                                    borderRadius: "5px",
                                    padding: "8px 12px",
                                    marginBottom: "16px",
                                    fontSize: "11.5px",
                                    color: "#1e293b",
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: "10px",
                                        fontWeight: 800,
                                        textTransform: "uppercase",
                                        letterSpacing: "0.06em",
                                        color: primaryColor,
                                        marginBottom: "3px",
                                    }}
                                >
                                    Instructions to Candidates
                                </div>
                                {cleanInstructions ? (
                                    <div style={{ whiteSpace: "pre-wrap" }}>{cleanInstructions}</div>
                                ) : (
                                    <div>
                                        {examCat === "CBT" &&
                                            "Answer ALL questions. For each question, choose the most correct option from (A) to (D)."}
                                        {examCat === "CBP" &&
                                            "Attempt all practical tasks carefully. Follow all formatting or file submission specifications indicated in each task."}
                                        {examCat === "CBE" &&
                                            "This examination consists of two sections: Section A (Objective Multiple Choice) and Section B (Practical / Theory Tasks). Attempt questions in both sections as instructed."}
                                    </div>
                                )}
                            </div>

                            {/* ─── QUESTIONS CONTENT BY EXAM TYPE ─────────────────── */}
                            {questions.length === 0 ? (
                                <div
                                    style={{
                                        padding: "30px",
                                        textAlign: "center",
                                        border: "1px dashed #cbd5e1",
                                        borderRadius: "8px",
                                        color: "#64748b",
                                        fontSize: "12px",
                                    }}
                                >
                                    No questions have been added to this examination yet.
                                </div>
                            ) : examCat === "CBE" ? (
                                <>
                                    {/* SECTION A: OBJECTIVE (MCQ) */}
                                    {mcqQuestions.length > 0 && (
                                        <div style={{ marginBottom: "18px" }}>
                                            <div
                                                style={{
                                                    backgroundColor: "#f1f5f9",
                                                    borderTop: `2px solid ${primaryColor}`,
                                                    borderBottom: "1px solid #cbd5e1",
                                                    padding: "6px 10px",
                                                    marginBottom: "12px",
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                }}
                                            >
                                                <span
                                                    style={{
                                                        fontSize: "12px",
                                                        fontWeight: 900,
                                                        textTransform: "uppercase",
                                                        letterSpacing: "0.05em",
                                                        color: primaryColor,
                                                    }}
                                                >
                                                    Section A: Objective Questions (Multiple Choice)
                                                </span>
                                                <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#475569" }}>
                                                    {mcqQuestions.length} Question{mcqQuestions.length === 1 ? "" : "s"}
                                                    {cbeScores ? ` • ${cbeScores.cbtScore} Marks` : ""}
                                                </span>
                                            </div>
                                            {mcqQuestions.map((q, idx) => renderQuestionBlock(q, idx + 1, false))}
                                        </div>
                                    )}

                                    {/* SECTION B: PRACTICAL TASKS */}
                                    {practicalQuestions.length > 0 && (
                                        <div style={{ marginTop: "14px" }}>
                                            <div
                                                style={{
                                                    backgroundColor: "#f1f5f9",
                                                    borderTop: `2px solid ${primaryColor}`,
                                                    borderBottom: "1px solid #cbd5e1",
                                                    padding: "6px 10px",
                                                    marginBottom: "12px",
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                }}
                                            >
                                                <span
                                                    style={{
                                                        fontSize: "12px",
                                                        fontWeight: 900,
                                                        textTransform: "uppercase",
                                                        letterSpacing: "0.05em",
                                                        color: primaryColor,
                                                    }}
                                                >
                                                    Section B: Practical / Theory Tasks
                                                </span>
                                                <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#475569" }}>
                                                    {practicalQuestions.length} Task{practicalQuestions.length === 1 ? "" : "s"}
                                                    {cbeScores ? ` • ${cbeScores.practicalScore} Marks` : ""}
                                                </span>
                                            </div>
                                            {practicalQuestions.map((q, idx) => renderQuestionBlock(q, idx + 1, true))}
                                        </div>
                                    )}
                                </>
                            ) : examCat === "CBP" ? (
                                <div>
                                    <div
                                        style={{
                                            backgroundColor: "#f1f5f9",
                                            borderTop: `2px solid ${primaryColor}`,
                                            borderBottom: "1px solid #cbd5e1",
                                            padding: "6px 10px",
                                            marginBottom: "12px",
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                        }}
                                    >
                                        <span
                                            style={{
                                                fontSize: "12px",
                                                fontWeight: 900,
                                                textTransform: "uppercase",
                                                letterSpacing: "0.05em",
                                                color: primaryColor,
                                            }}
                                        >
                                            Practical Examination Tasks
                                        </span>
                                        <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#475569" }}>
                                            {questions.length} Task{questions.length === 1 ? "" : "s"} • {exam.totalScore} Marks
                                        </span>
                                    </div>
                                    {questions.map((q, idx) => renderQuestionBlock(q, idx + 1, true))}
                                </div>
                            ) : (
                                <div>
                                    <div
                                        style={{
                                            backgroundColor: "#f1f5f9",
                                            borderTop: `2px solid ${primaryColor}`,
                                            borderBottom: "1px solid #cbd5e1",
                                            padding: "6px 10px",
                                            marginBottom: "12px",
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                        }}
                                    >
                                        <span
                                            style={{
                                                fontSize: "12px",
                                                fontWeight: 900,
                                                textTransform: "uppercase",
                                                letterSpacing: "0.05em",
                                                color: primaryColor,
                                            }}
                                        >
                                            Multiple Choice Questions
                                        </span>
                                        <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#475569" }}>
                                            {questions.length} Question{questions.length === 1 ? "" : "s"} • {exam.totalScore} Marks
                                        </span>
                                    </div>
                                    {questions.map((q, idx) => renderQuestionBlock(q, idx + 1, false))}
                                </div>
                            )}

                            {/* ─── QUICK ANSWER KEY SUMMARY TABLE (WHEN ENABLED) ── */}
                            {includeAnswerKey && mcqQuestions.length > 0 && (
                                <div
                                    className="exam-q-block"
                                    style={{
                                        marginTop: "20px",
                                        padding: "12px",
                                        border: `1px solid ${primaryColor}`,
                                        borderRadius: "6px",
                                        backgroundColor: "#f8fafc",
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: "11px",
                                            fontWeight: 900,
                                            textTransform: "uppercase",
                                            letterSpacing: "0.08em",
                                            color: primaryColor,
                                            marginBottom: "8px",
                                        }}
                                    >
                                        Objective Marking Scheme — Quick Answer Key
                                    </div>
                                    <div
                                        style={{
                                            display: "grid",
                                            gridTemplateColumns: "repeat(5, 1fr)",
                                            gap: "6px",
                                            fontSize: "10.5px",
                                        }}
                                    >
                                        {mcqQuestions.map((q, idx) => {
                                            const correctOpt = (q.options || []).find((o) => o.isCorrect);
                                            return (
                                                <div
                                                    key={q.id || idx}
                                                    style={{
                                                        backgroundColor: "#ffffff",
                                                        border: "1px solid #cbd5e1",
                                                        borderRadius: "4px",
                                                        padding: "3px 6px",
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        fontWeight: 700,
                                                    }}
                                                >
                                                    <span style={{ color: "#475569" }}>Q{idx + 1}:</span>
                                                    <span style={{ color: "#15803d" }}>{correctOpt?.label || "—"}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* ─── PAPER FOOTER ───────────────────────────────────── */}
                            <div
                                style={{
                                    marginTop: "22px",
                                    paddingTop: "10px",
                                    borderTop: "1px solid #cbd5e1",
                                    textAlign: "center",
                                    fontSize: "10px",
                                    color: "#64748b",
                                }}
                            >
                                <div style={{ fontWeight: 800, letterSpacing: "0.14em", color: "#334155", marginBottom: "3px" }}>
                                    *** END OF EXAMINATION PAPER ***
                                </div>
                                <div>
                                    {schoolName} • {exam.title} ({subjectName} — {className}) • Exported{" "}
                                    {new Date().toLocaleDateString("en-GB", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

