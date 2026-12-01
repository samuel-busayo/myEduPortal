import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    ChevronLeft,
    Download,
    FileUp,
    Loader2,
    Monitor,
    Plus,
    RefreshCw,
    RotateCcw,
    Trash2,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { buildCsvBlob, prepareBlobDownload } from "../../lib/csvExport";
import { portalFetch, portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";

interface InAppAssessmentHubProps {
    session: PortalSessionState;
    campusId?: string;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

const ASSESSMENT_TYPES = [
    { value: "CBT", label: "Test / Exam (CBT Objective)" },
    { value: "CBP", label: "Test / Exam (CBP Practical)" },
    { value: "CBE", label: "Test / Exam (CBE Combined)" },
    { value: "ASSIGNMENT_CBT", label: "Assignment (Objective CBT)" },
    { value: "ASSIGNMENT_CBP", label: "Assignment (Practical CBP)" },
    { value: "ASSIGNMENT_CBE", label: "Assignment (Combined CBE)" },
];

export function InAppAssessmentHub({
    session,
    campusId,
    onOpenDocument,
    onToast,
}: InAppAssessmentHubProps) {
    const [hub, setHub] = useState<"TEST_EXAM" | "ASSIGNMENT">("TEST_EXAM");
    const [subTab, setSubTab] = useState<"MANAGE" | "RESULTS">("MANAGE");
    const [assignments, setAssignments] = useState<any[]>([]);
    const [testExams, setTestExams] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Selected exam builder / results inspector
    const [activeExamId, setActiveExamId] = useState<string | null>(null);
    const [examDetail, setExamDetail] = useState<{ exam: any; questions: any[]; submissions: any[] } | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);

    // Create Assessment modal state
    const [showCreate, setShowCreate] = useState(false);
    const [createForm, setCreateForm] = useState({
        title: "",
        classId: "",
        subjectId: "",
        assessmentType: "CBT",
        duration: "45",
        totalScore: "100",
        passMark: "50",
        cbtScore: "50",
        practicalScore: "50",
        startAt: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
        endAt: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
        instructions: "",
        targetArmIds: [] as string[],
        allowFileUpload: false,
    });

    // Add Question form state
    const [qType, setQType] = useState<"MCQ" | "PRACTICAL">("MCQ");
    const [qBody, setQBody] = useState("");
    const [qFilePrompt, setQFilePrompt] = useState("");
    const [qOptions, setQOptions] = useState([
        { label: "A", body: "", isCorrect: true },
        { label: "B", body: "", isCorrect: false },
        { label: "C", body: "", isCorrect: false },
        { label: "D", body: "", isCorrect: false },
    ]);
    const [bulkText, setBulkText] = useState("");
    const [showBulkModal, setShowBulkModal] = useState(false);

    // Script Grading modal
    const [inspectSubmission, setInspectSubmission] = useState<any | null>(null);
    const [gradeScoreDraft, setGradeScoreDraft] = useState("");
    const [rejectReasonDraft, setRejectReasonDraft] = useState("");

    const loadHub = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId }), {
                token: session.token,
                campusId,
            });
            setAssignments(res?.assignments || []);
            setTestExams(res?.testExams || []);
            setClasses(res?.classes || []);
            if (res?.classes?.[0]?.id) {
                setCreateForm((prev) => ({
                    ...prev,
                    classId: prev.classId || res.classes[0].id,
                    subjectId: prev.subjectId || res.classes[0].subjects?.[0]?.id || "",
                }));
            }
        } catch (err: any) {
            setError(err?.message || "Failed to load assessments.");
        } finally {
            setLoading(false);
        }
    }, [campusId, session.token]);

    useEffect(() => {
        void loadHub();
    }, [loadHub]);

    const loadExamDetail = useCallback(
        async (examId: string) => {
            setLoadingDetail(true);
            try {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId, examId }),
                    { token: session.token, campusId }
                );
                setExamDetail(res);
                setActiveExamId(examId);
            } catch (err: any) {
                onToast?.(err?.message || "Failed to load assessment questions.");
            } finally {
                setLoadingDetail(false);
            }
        },
        [campusId, onToast, session.token]
    );

    const postCbtAction = async (payload: Record<string, any>) => {
        return portalFetch<any>(PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId }), {
            method: "POST",
            token: session.token,
            campusId,
            body: JSON.stringify({ campusId, ...payload }),
        });
    };

    const handleCreateExam = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await postCbtAction({
                action: "CREATE_EXAM",
                ...createForm,
                duration: Number(createForm.duration),
                totalScore: Number(createForm.totalScore),
                passMark: Number(createForm.passMark),
                cbtScore: Number(createForm.cbtScore),
                practicalScore: Number(createForm.practicalScore),
            });
            setShowCreate(false);
            setCreateForm((prev) => ({ ...prev, title: "", instructions: "", targetArmIds: [] }));
            onToast?.("Assessment created in Draft mode.");
            await loadHub();
            if (res?.exam?.id) void loadExamDetail(res.exam.id);
        } catch (err: any) {
            onToast?.(err?.message || "Failed to create assessment.");
        }
    };

    const handleAddQuestion = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeExamId || !qBody.trim()) return;
        try {
            await postCbtAction({
                action: "SAVE_QUESTION",
                examId: activeExamId,
                questionType: qType,
                questionBody: qBody.trim(),
                filePrompt: qType === "PRACTICAL" ? qFilePrompt.trim() || null : null,
                options: qType === "MCQ" ? qOptions.filter((o) => o.body.trim()) : [],
            });
            setQBody("");
            setQFilePrompt("");
            setQOptions([
                { label: "A", body: "", isCorrect: true },
                { label: "B", body: "", isCorrect: false },
                { label: "C", body: "", isCorrect: false },
                { label: "D", body: "", isCorrect: false },
            ]);
            onToast?.("Question saved.");
            void loadExamDetail(activeExamId);
        } catch (err: any) {
            onToast?.(err?.message || "Failed to save question.");
        }
    };

    const handleBulkImportQuestions = async () => {
        if (!activeExamId || !bulkText.trim()) return;
        const blocks = bulkText.trim().split(/\n\s*\n/);
        const items: any[] = [];
        for (const blk of blocks) {
            const lines = blk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            if (lines.length === 0) continue;
            const stem = lines[0].replace(/^\d+[.)]\s*/, "");
            const optLines = lines.slice(1, 5);
            if (optLines.length >= 2) {
                const labels = ["A", "B", "C", "D"];
                const opts = optLines.map((ln, idx) => {
                    const isCorrect = /\*$/.test(ln) || ln.startsWith("*");
                    const clean = ln.replace(/^\*/, "").replace(/^[A-Da-d][.)]\s*/, "").replace(/\*$/, "").trim();
                    return { label: labels[idx], body: clean, isCorrect };
                });
                if (!opts.some((o) => o.isCorrect)) opts[0].isCorrect = true;
                items.push({ body: stem, questionType: "MCQ", options: opts });
            } else {
                items.push({ body: stem, questionType: "PRACTICAL" });
            }
        }
        try {
            const res = await postCbtAction({
                action: "BULK_IMPORT_QUESTIONS",
                examId: activeExamId,
                items,
            });
            setShowBulkModal(false);
            setBulkText("");
            onToast?.(`Imported ${res?.importedCount || 0} questions.`);
            void loadExamDetail(activeExamId);
        } catch (err: any) {
            onToast?.(err?.message || "Bulk import failed.");
        }
    };

    const handleInspectSubmission = async (sub: any) => {
        try {
            const res = await portalFetch<any>(
                PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId, submissionId: sub.id }),
                { token: session.token, campusId }
            );
            setInspectSubmission(res.submission);
            setGradeScoreDraft(res.submission?.score !== null && res.submission?.score !== undefined ? String(res.submission.score) : "");
            setRejectReasonDraft("");
        } catch (err: any) {
            onToast?.(err?.message || "Failed to load student script.");
        }
    };

    const handleExportResultsCsv = () => {
        if (!examDetail?.exam) return;
        const headers = ["Student Name", "Admission No.", "Arm", "Score", "Percentage", "Grade", "Status", "Submitted At"];
        const rows = (examDetail.submissions || []).map((s: any) => [
            `${s.student?.firstName || ""} ${s.student?.lastName || ""}`.trim(),
            s.student?.admissionNumber || "",
            s.student?.classArm?.name || "-",
            s.score ?? "",
            s.percentage ?? "",
            s.grade ?? "",
            s.status,
            s.submittedAt ? new Date(s.submittedAt).toLocaleString() : "",
        ]);
        const blob = buildCsvBlob(headers, rows);
        const { doc, fetchFn } = prepareBlobDownload({
            blob,
            title: `${examDetail.exam.title} Results CSV`,
            filename: `${examDetail.exam.title.replace(/\s+/g, "_")}_Results.csv`,
            mimeType: "text/csv",
        });
        onOpenDocument(doc, fetchFn);
    };

    const activeList = hub === "ASSIGNMENT" ? assignments : testExams;
    const createClassObj = classes.find((c) => c.id === createForm.classId) || classes[0];

    if (activeExamId && examDetail) {
        const ex = examDetail.exam;
        return (
            <div className="space-y-5">
                <div className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setActiveExamId(null);
                                setExamDetail(null);
                                void loadHub();
                            }}
                            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                {ex.title}
                            </h3>
                            <p className="text-xs text-slate-500">
                                {ex.subject?.name} • {ex.class?.name} • {ex.assessmentType} • {ex.totalScore} Marks
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-xs">
                        <button
                            type="button"
                            onClick={() => setSubTab("MANAGE")}
                            className={`px-3 py-1.5 rounded-xl font-bold ${
                                subTab === "MANAGE" ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800"
                            }`}
                        >
                            Questions ({examDetail.questions.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setSubTab("RESULTS")}
                            className={`px-3 py-1.5 rounded-xl font-bold ${
                                subTab === "RESULTS" ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800"
                            }`}
                        >
                            Submissions ({examDetail.submissions.length})
                        </button>
                        {(["DRAFT", "ACTIVE", "CLOSED"] as const).map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={async () => {
                                    try {
                                        await postCbtAction({ action: "TOGGLE_EXAM_STATUS", examId: ex.id, status: st });
                                        onToast?.(`Assessment set to ${st}.`);
                                        void loadExamDetail(ex.id);
                                    } catch (e: any) {
                                        onToast?.(e?.message || "Status update failed.");
                                    }
                                }}
                                className={`px-2.5 py-1.5 rounded-xl font-bold border ${
                                    ex.status === st
                                        ? "bg-emerald-600 text-white border-emerald-600"
                                        : "border-slate-200 dark:border-slate-700"
                                }`}
                            >
                                {st}
                            </button>
                        ))}
                    </div>
                </div>

                {subTab === "MANAGE" ? (
                    <div className="space-y-4">
                        <form
                            onSubmit={handleAddQuestion}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3 text-xs"
                        >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <h4 className="text-sm font-black">Add Question / Task Item</h4>
                                <div className="flex items-center gap-2">
                                    <select
                                        value={qType}
                                        onChange={(e) => setQType(e.target.value as any)}
                                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                    >
                                        <option value="MCQ">Objective MCQ</option>
                                        <option value="PRACTICAL">Practical / Open Task</option>
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() => setShowBulkModal(true)}
                                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                    >
                                        <FileUp className="w-3.5 h-3.5" /> Bulk Import
                                    </button>
                                </div>
                            </div>

                            <textarea
                                required
                                rows={3}
                                value={qBody}
                                onChange={(e) => setQBody(e.target.value)}
                                placeholder="Enter question prompt..."
                                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />

                            {qType === "MCQ" ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {qOptions.map((opt, idx) => (
                                        <div key={opt.label} className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="correctOpt"
                                                checked={opt.isCorrect}
                                                onChange={() =>
                                                    setQOptions((prev) =>
                                                        prev.map((o, j) => ({ ...o, isCorrect: j === idx }))
                                                    )
                                                }
                                            />
                                            <span className="font-bold w-4">{opt.label}.</span>
                                            <input
                                                required={idx < 2}
                                                value={opt.body}
                                                onChange={(e) =>
                                                    setQOptions((prev) =>
                                                        prev.map((o, j) =>
                                                            j === idx ? { ...o, body: e.target.value } : o
                                                        )
                                                    )
                                                }
                                                placeholder={`Option ${opt.label}`}
                                                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                            />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <input
                                    value={qFilePrompt}
                                    onChange={(e) => setQFilePrompt(e.target.value)}
                                    placeholder="Optional file upload instructions (e.g. Attach scanned diagram PDF)"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            )}

                            <button
                                type="submit"
                                className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                            >
                                <Plus className="w-3.5 h-3.5" /> Save Question
                            </button>
                        </form>

                        <div className="space-y-2.5">
                            {examDetail.questions.map((q: any, idx: number) => (
                                <div
                                    key={q.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex items-start justify-between gap-3 text-xs"
                                >
                                    <div className="space-y-1.5">
                                        <span className="text-[10px] font-bold uppercase text-primary dark:text-cyan-400">
                                            Q{idx + 1} • {q.questionType} • {Number(q.scoreValue || 0).toFixed(1)} pts
                                        </span>
                                        <div
                                            className="font-semibold text-slate-900 dark:text-slate-100"
                                            dangerouslySetInnerHTML={{ __html: q.body }}
                                        />
                                        {q.options?.length > 0 && (
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {q.options.map((o: any) => (
                                                    <span
                                                        key={o.id}
                                                        className={`px-2 py-0.5 rounded border ${
                                                            o.isCorrect
                                                                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-800 dark:text-emerald-200 font-bold"
                                                                : "border-slate-200 dark:border-slate-700"
                                                        }`}
                                                    >
                                                        {o.label}: {o.body}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await postCbtAction({ action: "DELETE_QUESTION", questionId: q.id });
                                            void loadExamDetail(ex.id);
                                        }}
                                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden">
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            <h4 className="text-sm font-black">Student Scripts & Results</h4>
                            <button
                                type="button"
                                onClick={handleExportResultsCsv}
                                className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                            >
                                <Download className="w-3.5 h-3.5" /> Export Results CSV
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                                    <tr>
                                        <th className="p-3">Student</th>
                                        <th className="p-3">Score</th>
                                        <th className="p-3">%</th>
                                        <th className="p-3">Status</th>
                                        <th className="p-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {examDetail.submissions.map((s: any) => (
                                        <tr key={s.id}>
                                            <td className="p-3 font-bold">
                                                {s.student?.firstName} {s.student?.lastName}
                                                <span className="block text-[10px] font-mono text-slate-400">
                                                    {s.student?.admissionNumber}
                                                </span>
                                            </td>
                                            <td className="p-3 font-bold">
                                                {s.score !== null && s.score !== undefined ? `${s.score}/${ex.totalScore}` : "-"}
                                            </td>
                                            <td className="p-3">{s.percentage !== null && s.percentage !== undefined ? `${s.percentage}%` : "-"}</td>
                                            <td className="p-3">
                                                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-bold text-[10px]">
                                                    {s.rejectionReason && !s.submittedAt ? "RETAKE" : s.status}
                                                </span>
                                            </td>
                                            <td className="p-3 text-right space-x-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => void handleInspectSubmission(s)}
                                                    className="px-2.5 py-1 rounded-lg bg-primary text-white font-bold"
                                                >
                                                    Grade / View
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        await postCbtAction({ action: "RESET_SUBMISSION", submissionId: s.id });
                                                        onToast?.("Attempt reset for retake.");
                                                        void loadExamDetail(ex.id);
                                                    }}
                                                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                                                    title="Reset attempt"
                                                >
                                                    <RotateCcw className="w-3 h-3 inline" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {showBulkModal && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs">
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">Bulk Import Questions</h4>
                                <button type="button" onClick={() => setShowBulkModal(false)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <p className="text-slate-500">
                                Separate questions with a blank line. Prefix the correct option with <code>*</code> (e.g. <code>*A. Answer</code>).
                            </p>
                            <textarea
                                rows={8}
                                value={bulkText}
                                onChange={(e) => setBulkText(e.target.value)}
                                placeholder={"1. What is the chemical symbol for Water?\n*A. H2O\nB. CO2\nC. O2\nD. NaCl"}
                                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                            />
                            <button
                                type="button"
                                onClick={() => void handleBulkImportQuestions()}
                                className="w-full py-2.5 rounded-xl bg-primary text-white font-bold"
                            >
                                Import Parsed Questions
                            </button>
                        </div>
                    </div>
                )}

                {inspectSubmission && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <div className="max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                            <div className="flex justify-between items-center">
                                <div>
                                    <h4 className="text-sm font-black">
                                        {inspectSubmission.student?.firstName} {inspectSubmission.student?.lastName} — Script Review
                                    </h4>
                                    <p className="text-slate-500">{inspectSubmission.student?.admissionNumber}</p>
                                </div>
                                <button type="button" onClick={() => setInspectSubmission(null)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="space-y-2.5">
                                {(inspectSubmission.answers || []).map((ans: any, idx: number) => (
                                    <div key={ans.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                                        <p className="font-bold">
                                            {idx + 1}. <span dangerouslySetInnerHTML={{ __html: ans.question?.body || "" }} />
                                        </p>
                                        {ans.selectedOption && (
                                            <p className={ans.isCorrect ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
                                                Selected ({ans.selectedOption.label}): {ans.selectedOption.body}
                                            </p>
                                        )}
                                        {ans.openAnswer && (
                                            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900" dangerouslySetInnerHTML={{ __html: ans.openAnswer }} />
                                        )}
                                        {ans.hasFileUpload && (
                                            <div className="flex items-center gap-2 pt-1">
                                                <span className="font-semibold text-primary dark:text-cyan-400">
                                                    Attachment: {ans.fileUploadName || "File"}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onOpenDocument(
                                                            {
                                                                title: ans.fileUploadName || "Practical Attachment",
                                                                filename: ans.fileUploadName || "attachment",
                                                                mimeType: "application/octet-stream",
                                                            },
                                                            () =>
                                                                portalFetchBlob(PORTAL_ENDPOINTS.CBT_ANSWER_DOWNLOAD(ans.id, true), {
                                                                    token: session.token,
                                                                })
                                                        );
                                                    }}
                                                    className="px-2.5 py-1 rounded bg-primary text-white font-bold"
                                                >
                                                    Preview File
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        armNextPreviewAutoSave();
                                                        onOpenDocument(
                                                            {
                                                                title: ans.fileUploadName || "Practical Attachment",
                                                                filename: ans.fileUploadName || "attachment",
                                                                mimeType: "application/octet-stream",
                                                            },
                                                            () =>
                                                                portalFetchBlob(PORTAL_ENDPOINTS.CBT_ANSWER_DOWNLOAD(ans.id, false), {
                                                                    token: session.token,
                                                                })
                                                        );
                                                    }}
                                                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-bold"
                                                >
                                                    Save
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <div className="space-y-2">
                                    <label className="block font-bold">Award Overall Score (Max {ex.totalScore})</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            step="0.5"
                                            max={ex.totalScore}
                                            min={0}
                                            value={gradeScoreDraft}
                                            onChange={(e) => setGradeScoreDraft(e.target.value)}
                                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        />
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await postCbtAction({
                                                    action: "GRADE_SUBMISSION",
                                                    submissionId: inspectSubmission.id,
                                                    score: Number(gradeScoreDraft),
                                                });
                                                setInspectSubmission(null);
                                                onToast?.("Score graded & recorded.");
                                                void loadExamDetail(ex.id);
                                            }}
                                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                                        >
                                            <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Save Grade
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="block font-bold">Or Return Practical for Retake</label>
                                    <div className="flex gap-2">
                                        <input
                                            value={rejectReasonDraft}
                                            onChange={(e) => setRejectReasonDraft(e.target.value)}
                                            placeholder="Feedback reason..."
                                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        />
                                        <button
                                            type="button"
                                            disabled={!rejectReasonDraft.trim()}
                                            onClick={async () => {
                                                await postCbtAction({
                                                    action: "REJECT_SUBMISSION",
                                                    submissionId: inspectSubmission.id,
                                                    reason: rejectReasonDraft.trim(),
                                                });
                                                setInspectSubmission(null);
                                                onToast?.("Submission returned for student retake.");
                                                void loadExamDetail(ex.id);
                                            }}
                                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold disabled:opacity-50"
                                        >
                                            Return
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setHub("TEST_EXAM")}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                            hub === "TEST_EXAM" ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800"
                        }`}
                    >
                        Tests & Examinations ({testExams.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setHub("ASSIGNMENT")}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                            hub === "ASSIGNMENT" ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800"
                        }`}
                    >
                        Home Assignments ({assignments.length})
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => void loadHub()}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowCreate(true)}
                        className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                        <Plus className="w-3.5 h-3.5" /> New Assessment
                    </button>
                </div>
            </div>

            {loading || loadingDetail ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading Assessments...
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-200">
                    {error}
                </div>
            ) : activeList.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                    No {hub === "ASSIGNMENT" ? "assignments" : "examinations"} created yet. Tap "New Assessment" above to begin.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {activeList.map((ex) => (
                        <div
                            key={ex.id}
                            className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-4 space-y-3"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-secondary/20 text-slate-900 dark:text-amber-200">
                                            {ex.assessmentType}
                                        </span>
                                        <span className="text-[11px] font-bold text-slate-500">
                                            {ex.subject?.name} • {ex.class?.name}
                                        </span>
                                    </div>
                                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 mt-1">
                                        {ex.title}
                                    </h4>
                                </div>
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                        ex.status === "ACTIVE" || ex.status === "PUBLISHED"
                                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                    }`}
                                >
                                    {ex.status}
                                </span>
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-slate-500">
                                <span>{ex._count?.questions ?? 0} Questions</span>
                                <span>• {ex._count?.submissions ?? 0} Submissions</span>
                                <span>• {ex.totalScore} Marks</span>
                                <span>• {ex.duration}m</span>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => void loadExamDetail(ex.id)}
                                    className="px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                    <Monitor className="w-3.5 h-3.5" /> Questions & Grading
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postCbtAction({ action: "DELETE_EXAM", examId: ex.id });
                                        onToast?.("Assessment deleted.");
                                        void loadHub();
                                    }}
                                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showCreate && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <form
                        onSubmit={handleCreateExam}
                        className="max-w-lg w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs"
                    >
                        <div className="flex justify-between items-center">
                            <h4 className="text-sm font-black">Create Assessment</h4>
                            <button type="button" onClick={() => setShowCreate(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <label className="block space-y-1">
                            <span className="font-bold">Assessment Title</span>
                            <input
                                required
                                value={createForm.title}
                                onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                                placeholder="e.g. First Term Midterm CBT"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                                <span className="font-bold">Class</span>
                                <select
                                    value={createForm.classId}
                                    onChange={(e) => {
                                        const c = classes.find((x) => x.id === e.target.value);
                                        setCreateForm({
                                            ...createForm,
                                            classId: e.target.value,
                                            subjectId: c?.subjects?.[0]?.id || "",
                                            targetArmIds: [],
                                        });
                                    }}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                >
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="block space-y-1">
                                <span className="font-bold">Subject</span>
                                <select
                                    required
                                    value={createForm.subjectId}
                                    onChange={(e) => setCreateForm({ ...createForm, subjectId: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                >
                                    {(createClassObj?.subjects || []).map((s: any) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        <label className="block space-y-1">
                            <span className="font-bold">Format Category</span>
                            <select
                                value={createForm.assessmentType}
                                onChange={(e) => setCreateForm({ ...createForm, assessmentType: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            >
                                {ASSESSMENT_TYPES.map((t) => (
                                    <option key={t.value} value={t.value}>
                                        {t.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <div className="grid grid-cols-3 gap-2">
                            <label className="block space-y-1">
                                <span className="font-bold">Duration (m)</span>
                                <input
                                    type="number"
                                    value={createForm.duration}
                                    onChange={(e) => setCreateForm({ ...createForm, duration: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="block space-y-1">
                                <span className="font-bold">Total Score</span>
                                <input
                                    type="number"
                                    value={createForm.totalScore}
                                    onChange={(e) => setCreateForm({ ...createForm, totalScore: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="block space-y-1">
                                <span className="font-bold">Pass Mark</span>
                                <input
                                    type="number"
                                    value={createForm.passMark}
                                    onChange={(e) => setCreateForm({ ...createForm, passMark: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                                <span className="font-bold">Start Window</span>
                                <input
                                    type="datetime-local"
                                    required
                                    value={createForm.startAt}
                                    onChange={(e) => setCreateForm({ ...createForm, startAt: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="block space-y-1">
                                <span className="font-bold">Close Window</span>
                                <input
                                    type="datetime-local"
                                    required
                                    value={createForm.endAt}
                                    onChange={(e) => setCreateForm({ ...createForm, endAt: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                        </div>

                        <textarea
                            rows={2}
                            value={createForm.instructions}
                            onChange={(e) => setCreateForm({ ...createForm, instructions: e.target.value })}
                            placeholder="Student instructions..."
                            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />

                        <button type="submit" className="w-full py-2.5 rounded-xl bg-primary text-white font-bold">
                            Create Assessment & Open Question Builder
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}
