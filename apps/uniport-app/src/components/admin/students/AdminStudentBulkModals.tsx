import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { prepareBlobDownload } from "../../../lib/csvExport";
import {
    buildSampleStudentsCsvBlob,
    buildSampleStudentsXlsxBlob,
    parseStudentSpreadsheetBuffer,
} from "../../../lib/studentUtils";
import type { DocumentViewerItem } from "../../InAppDocumentViewer";

export function AdminBulkUploadModal({
    open,
    onClose,
    postAdmin,
    onOpenDocument,
    onReloadBootstrap,
}: {
    open: boolean;
    onClose: () => void;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onReloadBootstrap: () => void;
}) {
    const [loading, setLoading] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [result, setResult] = useState<{
        success: boolean;
        countSucceeded: number;
        countFailed: number;
        errors: { row: number; name: string; error: string }[];
    } | null>(null);

    if (!open) return null;

    const resetAndClose = () => {
        setFile(null);
        setResult(null);
        onClose();
    };

    const handleDownloadXlsxTemplate = () => {
        const { doc, fetchFn } = prepareBlobDownload({
            blob: buildSampleStudentsXlsxBlob(),
            title: "Student Enrollment Template (.xlsx)",
            subtitle: "Bulk Import Workbook",
            filename: "student_enrollment_template.xlsx",
            mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        onOpenDocument(doc, fetchFn);
    };

    const handleDownloadCsvTemplate = () => {
        const { doc, fetchFn } = prepareBlobDownload({
            blob: buildSampleStudentsCsvBlob(),
            title: "Student Enrollment Sample (.csv)",
            subtitle: "Bulk Import CSV Template",
            filename: "student_enrollment_sample.csv",
            mimeType: "text/csv",
        });
        onOpenDocument(doc, fetchFn);
    };

    const handleProcessUpload = async () => {
        if (!file) return;
        setLoading(true);
        setResult(null);
        try {
            const buffer = await file.arrayBuffer();
            const parsed = parseStudentSpreadsheetBuffer(buffer);
            if (parsed.error || parsed.students.length === 0) {
                setResult({
                    success: false,
                    countSucceeded: 0,
                    countFailed: 1,
                    errors: [
                        {
                            row: 0,
                            name: "File",
                            error: parsed.error || "No recognizable student records found.",
                        },
                    ],
                });
                return;
            }

            const res = await postAdmin({
                action: "BULK_IMPORT_STUDENTS",
                students: parsed.students,
            });

            setResult({
                success: true,
                countSucceeded: res?.countSucceeded ?? res?.createdCount ?? 0,
                countFailed: res?.countFailed ?? (res?.errors?.length || 0),
                errors: Array.isArray(res?.errors) ? res.errors : [],
            });
            onReloadBootstrap();
        } catch (err: any) {
            setResult({
                success: false,
                countSucceeded: 0,
                countFailed: 1,
                errors: [
                    {
                        row: 0,
                        name: "System",
                        error: err?.message || "Failed to process spreadsheet file",
                    },
                ],
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="sm:max-w-[540px] w-full max-h-[85vh] overflow-y-auto rounded-2xl p-6 bg-white dark:bg-[#090f24] border-2 border-primary/20 shadow-xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h3 className="text-lg md:text-xl font-black tracking-tight text-slate-900 dark:text-white">
                            Bulk Student Enrollment
                        </h3>
                        <p className="text-slate-700 dark:text-slate-300 text-sm font-medium pt-1">
                            Upload an Excel (.xlsx, .xls) or CSV (.csv) spreadsheet to enroll multiple students simultaneously.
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

                {/* Template Downloads */}
                <div className="p-4 bg-primary/[0.04] dark:bg-primary/10 rounded-xl border border-primary/15 space-y-3">
                    <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                            Download Roster Template
                        </p>
                        <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                            Use a pre-formatted workbook with standardized column headers.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            onClick={handleDownloadXlsxTemplate}
                            className="h-10 px-3 font-bold text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 transition-colors"
                        >
                            Excel Template (.xlsx)
                        </button>
                        <button
                            type="button"
                            onClick={handleDownloadCsvTemplate}
                            className="h-10 px-3 font-bold text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 transition-colors"
                        >
                            CSV Template (.csv)
                        </button>
                    </div>
                </div>

                {!result ? (
                    <div className="space-y-4">
                        <label
                            htmlFor="uniport-bulk-student-file"
                            className={`flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-xl cursor-pointer transition-colors px-4 text-center ${
                                file
                                    ? "border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30"
                                    : "border-primary/30 bg-primary/[0.02] hover:border-primary hover:bg-primary/[0.05]"
                            }`}
                        >
                            <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1 max-w-[360px]">
                                {file ? file.name : "Click to select an Excel (.xlsx) or CSV file"}
                            </p>
                            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1">
                                {file
                                    ? `${(file.size / 1024).toFixed(1)} KB — Click to replace`
                                    : "Supports .xlsx, .xls, and .csv formats"}
                            </p>
                            <input
                                id="uniport-bulk-student-file"
                                type="file"
                                accept=".xlsx, .xls, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
                                className="hidden"
                                onChange={(e) => {
                                    if (e.target.files?.[0]) {
                                        setFile(e.target.files[0]);
                                        setResult(null);
                                    }
                                    e.currentTarget.value = "";
                                }}
                            />
                        </label>

                        <button
                            type="button"
                            onClick={() => void handleProcessUpload()}
                            disabled={!file || loading}
                            className="w-full h-11 bg-primary hover:bg-primary/90 text-white font-bold text-sm rounded-xl shadow-sm disabled:opacity-50 inline-flex items-center justify-center"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing Roster...
                                </>
                            ) : (
                                "Start Enrollment"
                            )}
                        </button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div
                            className={`p-5 rounded-xl border text-center ${
                                result.countFailed === 0
                                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"
                                    : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800"
                            }`}
                        >
                            <h4 className="text-base font-black text-slate-900 dark:text-white">
                                Upload Processed
                            </h4>
                            <div className="grid grid-cols-2 gap-3 w-full mt-3">
                                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                        Enrolled
                                    </p>
                                    <p className="text-2xl font-black text-emerald-800 dark:text-emerald-200 mt-1 tabular-nums">
                                        {result.countSucceeded}
                                    </p>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-rose-200 dark:border-rose-800">
                                    <p className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                                        Failed
                                    </p>
                                    <p className="text-2xl font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                                        {result.countFailed}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {result.errors.length > 0 && (
                            <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                                {result.errors.map((err, idx) => (
                                    <div
                                        key={idx}
                                        className="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 rounded-xl border border-rose-200 dark:border-rose-800 text-xs sm:text-sm"
                                    >
                                        <p className="font-bold">
                                            Row {err.row}: {err.name}
                                        </p>
                                        <p className="text-xs font-medium text-rose-800 dark:text-rose-300 mt-0.5">
                                            {err.error}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={resetAndClose}
                            className="w-full h-11 bg-primary hover:bg-primary/90 text-white font-bold text-sm rounded-xl shadow-sm"
                        >
                            Close &amp; Refresh Roster
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export function AdminBulkRemoveModal({
    open,
    onClose,
    classes,
    postAdmin,
    onReloadBootstrap,
}: {
    open: boolean;
    onClose: () => void;
    classes: any[];
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onReloadBootstrap: () => void;
}) {
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedArmId, setSelectedArmId] = useState("");
    const [confirmed, setConfirmed] = useState(false);
    const [isPending, setIsPending] = useState(false);
    const [result, setResult] = useState<{ success: boolean; count?: number; error?: string } | null>(
        null
    );

    if (!open) return null;

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const filteredArms = selectedClass?.arms || [];
    const selectedClassName = selectedClass?.name || "";
    const selectedArmName =
        filteredArms.find((a: any) => a.id === selectedArmId)?.name || "";

    const handleResetAndClose = () => {
        setSelectedClassId("");
        setSelectedArmId("");
        setConfirmed(false);
        setResult(null);
        onClose();
    };

    const handleRemove = async () => {
        if (!selectedClassId) return;
        setIsPending(true);
        try {
            const res = await postAdmin({
                action: "BULK_REMOVE_STUDENTS",
                classId: selectedClassId,
                classArmId: selectedArmId || null,
            });
            setResult({ success: true, count: res?.count ?? res?.removedCount ?? 0 });
            setConfirmed(false);
            onReloadBootstrap();
        } catch (err: any) {
            setResult({ success: false, error: err?.message || "Bulk removal failed" });
            setConfirmed(false);
        } finally {
            setIsPending(false);
        }
    };

    const targetLabel = selectedArmName
        ? `${selectedClassName} - ${selectedArmName}`
        : selectedClassName;

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="sm:max-w-[480px] w-full rounded-2xl p-6 border-2 border-primary/20 shadow-xl bg-white dark:bg-[#090f24] space-y-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h3 className="text-lg md:text-xl font-black tracking-tight text-slate-900 dark:text-white">
                            Bulk Remove Students
                        </h3>
                        <p className="text-slate-700 dark:text-slate-300 text-sm font-medium pt-1">
                            Permanently remove all student profiles and login accounts in a selected class or arm.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleResetAndClose}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {result ? (
                    <div className="space-y-4">
                        <div
                            className={`p-5 rounded-xl border text-center ${
                                result.success
                                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"
                                    : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800"
                            }`}
                        >
                            {result.success ? (
                                <>
                                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                                        {result.count === 0 ? "No Students Found" : "Removal Complete"}
                                    </h4>
                                    {(result.count ?? 0) > 0 ? (
                                        <p className="text-slate-700 dark:text-slate-300 text-sm font-medium mt-1">
                                            <span className="font-black text-rose-700 dark:text-rose-300">
                                                {result.count}
                                            </span>{" "}
                                            student{result.count !== 1 ? "s" : ""} removed permanently.
                                        </p>
                                    ) : (
                                        <p className="text-slate-700 dark:text-slate-300 text-sm font-medium mt-1">
                                            No students matched the selected class filter.
                                        </p>
                                    )}
                                </>
                            ) : (
                                <>
                                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                                        Removal Failed
                                    </h4>
                                    <p className="text-rose-800 dark:text-rose-300 text-sm mt-1 font-semibold">
                                        {result.error}
                                    </p>
                                </>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={handleResetAndClose}
                            className="w-full bg-primary hover:bg-primary/90 text-white font-bold h-11 rounded-xl text-sm shadow-sm"
                        >
                            Close
                        </button>
                    </div>
                ) : !confirmed ? (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-sm font-bold text-slate-800 dark:text-slate-200 block">
                                Select Class <span className="text-rose-600">*</span>
                            </label>
                            <select
                                value={selectedClassId}
                                onChange={(e) => {
                                    setSelectedClassId(e.target.value);
                                    setSelectedArmId("");
                                }}
                                className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white px-3.5"
                            >
                                <option value="">Choose a class...</option>
                                {classes.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {filteredArms.length > 0 && (
                            <div className="space-y-1.5">
                                <label className="text-sm font-bold text-slate-800 dark:text-slate-200 block">
                                    Class Arm <span className="text-slate-600 dark:text-slate-400 font-semibold">(optional)</span>
                                </label>
                                <select
                                    value={selectedArmId}
                                    onChange={(e) => setSelectedArmId(e.target.value)}
                                    className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white px-3.5"
                                >
                                    <option value="">All Arms in {selectedClassName}</option>
                                    {filteredArms.map((a: any) => (
                                        <option key={a.id} value={a.id}>
                                            {a.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl">
                            <p className="text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
                                <strong className="font-bold">Warning:</strong> This permanently deletes all student records and login credentials in the selected class or arm. This action cannot be undone.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setConfirmed(true)}
                            disabled={!selectedClassId}
                            className="w-full h-11 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl shadow-sm disabled:opacity-50"
                        >
                            Continue to Confirm
                        </button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-center space-y-1.5">
                            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                Confirm permanent removal of all students in:
                            </p>
                            <p className="text-lg font-black text-rose-700 dark:text-rose-300">
                                {targetLabel}
                            </p>
                            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                                All associated portal accounts and academic records will be deleted.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setConfirmed(false)}
                                disabled={isPending}
                                className="rounded-xl h-11 font-bold text-sm bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50"
                            >
                                Go Back
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleRemove()}
                                disabled={isPending}
                                className="rounded-xl h-11 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-sm inline-flex items-center justify-center"
                            >
                                {isPending ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-2" /> Removing...
                                    </>
                                ) : (
                                    "Confirm Remove All"
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export function AdminRemoveStudentDialog({
    student,
    onClose,
    postAdmin,
    onRemoved,
}: {
    student: any | null;
    onClose: () => void;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onRemoved: (studentName: string) => void;
}) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!student) return null;

    const fullName = `${student.firstName || ""} ${student.lastName || ""}`.trim();

    const handleDelete = async () => {
        setLoading(true);
        setError(null);
        try {
            await postAdmin({
                action: "DELETE_STUDENT",
                studentId: student.id,
            });
            onRemoved(fullName || "Student");
            onClose();
        } catch (err: any) {
            setError(err?.message || "Failed to remove student.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="sm:max-w-md w-full rounded-2xl border-2 border-primary/20 bg-white dark:bg-[#090f24] p-6 shadow-xl space-y-4">
                <div>
                    <h3 className="text-lg md:text-xl font-black tracking-tight text-slate-900 dark:text-white">
                        Remove Student Record
                    </h3>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300 pt-1.5 leading-relaxed">
                        Are you sure you want to permanently remove{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                            {fullName || "this student"}
                        </span>
                        ? Their profile, scores, and portal login access will be revoked. This action cannot be undone.
                    </p>
                </div>

                {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                        {error}
                    </div>
                )}

                <div className="pt-2 flex flex-row justify-end gap-2.5">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="h-10 px-4 rounded-xl text-sm font-bold bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => void handleDelete()}
                        disabled={loading}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl h-10 px-5 text-sm shadow-sm disabled:opacity-50"
                    >
                        {loading ? "Removing..." : "Remove Student"}
                    </button>
                </div>
            </div>
        </div>
    );
}

