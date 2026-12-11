import { useEffect, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    EyeOff,
    X,
    ZoomIn,
    ZoomOut,
} from "lucide-react";
import {
    AFFECTIVE_LABELS,
    PSYCHOMOTOR_LABELS,
    formatOrdinal,
} from "../../lib/academicsUtils";
import { resolvePortalAssetUrl } from "../../lib/config";
import { formatDateDdMmmYyyy, getInitials } from "../../lib/staffUtils";

interface ReportSheetPreviewModalProps {
    records: any[];
    currentIndex: number | null;
    onIndexChange: (next: number | null) => void;
    sheetPayload: any;
    fallbackSchool?: any;
    showRanking?: boolean;
    publishAction?: {
        isPublished: boolean;
        busy?: boolean;
        onTogglePublish: (studentId: string, nextPublished: boolean) => void;
    } | null;
    onExportPdf: (record: any) => void;
}

/**
 * Interactive A4 Nigerian report sheet viewer supporting zoom, keyboard navigation,
 * 3rd Term cumulative breakdowns, behavioural ratings, comments, and single PDF export.
 */
export function ReportSheetPreviewModal({
    records,
    currentIndex,
    onIndexChange,
    sheetPayload,
    fallbackSchool,
    showRanking = true,
    publishAction = null,
    onExportPdf,
}: ReportSheetPreviewModalProps) {
    const [zoom, setZoom] = useState(1);

    useEffect(() => {
        if (currentIndex === null) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onIndexChange(null);
            } else if (e.key === "ArrowLeft") {
                if (currentIndex > 0) onIndexChange(currentIndex - 1);
            } else if (e.key === "ArrowRight") {
                if (currentIndex < records.length - 1) onIndexChange(currentIndex + 1);
            }
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [currentIndex, records.length, onIndexChange]);

    if (currentIndex === null || !records[currentIndex]) {
        return null;
    }

    const record = records[currentIndex];
    const studentId = record?.student?.id;
    const isThirdTerm = Boolean(sheetPayload?.term?.isThirdTerm);
    const school = sheetPayload?.school || fallbackSchool || {};
    const logoUrl = resolvePortalAssetUrl(school?.logoUrl);
    const primaryColor = school?.themePrimary || "#1e3a5f";
    const secondaryColor = school?.themeSecondary || "#8b6914";

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col p-3 sm:p-5 text-xs">
            {/* Top Action Header */}
            <div className="max-w-5xl w-full mx-auto rounded-t-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-lg">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={currentIndex <= 0}
                        onClick={() => onIndexChange(currentIndex > 0 ? currentIndex - 1 : currentIndex)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        title="Previous Student (Left Arrow)"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                        Student {currentIndex + 1} of {records.length}
                    </span>
                    <button
                        type="button"
                        disabled={currentIndex >= records.length - 1}
                        onClick={() =>
                            onIndexChange(
                                currentIndex < records.length - 1 ? currentIndex + 1 : currentIndex
                            )
                        }
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        title="Next Student (Right Arrow)"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="hidden sm:flex items-center gap-1 ml-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                        <button
                            type="button"
                            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Zoom Out"
                        >
                            <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] font-bold w-11 text-center">
                            {Math.round(zoom * 100)}%
                        </span>
                        <button
                            type="button"
                            onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(1))))}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Zoom In"
                        >
                            <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {publishAction && studentId && (
                        <button
                            type="button"
                            disabled={Boolean(publishAction.busy)}
                            onClick={() =>
                                publishAction.onTogglePublish(studentId, !publishAction.isPublished)
                            }
                            className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 ${publishAction.isPublished
                                    ? "bg-emerald-600 text-white"
                                    : "bg-amber-500 text-white"
                                }`}
                        >
                            {publishAction.isPublished ? (
                                <Eye className="w-3.5 h-3.5" />
                            ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                            )}
                            {publishAction.isPublished ? "Published" : "Publish Now"}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => onExportPdf(record)}
                        className="px-3.5 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                    >
                        <Download className="w-3.5 h-3.5" /> Export PDF
                    </button>
                    <button
                        type="button"
                        onClick={() => onIndexChange(null)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Printable A4 Sheet Canvas */}
            <div className="max-w-5xl w-full mx-auto flex-1 overflow-auto bg-slate-200 dark:bg-slate-950 p-4 rounded-b-2xl border-x border-b border-slate-200 dark:border-slate-700">
                <div
                    style={{
                        transform: `scale(${zoom})`,
                        transformOrigin: "top center",
                    }}
                    className="mx-auto max-w-[820px] bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 p-6 space-y-4"
                >
                    {/* Masthead */}
                    <div
                        className="flex items-center justify-between gap-4 pb-4 border-b-2"
                        style={{ borderColor: primaryColor }}
                    >
                        <div className="flex items-center gap-3.5">
                            {logoUrl ? (
                                <img
                                    src={logoUrl}
                                    alt={school.name || "School Logo"}
                                    className="w-16 h-16 object-contain rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                                />
                            ) : (
                                <div
                                    className="w-16 h-16 rounded-lg flex items-center justify-center text-white font-black text-lg shrink-0"
                                    style={{ backgroundColor: primaryColor }}
                                >
                                    {getInitials(school.name || "SCH")}
                                </div>
                            )}
                            <div className="space-y-0.5">
                                <h3
                                    className="text-lg font-black uppercase tracking-tight"
                                    style={{ color: primaryColor }}
                                >
                                    {school.name || "School Report Sheet"}
                                </h3>
                                {school.slogan && (
                                    <p
                                        className="text-[11px] font-bold italic"
                                        style={{ color: secondaryColor }}
                                    >
                                        &ldquo;{school.slogan}&rdquo;
                                    </p>
                                )}
                                <p className="text-[11px] text-slate-600">
                                    {[school.address, school.telephone, school.email]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </p>
                            </div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                            <span
                                className="inline-block px-3 py-1 rounded-md text-white font-black text-[10px] uppercase tracking-wider"
                                style={{ backgroundColor: primaryColor }}
                            >
                                {sheetPayload?.term?.name || "Term"} Report
                            </span>
                            <p className="text-[11px] font-bold text-slate-700">
                                {sheetPayload?.session?.name || ""} Session
                            </p>
                            {school.nextTermDate && (
                                <p className="text-[10px] text-slate-500">
                                    Next Term: <strong>{school.nextTermDate}</strong>
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Student Biodata & Attendance (Strictly Times Present/Absent/School Open) */}
                    <div className="grid sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                        <div className="sm:col-span-2 flex items-center gap-3">
                            {resolvePortalAssetUrl(record.student?.passportPhoto) ? (
                                <img
                                    src={resolvePortalAssetUrl(record.student?.passportPhoto)!}
                                    alt="Passport"
                                    className="w-14 h-14 rounded-lg object-cover border border-slate-300 shrink-0"
                                />
                            ) : (
                                <div className="w-14 h-14 rounded-lg bg-slate-200 text-slate-600 font-black flex items-center justify-center shrink-0">
                                    {getInitials(
                                        `${record.student?.firstName || ""} ${record.student?.lastName || ""}`
                                    )}
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                                <p className="col-span-2 font-black text-sm text-slate-900">
                                    {[
                                        record.student?.lastName,
                                        record.student?.firstName,
                                        record.student?.middleName,
                                    ]
                                        .filter(Boolean)
                                        .join(" ")}
                                </p>
                                <p>
                                    <span className="text-slate-500">Adm No:</span>{" "}
                                    <strong>{record.student?.admissionNumber}</strong>
                                </p>
                                <p>
                                    <span className="text-slate-500">Class:</span>{" "}
                                    <strong>
                                        {record.student?.className} {record.student?.classArmName || ""}
                                    </strong>
                                </p>
                                <p>
                                    <span className="text-slate-500">Gender:</span>{" "}
                                    <strong>{record.student?.gender || "—"}</strong>
                                </p>
                                <p>
                                    <span className="text-slate-500">DOB:</span>{" "}
                                    <strong>
                                        {record.student?.dateOfBirth
                                            ? formatDateDdMmmYyyy(record.student.dateOfBirth)
                                            : "—"}
                                    </strong>
                                </p>
                            </div>
                        </div>

                        <div className="bg-white rounded-lg border border-slate-200 p-2.5 flex flex-col justify-center space-y-1 text-[11px]">
                            <p className="text-[10px] font-extrabold uppercase text-slate-400">
                                Attendance Record
                            </p>
                            <div className="flex justify-between">
                                <span className="text-slate-500">School Opened:</span>
                                <strong>{record.attendance?.daysOpened ?? 0}</strong>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Times Present:</span>
                                <strong className="text-emerald-700">
                                    {record.attendance?.daysPresent ?? "—"}
                                </strong>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Times Absent:</span>
                                <strong className="text-rose-700">
                                    {record.attendance?.daysAbsent ?? "—"}
                                </strong>
                            </div>
                        </div>
                    </div>

                    {/* Term / Annual Performance Summary Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                            <span className="text-[10px] font-bold uppercase text-slate-500">Score Total</span>
                            <p className="font-black text-sm text-slate-900">
                                {record.summary?.totalObtained ?? 0} /{" "}
                                {record.summary?.totalObtainable ?? 0}
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                            <span className="text-[10px] font-bold uppercase text-slate-500">Term Average</span>
                            <p className="font-black text-sm text-slate-900">
                                {Number(record.summary?.percentage ?? 0).toFixed(1)}%
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                            <span className="text-[10px] font-bold uppercase text-slate-500">Overall Grade</span>
                            <p className="font-black text-sm text-slate-900">
                                {isThirdTerm
                                    ? record.summary?.annualGrade || record.summary?.grade
                                    : record.summary?.grade}
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                            <span className="text-[10px] font-bold uppercase text-slate-500">Class Position</span>
                            <p className="font-black text-sm text-slate-900">
                                {showRanking
                                    ? `${formatOrdinal(record.summary?.classPosition)} of ${record.summary?.classSize ?? 0}`
                                    : "Hidden"}
                            </p>
                        </div>
                        {isThirdTerm ? (
                            <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                <span className="text-[10px] font-bold uppercase text-slate-500">
                                    Annual Avg / Status
                                </span>
                                <p className="font-black text-sm text-slate-900">
                                    {Number(record.summary?.annualAverage ?? 0).toFixed(1)}% ·{" "}
                                    <span
                                        className={
                                            record.summary?.isPromoted
                                                ? "text-emerald-700"
                                                : "text-rose-700"
                                        }
                                    >
                                        {record.summary?.isPromoted ? "PROMOTED" : "RETAINED"}
                                    </span>
                                </p>
                            </div>
                        ) : (
                            <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                <span className="text-[10px] font-bold uppercase text-slate-500">Subjects</span>
                                <p className="font-black text-sm text-slate-900">
                                    {(record.subjectScores || []).length}
                                </p>
                            </div>
                        )}
                    </div>

                    {isThirdTerm && (
                        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 flex flex-wrap gap-4 text-[11px] font-semibold text-blue-900">
                            <span>
                                1st Term Avg:{" "}
                                <strong>
                                    {record.summary?.firstTermAverage !== null &&
                                        record.summary?.firstTermAverage !== undefined
                                        ? `${Number(record.summary.firstTermAverage).toFixed(1)}%`
                                        : "—"}
                                </strong>
                            </span>
                            <span>
                                2nd Term Avg:{" "}
                                <strong>
                                    {record.summary?.secondTermAverage !== null &&
                                        record.summary?.secondTermAverage !== undefined
                                        ? `${Number(record.summary.secondTermAverage).toFixed(1)}%`
                                        : "—"}
                                </strong>
                            </span>
                            <span>
                                3rd Term Avg:{" "}
                                <strong>
                                    {Number(
                                        record.summary?.thirdTermAverage ??
                                        record.summary?.percentage ??
                                        0
                                    ).toFixed(1)}
                                    %
                                </strong>
                            </span>
                            <span>
                                Cumulative Annual:{" "}
                                <strong>
                                    {Number(record.summary?.annualAverage ?? 0).toFixed(1)}%
                                </strong>
                            </span>
                        </div>
                    )}

                    {/* Subject Scores Table */}
                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                        <table className="w-full text-[11px] text-left">
                            <thead
                                className="text-white uppercase text-[9px] font-bold"
                                style={{ backgroundColor: primaryColor }}
                            >
                                <tr>
                                    <th className="p-2">Subject</th>
                                    <th className="p-2 text-center">CA</th>
                                    <th className="p-2 text-center">Exam</th>
                                    <th className="p-2 text-center">Total</th>
                                    {isThirdTerm && (
                                        <>
                                            <th className="p-2 text-center">1st</th>
                                            <th className="p-2 text-center">2nd</th>
                                            <th className="p-2 text-center">Cum Avg</th>
                                        </>
                                    )}
                                    <th className="p-2 text-center">Cls Avg</th>
                                    <th className="p-2 text-center">Grade</th>
                                    <th className="p-2">Remark</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {(record.subjectScores || []).map((sc: any) => (
                                    <tr key={sc.subjectId} className="even:bg-slate-50/70">
                                        <td className="p-1.5 font-bold text-slate-900">
                                            {sc.subjectName}
                                        </td>
                                        <td className="p-1.5 text-center">{sc.ca ?? "—"}</td>
                                        <td className="p-1.5 text-center">{sc.exam ?? "—"}</td>
                                        <td className="p-1.5 text-center font-black">{sc.total ?? "—"}</td>
                                        {isThirdTerm && (
                                            <>
                                                <td className="p-1.5 text-center">
                                                    {sc.firstTermTotal ?? "—"}
                                                </td>
                                                <td className="p-1.5 text-center">
                                                    {sc.secondTermTotal ?? "—"}
                                                </td>
                                                <td className="p-1.5 text-center font-bold">
                                                    {sc.cumulativeAverage !== null &&
                                                        sc.cumulativeAverage !== undefined
                                                        ? Number(sc.cumulativeAverage).toFixed(1)
                                                        : "—"}
                                                </td>
                                            </>
                                        )}
                                        <td className="p-1.5 text-center text-slate-600">
                                            {sc.classAvg !== null && sc.classAvg !== undefined
                                                ? Number(sc.classAvg).toFixed(1)
                                                : "—"}
                                        </td>
                                        <td className="p-1.5 text-center font-black">
                                            {isThirdTerm ? sc.cumulativeGrade || sc.grade : sc.grade}
                                        </td>
                                        <td className="p-1.5 text-slate-700">
                                            {isThirdTerm ? sc.cumulativeRemark || sc.remark : sc.remark}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Behavioural Traits */}
                    <div className="grid sm:grid-cols-2 gap-3 text-[11px]">
                        <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                            <p className="text-[10px] font-black uppercase text-slate-500">
                                Affective Domain
                            </p>
                            {AFFECTIVE_LABELS.map((item) => (
                                <div key={item.key} className="flex justify-between">
                                    <span className="text-slate-600">{item.label}</span>
                                    <strong>{record.affective?.[item.key] ?? "—"} / 5</strong>
                                </div>
                            ))}
                        </div>
                        <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                            <p className="text-[10px] font-black uppercase text-slate-500">
                                Psychomotor Skills
                            </p>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                                {PSYCHOMOTOR_LABELS.map((item) => (
                                    <div key={item.key} className="flex justify-between">
                                        <span className="text-slate-600">{item.label}</span>
                                        <strong>{record.psychomotor?.[item.key] ?? "—"}</strong>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Comments & Grading Key */}
                    <div className="rounded-lg border border-slate-200 p-3 space-y-2 text-[11px]">
                        <p>
                            <span className="font-bold text-slate-600">Class Teacher&apos;s Remark:</span>{" "}
                            {record.teacherComment || "No teacher comment entered yet."}
                        </p>
                        {(record.managementComments || []).map((mc: any, i: number) => (
                            <div
                                key={i}
                                className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100"
                            >
                                <p>
                                    <span className="font-bold text-slate-600">{mc.name}:</span>{" "}
                                    {mc.content || "—"}
                                </p>
                                {mc.signatureUrl && (
                                    <img
                                        src={resolvePortalAssetUrl(mc.signatureUrl)!}
                                        alt={mc.commenterName || mc.name}
                                        className="h-7 object-contain shrink-0"
                                    />
                                )}
                            </div>
                        ))}
                        {(sheetPayload?.gradingRules || []).length > 0 && (
                            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                                <span className="font-bold text-slate-500 mr-1">Grading Key:</span>
                                {sheetPayload.gradingRules.map((r: any, idx: number) => (
                                    <span
                                        key={idx}
                                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold"
                                    >
                                        {r.grade}: {r.minScore}–{r.maxScore}% ({r.remark})
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

