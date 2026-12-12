import { useCallback, useState, type ChangeEvent } from "react";
import {
    AlertTriangle,
    ArrowLeft,
    BarChart3,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Download,
    Edit3,
    FileText,
    FileUp,
    FlaskConical,
    Loader2,
    Pencil,
    PlusCircle,
    Settings,
    Trash2,
    Upload,
} from "lucide-react";
import {
    buildSampleTxtContent,
    extractCbeScores,
    getAssessmentStatusBadge,
    getOptionIssue,
    isAssignmentType,
    parseCombinedTxtContent,
    parseDocxQuestionsBuffer,
    parsePracticalTxtContent,
    parseTxtContent,
    resolveAssessmentCategory,
    stripCbeConfig,
    type ParsedQuestion,
} from "../../../lib/cbtUtils";
import type { PortalSessionState } from "../../../lib/auth";
import { portalFetch, portalFetchBlob } from "../../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../../InAppDocumentViewer";
import { RichContent } from "../../RichContent";
import { armNextPreviewAutoSave } from "../../RichFilePreviewCanvas";
import { AdminConfirmRemoveModal } from "../../admin/personnel/AdminTeacherBulkModal";
import {
    AssessmentFormModal,
    BulkEditQuestionsModal,
    ExportExamPaperModal,
    QuestionEditorModal,
} from "./AssessmentModals";

export function ExamBuilderDetailView({
    session,
    campusId,
    exam,
    questions,
    classes,
    submissionsCount,
    postCbtAction,
    onReloadExam,
    onBack,
    onOpenResults,
    onOpenDocument,
    onToast,
}: {
    session: PortalSessionState;
    campusId?: string;
    exam: any;
    questions: any[];
    classes: any[];
    submissionsCount: number;
    postCbtAction: (payload: Record<string, any>) => Promise<any>;
    onReloadExam: () => void;
    onBack: () => void;
    onOpenResults: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}) {
    const examCat = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions,
    });
    const isAssignment = isAssignmentType(exam.assessmentType);
    const cbeScores = examCat === "CBE" ? extractCbeScores(exam) : null;
    const mcqCount = questions.filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL").length;
    const practicalCount = questions.filter((q) => (q.questionType || "").toUpperCase() === "PRACTICAL").length;
    const cleanInstructions = stripCbeConfig(exam.instructions);
    const badge = getAssessmentStatusBadge(exam);
    const isPublished = exam.status === "PUBLISHED" || exam.status === "ACTIVE";
    const isDraft = exam.status === "DRAFT";

    const activeArmNames =
        Array.isArray(exam.targetArmIds) && exam.targetArmIds.length > 0
            ? (exam.class?.arms || [])
                  .filter((a: any) => exam.targetArmIds.includes(a.id))
                  .map((a: any) => a.name)
                  .join(", ") || "Selected Arms"
            : exam.classArm?.name || "All Arms";

    // Modals & action states
    const [statusBusy, setStatusBusy] = useState(false);
    const [editExamOpen, setEditExamOpen] = useState(false);
    const [questionModal, setQuestionModal] = useState<
        null | { mode: "add" | "edit" | "preview"; question?: any; previewIndex?: number }
    >(null);
    const [bulkEditOpen, setBulkEditOpen] = useState(false);
    const [deleteExamOpen, setDeleteExamOpen] = useState(false);
    const [deleteQuestionTarget, setDeleteQuestionTarget] = useState<any | null>(null);
    const [deleteBusy, setDeleteBusy] = useState(false);

    // Paper PDF export
    const [paperLoading, setPaperLoading] = useState(false);
    const [paperData, setPaperData] = useState<any | null>(null);

    // Inline practical file prompt editing
    const [promptDrafts, setPromptDrafts] = useState<Record<string, string>>({});
    const [promptBusyId, setPromptBusyId] = useState<string | null>(null);

    // Bulk upload (.txt / .docx)
    const [showFormatGuide, setShowFormatGuide] = useState(false);
    const [uploadingFile, setUploadingFile] = useState(false);
    const [uploadPreview, setUploadPreview] = useState<ParsedQuestion[] | null>(null);
    const [uploadErrors, setUploadErrors] = useState<{ line: number; message: string }[]>([]);
    const [importConfirm, setImportConfirm] = useState<"replace" | "append" | null>(null);
    const [importing, setImporting] = useState(false);

    const handleTogglePublish = async () => {
        if (!isPublished && questions.length === 0) {
            onToast?.("Add at least one question or practical task before publishing.");
            return;
        }
        const nextStatus = isPublished ? "DRAFT" : "PUBLISHED";
        setStatusBusy(true);
        try {
            await postCbtAction({
                action: "TOGGLE_EXAM_STATUS",
                examId: exam.id,
                status: nextStatus,
            });
            onToast?.(
                nextStatus === "PUBLISHED"
                    ? "Assessment published! Students can now access it."
                    : "Assessment returned to Draft for editing."
            );
            onReloadExam();
        } catch (err: any) {
            onToast?.(err?.message || "Failed to update assessment status.");
        } finally {
            setStatusBusy(false);
        }
    };

    const handleOpenPaperPdf = async () => {
        setPaperLoading(true);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.CBT_PAPER(exam.id, campusId), {
                token: session.token,
                campusId,
            });
            setPaperData(res?.exam || { ...exam, questions });
        } catch {
            setPaperData({ ...exam, questions });
        } finally {
            setPaperLoading(false);
        }
    };

    const handleDownloadSample = (
        format: "txt" | "docx",
        sampleType?: "cbt" | "cbp" | "cbe"
    ) => {
        const t: "cbt" | "cbp" | "cbe" =
            sampleType || (examCat === "CBP" ? "cbp" : examCat === "CBE" ? "cbe" : "cbt");
        const filename =
            t === "cbp"
                ? `sample_practical_tasks.${format}`
                : t === "cbe"
                  ? `sample_combined_cbe_questions.${format}`
                  : `sample_mcq_questions.${format}`;
        const mimeType =
            format === "docx"
                ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                : "text/plain";

        armNextPreviewAutoSave();
        onOpenDocument({ title: `CBT Sample (${t.toUpperCase()})`, filename, mimeType }, async () => {
            try {
                return await portalFetchBlob(PORTAL_ENDPOINTS.CBT_SAMPLE_DOWNLOAD(format, t), {
                    token: session.token,
                });
            } catch (err) {
                if (format === "txt") {
                    return new Blob([buildSampleTxtContent(t)], { type: "text/plain;charset=utf-8" });
                }
                throw err;
            }
        });
    };

    const handleUploadFileChange = useCallback(
        async (e: ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const ext = file.name.split(".").pop()?.toLowerCase();
            if (ext !== "txt" && ext !== "docx") {
                onToast?.("Only .txt and .docx question files are supported.");
                return;
            }
            setUploadingFile(true);
            setUploadPreview(null);
            setUploadErrors([]);
            try {
                let parsed;
                if (ext === "txt") {
                    const text = await file.text();
                    if (examCat === "CBP") parsed = parsePracticalTxtContent(text);
                    else if (examCat === "CBE") parsed = parseCombinedTxtContent(text);
                    else parsed = parseTxtContent(text);
                } else {
                    const buf = await file.arrayBuffer();
                    parsed = await parseDocxQuestionsBuffer(buf, exam.assessmentType || examCat);
                }
                setUploadPreview(parsed.questions);
                setUploadErrors(parsed.errors);
                if (parsed.questions.length > 0) {
                    onToast?.(
                        `${parsed.questions.length} item(s) parsed from ${file.name}. Review below before importing.`
                    );
                } else {
                    onToast?.("No valid questions found in file.");
                }
            } catch {
                onToast?.("Failed to read uploaded file.");
            } finally {
                setUploadingFile(false);
                e.target.value = "";
            }
        },
        [exam.assessmentType, examCat, onToast]
    );

    const handleConfirmBulkImport = async () => {
        if (!importConfirm || !uploadPreview?.length) return;
        setImporting(true);
        try {
            const res = await postCbtAction({
                action: "BULK_IMPORT_QUESTIONS",
                examId: exam.id,
                mode: importConfirm,
                items: uploadPreview,
            });
            setUploadPreview(null);
            setUploadErrors([]);
            setImportConfirm(null);
            onToast?.(`Saved ${res?.importedCount || uploadPreview.length} questions.`);
            onReloadExam();
        } catch (err: any) {
            onToast?.(err?.message || "Bulk import failed.");
        } finally {
            setImporting(false);
        }
    };

    const handleToggleQuestionFilePrompt = async (q: any, enabled: boolean) => {
        if (!isDraft) {
            onToast?.("Return assessment to Draft before changing question requirements.");
            return;
        }
        const nextPrompt = enabled
            ? q.filePrompt || "Upload your completed practical file (.xlsx, .docx, .py, .zip, max 10MB)"
            : null;
        setPromptBusyId(q.id);
        try {
            await postCbtAction({
                action: "UPDATE_QUESTION",
                questionId: q.id,
                questionType: "PRACTICAL",
                filePrompt: nextPrompt,
            });
            onToast?.(enabled ? "File submission enabled." : "File submission disabled.");
            onReloadExam();
        } catch (err: any) {
            onToast?.(err?.message || "Failed to update file requirement.");
        } finally {
            setPromptBusyId(null);
        }
    };

    return (
        <div className="space-y-5 text-xs">
            <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline"
            >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to{" "}
                {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
            </button>

            {/* Assessment Overview Header */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 uppercase">
                                {exam.title}
                            </h3>
                            <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                    badge.tone === "live"
                                        ? "bg-emerald-100 text-emerald-700"
                                        : badge.tone === "published"
                                          ? "bg-blue-100 text-blue-700"
                                          : badge.tone === "closed"
                                            ? "bg-rose-100 text-rose-700"
                                            : "bg-slate-100 text-slate-600"
                                }`}
                            >
                                {badge.label}
                            </span>
                        </div>
                        <p className="text-[11px] font-bold text-slate-500">
                            {exam.subject?.name} · {exam.class?.name} ({activeArmNames}) ·{" "}
                            {exam.duration} mins ·{" "}
                            {cbeScores ? (
                                <span className="text-indigo-600 font-black">
                                    {exam.totalScore} pts (MCQ {cbeScores.cbtScore} + Practical{" "}
                                    {cbeScores.practicalScore})
                                </span>
                            ) : (
                                `${exam.totalScore} pts`
                            )}
                            {exam.passMark ? ` · Pass ${exam.passMark}%` : ""}
                        </p>
                        <p className="text-[11px] text-slate-400">
                            {examCat === "CBE" && cbeScores ? (
                                <>
                                    {mcqCount} MCQ ({cbeScores.cbtScore} pts) · {practicalCount} Practical ({cbeScores.practicalScore} pts)
                                </>
                            ) : (
                                <>
                                    {questions.length}{" "}
                                    {examCat === "CBP" ? "task" : "question"}
                                    {questions.length === 1 ? "" : "s"} configured
                                    {questions.length > 0
                                        ? ` · ${(Number(exam.totalScore || 0) / questions.length).toFixed(1)} pts each`
                                        : ""}
                                </>
                            )}
                            {submissionsCount > 0 ? ` · ${submissionsCount} student submission(s)` : ""}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={statusBusy}
                            onClick={() => void handleTogglePublish()}
                            className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 ${
                                isPublished
                                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                    : "bg-slate-900 dark:bg-primary text-white"
                            }`}
                        >
                            {statusBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            {isPublished ? "Published (Click to Unpublish)" : "Publish Assessment"}
                        </button>
                        <button
                            type="button"
                            onClick={onOpenResults}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            <BarChart3 className="w-3.5 h-3.5" /> Results ({submissionsCount})
                        </button>
                        <button
                            type="button"
                            disabled={paperLoading || questions.length === 0}
                            onClick={() => void handleOpenPaperPdf()}
                            className="px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 text-indigo-700 font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                            {paperLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <FileText className="w-3.5 h-3.5" />
                            )}
                            Export PDF
                        </button>
                        <button
                            type="button"
                            onClick={() => setEditExamOpen(true)}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5"
                        >
                            <Settings className="w-3.5 h-3.5" /> Edit Settings
                        </button>
                        {submissionsCount === 0 && isDraft && (
                            <button
                                type="button"
                                onClick={() => setDeleteExamOpen(true)}
                                className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 font-bold inline-flex items-center gap-1"
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                        )}
                    </div>
                </div>

                {cleanInstructions && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
                        <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">
                            Instructions
                        </span>
                        <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                            {cleanInstructions}
                        </p>
                    </div>
                )}
            </div>

            {/* Bulk File Upload Panel (.txt & .docx) */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                {examCat === "CBP"
                                    ? "Bulk Upload Practical Tasks (.txt / .docx)"
                                    : examCat === "CBE"
                                      ? "Bulk Upload Combined Questions — MCQ & Practical"
                                      : "Bulk Upload Questions (.txt / .docx)"}
                            </h4>
                            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold">
                                {examCat} Mode
                            </span>
                        </div>
                        <p className="text-slate-500">
                            Upload formatted text or Word (.docx) files, download official sample templates, and inspect/edit every extracted item before saving.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {examCat === "CBE" ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => handleDownloadSample("txt", "cbt")}
                                    className="px-2.5 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 text-blue-700 font-bold inline-flex items-center gap-1"
                                >
                                    <Download className="w-3 h-3" /> MCQ .txt
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDownloadSample("txt", "cbe")}
                                    className="px-2.5 py-1.5 rounded-xl border border-purple-200 bg-purple-50/70 text-purple-700 font-bold inline-flex items-center gap-1"
                                >
                                    <Download className="w-3 h-3" /> Combined .txt
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDownloadSample("docx", "cbe")}
                                    className="px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 text-indigo-700 font-bold inline-flex items-center gap-1"
                                >
                                    <Download className="w-3 h-3" /> Combined .docx
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={() => handleDownloadSample("txt")}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                >
                                    <Download className="w-3.5 h-3.5" /> Sample .txt
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDownloadSample("docx")}
                                    className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/60 text-blue-700 font-bold inline-flex items-center gap-1"
                                >
                                    <Download className="w-3.5 h-3.5" /> Sample .docx
                                </button>
                            </>
                        )}

                        <label className="px-3.5 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                            {uploadingFile ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Upload className="w-3.5 h-3.5" />
                            )}
                            Choose .txt / .docx
                            <input
                                type="file"
                                accept=".txt,.docx"
                                disabled={uploadingFile}
                                onChange={(e) => void handleUploadFileChange(e)}
                                className="hidden"
                            />
                        </label>
                    </div>
                </div>

                {/* Collapsible Format Guide */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <button
                        type="button"
                        onClick={() => setShowFormatGuide((v) => !v)}
                        className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-900 flex items-center justify-between font-bold text-slate-600 dark:text-slate-300"
                    >
                        <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> File Format Rules
                        </span>
                        {showFormatGuide ? (
                            <ChevronUp className="w-4 h-4" />
                        ) : (
                            <ChevronDown className="w-4 h-4" />
                        )}
                    </button>
                    {showFormatGuide && (
                        <div className="p-3.5 grid md:grid-cols-2 gap-3 bg-white dark:bg-[#090f24]">
                            <div>
                                <p className="font-black text-[10px] uppercase text-blue-700 mb-1">
                                    Multiple Choice Format (CBT / CBE Section A)
                                </p>
                                <pre className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] overflow-x-auto">{`1. What is the capital of Nigeria?
A. Lagos
B. Abuja
C. Ibadan
D. Kano
Answer: B`}</pre>
                            </div>
                            <div>
                                <p className="font-black text-[10px] uppercase text-purple-700 mb-1">
                                    Practical Format (CBP / CBE Section B)
                                </p>
                                <pre className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] overflow-x-auto">{`SECTION B: PRACTICAL
2. Create an Excel payroll worksheet.
File: Upload workbook as .xlsx`}</pre>
                            </div>
                        </div>
                    )}
                </div>

                {uploadErrors.length > 0 && (
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 space-y-1">
                        <p className="font-black text-amber-700 text-[10px] uppercase">
                            {uploadErrors.length} Parse Warning(s)
                        </p>
                        {uploadErrors.map((er, idx) => (
                            <p key={idx} className="text-[11px] text-amber-800 dark:text-amber-300">
                                {er.line > 0 ? `Line ${er.line}: ` : ""}
                                {er.message}
                            </p>
                        ))}
                    </div>
                )}

                {uploadPreview && uploadPreview.length > 0 && (
                    <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-black text-primary">
                                Extracted Preview — {uploadPreview.length} item(s) ready
                            </span>
                            <button
                                type="button"
                                onClick={() => setUploadPreview(null)}
                                className="text-slate-500 font-bold"
                            >
                                Discard Preview
                            </button>
                        </div>

                        <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                            {uploadPreview.map((q, idx) => (
                                <div
                                    key={idx}
                                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-3 flex items-start justify-between gap-3"
                                >
                                    <div className="space-y-1.5 flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                    q.questionType === "PRACTICAL"
                                                        ? "bg-purple-100 text-purple-700"
                                                        : "bg-blue-100 text-blue-700"
                                                }`}
                                            >
                                                {q.questionType === "PRACTICAL"
                                                    ? `Task #${idx + 1}`
                                                    : `Q${idx + 1} MCQ`}
                                            </span>
                                            {q.filePrompt && (
                                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold">
                                                    File: {q.filePrompt}
                                                </span>
                                            )}
                                        </div>
                                        <RichContent html={q.body} className="font-bold text-slate-900 dark:text-slate-100" />
                                        {q.options?.length > 0 && (
                                            <div className="grid sm:grid-cols-2 gap-1.5 pt-1">
                                                {q.options.map((opt) => (
                                                    <div
                                                        key={opt.label}
                                                        className={`px-2 py-1 rounded border text-[11px] flex gap-1 ${
                                                            opt.isCorrect
                                                                ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold"
                                                                : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                                                        }`}
                                                    >
                                                        <span>{opt.label}.</span>
                                                        <RichContent html={opt.body} />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-col gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setQuestionModal({
                                                    mode: "preview",
                                                    question: q,
                                                    previewIndex: idx,
                                                })
                                            }
                                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setUploadPreview((prev) =>
                                                    prev ? prev.filter((_, j) => j !== idx) : prev
                                                )
                                            }
                                            className="px-2.5 py-1 rounded-lg text-rose-600 font-bold"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {questions.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setImportConfirm("append")}
                                    className="flex-1 min-w-[180px] py-2.5 rounded-xl border border-primary text-primary font-bold"
                                >
                                    + Append {uploadPreview.length} to Existing ({questions.length})
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setImportConfirm("replace")}
                                className="flex-1 min-w-[180px] py-2.5 rounded-xl bg-primary text-white font-bold"
                            >
                                {questions.length > 0
                                    ? `Replace All with ${uploadPreview.length} Items`
                                    : `Import ${uploadPreview.length} Items`}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Configured Questions Section */}
            <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                        Questions &amp; Tasks ({questions.length})
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                        {questions.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setBulkEditOpen(true)}
                                className="px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/70 text-blue-700 font-bold inline-flex items-center gap-1.5"
                            >
                                <Edit3 className="w-3.5 h-3.5" /> Edit All Questions
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setQuestionModal({ mode: "add" })}
                            className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                        >
                            <PlusCircle className="w-3.5 h-3.5" />{" "}
                            {examCat === "CBP" ? "Add Practical Task" : "Add Question"}
                        </button>
                    </div>
                </div>

                {questions.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-10 text-center space-y-1.5 text-slate-500">
                        <BookOpen className="w-8 h-8 mx-auto text-slate-300" />
                        <p className="font-bold text-slate-700 dark:text-slate-200">
                            No questions or tasks added yet.
                        </p>
                        <p>Upload a .txt / .docx paper above or click &ldquo;Add Question&rdquo; to compose with images &amp; equations.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {questions.map((q, idx) => {
                            const isPrac = q.questionType === "PRACTICAL" || examCat === "CBP";
                            const optIssue = !isPrac ? getOptionIssue(q.options || []) : null;
                            const currentPrompt =
                                promptDrafts[q.id] !== undefined ? promptDrafts[q.id]! : q.filePrompt || "";

                            return (
                                <div
                                    key={q.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2.5"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-2.5 flex-1 min-w-0">
                                            <span
                                                className={`px-2.5 py-1 rounded-lg font-black text-[11px] shrink-0 ${
                                                    isPrac
                                                        ? "bg-purple-100 text-purple-700"
                                                        : "bg-primary/10 text-primary"
                                                }`}
                                            >
                                                {isPrac ? `Task ${idx + 1}` : `Q${idx + 1}`}
                                            </span>
                                            <div className="flex-1 min-w-0 space-y-2">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                            isPrac
                                                                ? "bg-purple-50 text-purple-700 border border-purple-200"
                                                                : "bg-blue-50 text-blue-700 border border-blue-200"
                                                        }`}
                                                    >
                                                        {isPrac ? (
                                                            <span className="inline-flex items-center gap-1">
                                                                <FlaskConical className="w-2.5 h-2.5" /> Practical Task
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1">
                                                                <CheckCircle2 className="w-2.5 h-2.5" /> Multiple Choice
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="text-[11px] font-bold text-slate-400">
                                                        {Number(q.scoreValue || 0).toFixed(2)} pts ·{" "}
                                                        {isPrac ? "Manual Grading" : "Auto-Graded"}
                                                    </span>
                                                    {optIssue && (
                                                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                                            ⚠ {optIssue.text}
                                                        </span>
                                                    )}
                                                </div>

                                                <RichContent
                                                    html={q.body || ""}
                                                    className="font-semibold text-slate-900 dark:text-slate-100"
                                                />

                                                {!isPrac && (q.options || []).length > 0 && (
                                                    <div className="grid sm:grid-cols-2 gap-1.5 pt-1">
                                                        {q.options.map((opt: any) => (
                                                            <div
                                                                key={opt.id || opt.label}
                                                                className={`px-2.5 py-1.5 rounded-xl border flex items-start gap-1.5 ${
                                                                    opt.isCorrect
                                                                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-800 dark:text-emerald-200 font-bold"
                                                                        : "border-slate-200 dark:border-slate-800"
                                                                }`}
                                                            >
                                                                <span className="font-black">{opt.label}.</span>
                                                                <RichContent html={opt.body || ""} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                {isPrac && (
                                                    <div className="rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900 p-2.5 space-y-2">
                                                        <label className="flex items-center gap-2 font-bold text-purple-800 dark:text-purple-200 cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                disabled={promptBusyId === q.id}
                                                                checked={Boolean(q.filePrompt)}
                                                                onChange={(e) =>
                                                                    void handleToggleQuestionFilePrompt(
                                                                        q,
                                                                        e.target.checked
                                                                    )
                                                                }
                                                            />
                                                            <FileUp className="w-3.5 h-3.5" /> Require student file upload
                                                        </label>
                                                        {q.filePrompt && (
                                                            <div className="flex gap-2">
                                                                <input
                                                                    value={currentPrompt}
                                                                    onChange={(e) =>
                                                                        setPromptDrafts((p) => ({
                                                                            ...p,
                                                                            [q.id]: e.target.value,
                                                                        }))
                                                                    }
                                                                    className="flex-1 px-2.5 py-1 rounded-lg border border-purple-200 bg-white dark:bg-slate-950"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    disabled={promptBusyId === q.id}
                                                                    onClick={async () => {
                                                                        setPromptBusyId(q.id);
                                                                        try {
                                                                            await postCbtAction({
                                                                                action: "UPDATE_QUESTION",
                                                                                questionId: q.id,
                                                                                questionType: "PRACTICAL",
                                                                                filePrompt: currentPrompt.trim(),
                                                                            });
                                                                            onToast?.("File prompt updated.");
                                                                            onReloadExam();
                                                                        } catch (err: any) {
                                                                            onToast?.(
                                                                                err?.message ||
                                                                                    "Failed to update file prompt."
                                                                            );
                                                                        } finally {
                                                                            setPromptBusyId(null);
                                                                        }
                                                                    }}
                                                                    className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-bold"
                                                                >
                                                                    Save
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setQuestionModal({ mode: "edit", question: q })
                                                }
                                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                                                title="Edit Question"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeleteQuestionTarget(q)}
                                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                                title="Remove Question"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modals */}
            <AssessmentFormModal
                open={editExamOpen}
                mode="edit"
                hubMode={isAssignment ? "ASSIGNMENT" : "TEST_EXAM"}
                classes={classes}
                exam={exam}
                onClose={() => setEditExamOpen(false)}
                onToast={onToast}
                onSave={async (payload) => {
                    await postCbtAction({ action: "UPDATE_EXAM", ...payload });
                    onToast?.("Assessment settings updated.");
                    onReloadExam();
                }}
            />

            <QuestionEditorModal
                open={Boolean(questionModal)}
                assessmentType={exam.assessmentType || "CBT"}
                allowFileUpload={Boolean(exam.allowFileUpload)}
                existingQuestion={questionModal?.question || null}
                isPreview={questionModal?.mode === "preview"}
                onClose={() => setQuestionModal(null)}
                onToast={onToast}
                onSave={async (saved) => {
                    if (
                        questionModal?.mode === "preview" &&
                        questionModal.previewIndex !== undefined &&
                        uploadPreview
                    ) {
                        const next = [...uploadPreview];
                        next[questionModal.previewIndex] = {
                            body: saved.body,
                            questionType: saved.questionType,
                            filePrompt: saved.filePrompt,
                            options: saved.options,
                        };
                        setUploadPreview(next);
                        onToast?.("Updated item in import preview.");
                        return;
                    }
                    if (questionModal?.mode === "edit" && saved.questionId) {
                        await postCbtAction({
                            action: "UPDATE_QUESTION",
                            questionId: saved.questionId,
                            questionType: saved.questionType,
                            questionBody: saved.body,
                            filePrompt: saved.filePrompt,
                            options: saved.options,
                        });
                        onToast?.("Question updated.");
                    } else {
                        await postCbtAction({
                            action: "SAVE_QUESTION",
                            examId: exam.id,
                            questionType: saved.questionType,
                            questionBody: saved.body,
                            filePrompt: saved.filePrompt,
                            options: saved.options,
                        });
                        onToast?.("Question added.");
                    }
                    onReloadExam();
                }}
            />

            <BulkEditQuestionsModal
                open={bulkEditOpen}
                initialQuestions={questions}
                onClose={() => setBulkEditOpen(false)}
                onToast={onToast}
                onSaveAll={async (updatedQuestions) => {
                    await postCbtAction({
                        action: "BULK_IMPORT_QUESTIONS",
                        examId: exam.id,
                        mode: "replace",
                        items: updatedQuestions,
                    });
                    onToast?.("All questions updated.");
                    onReloadExam();
                }}
            />

            <ExportExamPaperModal
                open={Boolean(paperData)}
                exam={paperData}
                onClose={() => setPaperData(null)}
                onToast={onToast}
            />

            <AdminConfirmRemoveModal
                open={Boolean(importConfirm)}
                title={
                    importConfirm === "replace"
                        ? "Replace All Questions"
                        : "Append Extracted Questions"
                }
                description={
                    importConfirm === "replace"
                        ? `Replace existing questions (${questions.length}) with ${uploadPreview?.length || 0} extracted item(s)?`
                        : `Append ${uploadPreview?.length || 0} extracted item(s) to the existing ${questions.length} question(s)?`
                }
                confirmLabel={importConfirm === "replace" ? "Replace All" : "Append Items"}
                loading={importing}
                onCancel={() => setImportConfirm(null)}
                onConfirm={() => void handleConfirmBulkImport()}
            />

            <AdminConfirmRemoveModal
                open={Boolean(deleteQuestionTarget)}
                title="Remove Question"
                description="Delete this question from the assessment?"
                confirmLabel="Remove"
                loading={deleteBusy}
                onCancel={() => setDeleteQuestionTarget(null)}
                onConfirm={async () => {
                    if (!deleteQuestionTarget) return;
                    setDeleteBusy(true);
                    try {
                        await postCbtAction({
                            action: "DELETE_QUESTION",
                            questionId: deleteQuestionTarget.id,
                        });
                        setDeleteQuestionTarget(null);
                        onToast?.("Question removed.");
                        onReloadExam();
                    } catch (err: any) {
                        onToast?.(err?.message || "Failed to delete question.");
                    } finally {
                        setDeleteBusy(false);
                    }
                }}
            />

            <AdminConfirmRemoveModal
                open={deleteExamOpen}
                title="Delete Draft Assessment"
                description={`Permanently delete "${exam.title}" and all its questions?`}
                confirmLabel="Delete Assessment"
                loading={deleteBusy}
                onCancel={() => setDeleteExamOpen(false)}
                onConfirm={async () => {
                    setDeleteBusy(true);
                    try {
                        await postCbtAction({ action: "DELETE_EXAM", examId: exam.id });
                        setDeleteExamOpen(false);
                        onToast?.("Assessment deleted.");
                        onBack();
                    } catch (err: any) {
                        onToast?.(err?.message || "Failed to delete assessment.");
                    } finally {
                        setDeleteBusy(false);
                    }
                }}
            />
        </div>
    );
}

