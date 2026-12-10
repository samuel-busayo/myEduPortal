import { useState, type ChangeEvent } from "react";
import {
    AlertCircle,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    Loader2,
    Upload,
    X,
} from "lucide-react";
import { buildCsvBlob, prepareBlobDownload } from "../../../lib/csvExport";
import {
    buildSampleTeachersCsvBlob,
    buildSampleTeachersXlsxBlob,
    parseTeacherSpreadsheetBuffer,
} from "../../../lib/staffUtils";
import type { DocumentViewerItem } from "../../InAppDocumentViewer";

interface AdminTeacherBulkModalProps {
    open: boolean;
    onClose: () => void;
    onSubmitTeachers: (teachers: Record<string, any>[]) => Promise<any>;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onSuccessRefresh: () => void;
    onToast: (msg: string) => void;
}

export function AdminTeacherBulkModal({
    open,
    onClose,
    onSubmitTeachers,
    onOpenDocument,
    onSuccessRefresh,
    onToast,
}: AdminTeacherBulkModalProps) {
    const [loading, setLoading] = useState(false);
    const [parseError, setParseError] = useState<string | null>(null);
    const [result, setResult] = useState<{
        countSucceeded: number;
        countFailed: number;
        errors: Array<{ row: number; name: string; error: string }>;
        credentials?: Array<{ name: string; email: string; password: string }>;
    } | null>(null);

    if (!open) return null;

    const resetAndClose = () => {
        if (loading) return;
        setParseError(null);
        setResult(null);
        onClose();
    };

    const handleDownloadSample = (format: "csv" | "xlsx") => {
        const blob =
            format === "csv" ? buildSampleTeachersCsvBlob() : buildSampleTeachersXlsxBlob();
        const filename =
            format === "csv" ? "teacher_hiring_sample.csv" : "teacher_hiring_sample.xlsx";
        const mimeType =
            format === "csv"
                ? "text/csv"
                : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        const { doc, fetchFn } = prepareBlobDownload({
            blob,
            title: `Teacher Bulk Onboarding Sample (${format.toUpperCase()})`,
            filename,
            mimeType,
        });
        onOpenDocument(doc, fetchFn);
    };

    const handleDownloadCredentials = () => {
        if (!result?.credentials?.length) return;
        const { doc, fetchFn } = prepareBlobDownload({
            blob: buildCsvBlob(
                ["Name", "Email", "TemporaryPassword"],
                result.credentials.map((c) => [c.name, c.email, c.password])
            ),
            title: "Imported Teacher Credentials",
            filename: "New_Teacher_Credentials.csv",
            mimeType: "text/csv",
        });
        onOpenDocument(doc, fetchFn);
    };

    const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.currentTarget.value = "";
        if (!file) return;

        setLoading(true);
        setParseError(null);
        try {
            const buffer = await file.arrayBuffer();
            const parsed = parseTeacherSpreadsheetBuffer(buffer);
            if (parsed.error || parsed.teachers.length === 0) {
                setParseError(parsed.error || "No valid teacher rows detected in file.");
                return;
            }
            const res = await onSubmitTeachers(parsed.teachers);
            const countSucceeded = res?.countSucceeded ?? res?.createdCount ?? 0;
            const errors = Array.isArray(res?.errors)
                ? res.errors
                : (res?.skipped || []).map((s: any, idx: number) => ({
                      row: idx + 1,
                      name: s.email || `Row ${idx + 1}`,
                      error: s.reason || "Skipped",
                  }));
            const countFailed = res?.countFailed ?? errors.length;

            setResult({
                countSucceeded,
                countFailed,
                errors,
                credentials: Array.isArray(res?.credentials) ? res.credentials : [],
            });
            if (countSucceeded > 0) {
                onToast(`Successfully onboarded ${countSucceeded} teacher accounts.`);
                onSuccessRefresh();
            }
        } catch (err: any) {
            setParseError(err?.message || "Failed to process uploaded spreadsheet.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden text-xs">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                    <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-primary dark:text-primary-accent" />
                            Bulk Upload Teachers
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Upload a CSV or Excel spreadsheet matching the template headers to create multiple teacher accounts at once.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={resetAndClose}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-5 space-y-4">
                    {!result ? (
                        <>
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <p className="font-bold text-slate-800 dark:text-slate-200">
                                        Download Sample Roster Template
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Columns: firstName, lastName, email, phone, gender, address
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadSample("csv")}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:border-primary/40"
                                    >
                                        <Download className="w-3.5 h-3.5" /> .CSV
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadSample("xlsx")}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:border-primary/40"
                                    >
                                        <Download className="w-3.5 h-3.5" /> .XLSX
                                    </button>
                                </div>
                            </div>

                            {parseError && (
                                <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-700 dark:text-rose-200 font-semibold flex items-start gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>{parseError}</span>
                                </div>
                            )}

                            <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-7 text-center cursor-pointer hover:border-primary/60 dark:hover:border-primary-accent/60 transition-colors bg-slate-50/50 dark:bg-slate-950/40">
                                <input
                                    type="file"
                                    accept=".csv,.xlsx,.xls,text/csv"
                                    className="hidden"
                                    disabled={loading}
                                    onChange={(e) => void handleFileChange(e)}
                                />
                                {loading ? (
                                    <div className="flex flex-col items-center gap-2 text-primary dark:text-primary-accent font-bold">
                                        <Loader2 className="w-7 h-7 animate-spin" />
                                        <span>Provisioning faculty accounts...</span>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center gap-2">
                                        <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center">
                                            <Upload className="w-5 h-5" />
                                        </div>
                                        <p className="font-black text-slate-900 dark:text-slate-100 text-sm">
                                            Click to select .CSV or .XLSX file
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            Unique temporary passwords will be generated and emailed where configured.
                                        </p>
                                    </div>
                                )}
                            </label>
                        </>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-slate-100">
                                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                                <span>Upload Processed</span>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-center">
                                    <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                                        {result.countSucceeded}
                                    </p>
                                    <p className="text-[11px] font-bold uppercase text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
                                        Succeeded
                                    </p>
                                </div>
                                <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-center">
                                    <p className="text-2xl font-black text-rose-700 dark:text-rose-300 tabular-nums">
                                        {result.countFailed}
                                    </p>
                                    <p className="text-[11px] font-bold uppercase text-rose-700/80 dark:text-rose-300/80 mt-0.5">
                                        Failed / Skipped
                                    </p>
                                </div>
                            </div>

                            {result.errors.length > 0 && (
                                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 max-h-40 overflow-y-auto space-y-1.5">
                                    <p className="font-bold text-slate-700 dark:text-slate-300 text-[11px] uppercase">
                                        Row Notices
                                    </p>
                                    {result.errors.map((err, i) => (
                                        <p key={i} className="text-[11px] text-rose-600 dark:text-rose-300">
                                            <span className="font-bold">Row {err.row}</span> ({err.name}):{" "}
                                            {err.error}
                                        </p>
                                    ))}
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                {result.credentials && result.credentials.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleDownloadCredentials}
                                        className="px-3.5 py-2 rounded-xl border border-primary/30 text-primary dark:text-primary-accent font-bold inline-flex items-center gap-1.5"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        Download Credentials CSV
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={resetAndClose}
                                    className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold"
                                >
                                    Close &amp; Refresh Roster
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

interface AdminConfirmRemoveModalProps {
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    loading: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

export function AdminConfirmRemoveModal({
    open,
    title,
    description,
    confirmLabel,
    loading,
    onCancel,
    onConfirm,
}: AdminConfirmRemoveModalProps) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl text-xs">
                <div className="space-y-1.5">
                    <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                        {title}
                    </h4>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {description}
                    </p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onConfirm}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

