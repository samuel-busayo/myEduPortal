"use client";

import { useState, useTransition } from "react";
import { approveSubmission, reopenSubmission } from "@/app/actions/scores";
import { approveMockSubmission, reopenMockSubmission } from "@/app/actions/mock-scores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

export interface SubmissionRecord {
    id: string;
    isMock: boolean;
    typeLabel: string;
    status: string;
    submittedAt: string;
    updatedAt: string;
    subject: { id: string; name: string };
    class: { id: string; name: string };
    classArm: { id: string; name: string } | null;
    session: { id: string; name: string } | null;
    term: { id: string; name: string } | null;
    teacherName: string;
    teacherEmail: string | null;
}

function getInitials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("");
}

export function SubmissionList({
    submissions,
    isApproved = false,
}: {
    submissions: SubmissionRecord[];
    isApproved?: boolean;
}) {
    const [isPending, startTransition] = useTransition();
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [isBulkProcessing, setIsBulkProcessing] = useState(false);

    // Filter state
    const [searchQuery, setSearchQuery] = useState("");
    const [categoryFilter, setCategoryFilter] = useState<"ALL" | "TERM" | "MOCK">("ALL");
    const [periodFilter, setPeriodFilter] = useState("all");
    const [classFilter, setClassFilter] = useState("all");
    const [armFilter, setArmFilter] = useState("all");
    const [subjectFilter, setSubjectFilter] = useState("all");

    // Multi-select state for Pending queue
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // Confirmation dialog state for Reopen / Bulk Approve
    const [reopenTarget, setReopenTarget] = useState<SubmissionRecord | null>(null);
    const [confirmBulkApprove, setConfirmBulkApprove] = useState<"SELECTED" | "ALL_FILTERED" | null>(null);

    // Derive filter options
    const classes = Array.from(new Set(submissions.map((s) => s.class.id)))
        .map((id) => {
            const sub = submissions.find((s) => s.class.id === id)!;
            return { id, name: sub.class.name };
        })
        .sort((a, b) => a.name.localeCompare(b.name));

    const armsSource =
        classFilter === "all"
            ? submissions
            : submissions.filter((s) => s.class.id === classFilter);

    const arms = Array.from(
        new Set(armsSource.filter((s) => s.classArm).map((s) => s.classArm!.id))
    )
        .map((id) => {
            const sub = armsSource.find((s) => s.classArm?.id === id)!;
            return { id, name: sub.classArm!.name };
        })
        .sort((a, b) => a.name.localeCompare(b.name));

    const subjects = Array.from(new Set(submissions.map((s) => s.subject.id)))
        .map((id) => {
            const sub = submissions.find((s) => s.subject.id === id)!;
            return { id, name: sub.subject.name };
        })
        .sort((a, b) => a.name.localeCompare(b.name));

    const periods = Array.from(
        new Set(
            submissions
                .filter((s) => s.session && s.term)
                .map((s) => `${s.session!.id}::${s.term!.id}`)
        )
    ).map((key) => {
        const [sId, tId] = key.split("::");
        const sub = submissions.find(
            (s) => s.session?.id === sId && s.term?.id === tId
        )!;
        return {
            key,
            label: `${sub.session!.name} · ${sub.term!.name}`,
        };
    });

    const filteredSubmissions = submissions.filter((sub) => {
        if (categoryFilter === "TERM" && sub.isMock) return false;
        if (categoryFilter === "MOCK" && !sub.isMock) return false;

        if (periodFilter !== "all") {
            const subKey =
                sub.session && sub.term ? `${sub.session.id}::${sub.term.id}` : "";
            if (subKey !== periodFilter) return false;
        }

        if (classFilter !== "all" && sub.class.id !== classFilter) return false;
        if (armFilter !== "all" && sub.classArm?.id !== armFilter) return false;
        if (subjectFilter !== "all" && sub.subject.id !== subjectFilter) return false;

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            const haystack = [
                sub.subject.name,
                sub.class.name,
                sub.classArm?.name || "",
                sub.teacherName,
                sub.typeLabel,
            ]
                .join(" ")
                .toLowerCase();
            if (!haystack.includes(q)) return false;
        }

        return true;
    });

    const hasActiveFilters =
        searchQuery.trim() !== "" ||
        categoryFilter !== "ALL" ||
        periodFilter !== "all" ||
        classFilter !== "all" ||
        armFilter !== "all" ||
        subjectFilter !== "all";

    const resetFilters = () => {
        setSearchQuery("");
        setCategoryFilter("ALL");
        setPeriodFilter("all");
        setClassFilter("all");
        setArmFilter("all");
        setSubjectFilter("all");
    };

    const visibleSelectedIds = selectedIds.filter((id) =>
        filteredSubmissions.some((s) => s.id === id)
    );
    const allVisibleSelected =
        filteredSubmissions.length > 0 &&
        visibleSelectedIds.length === filteredSubmissions.length;

    const toggleSelectAllVisible = (checked: boolean) => {
        if (checked) {
            setSelectedIds(filteredSubmissions.map((s) => s.id));
        } else {
            const visibleSet = new Set(filteredSubmissions.map((s) => s.id));
            setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
        }
    };

    const toggleSelectRow = (id: string, checked: boolean) => {
        setSelectedIds((prev) =>
            checked ? [...prev, id] : prev.filter((item) => item !== id)
        );
    };

    const handleApproveSingle = (sub: SubmissionRecord) => {
        setProcessingId(sub.id);
        startTransition(async () => {
            const result = sub.isMock
                ? await approveMockSubmission(sub.id)
                : await approveSubmission(sub.id);

            if ((result as any).success) {
                toast.success(
                    `Approved ${sub.subject.name} (${sub.class.name}${
                        sub.classArm ? ` ${sub.classArm.name}` : ""
                    }).`
                );
                setSelectedIds((prev) => prev.filter((id) => id !== sub.id));
            } else {
                toast.error((result as any).error || "Failed to approve submission.");
            }
            setProcessingId(null);
        });
    };

    const executeBulkApprove = () => {
        if (!confirmBulkApprove) return;
        const targets =
            confirmBulkApprove === "SELECTED"
                ? filteredSubmissions.filter((s) => visibleSelectedIds.includes(s.id))
                : filteredSubmissions;

        if (!targets.length) {
            setConfirmBulkApprove(null);
            return;
        }

        setIsBulkProcessing(true);
        setConfirmBulkApprove(null);

        startTransition(async () => {
            let successCount = 0;
            let errorCount = 0;

            for (const sub of targets) {
                const res = sub.isMock
                    ? await approveMockSubmission(sub.id)
                    : await approveSubmission(sub.id);
                if ((res as any).success) successCount++;
                else errorCount++;
            }

            if (successCount > 0) {
                toast.success(
                    `Approved ${successCount} score submission${
                        successCount === 1 ? "" : "s"
                    }.`
                );
                setSelectedIds([]);
            }
            if (errorCount > 0) {
                toast.error(`Failed to approve ${errorCount} submission(s).`);
            }
            setIsBulkProcessing(false);
        });
    };

    const executeReopen = () => {
        if (!reopenTarget) return;
        const target = reopenTarget;
        setProcessingId(target.id);
        setReopenTarget(null);

        startTransition(async () => {
            const result = target.isMock
                ? await reopenMockSubmission(target.id)
                : await reopenSubmission(target.id);

            if ((result as any).success) {
                toast.success(
                    `Returned ${target.subject.name} (${target.class.name}) to Draft for teacher editing.`
                );
            } else {
                toast.error(
                    (result as any).error || "Failed to return submission to draft."
                );
            }
            setProcessingId(null);
        });
    };

    const selectClassName =
        "h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors";

    if (submissions.length === 0) {
        return (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
                <h3 className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                    {isApproved
                        ? "No Approved Score Sheets Yet"
                        : "No Pending Score Submissions"}
                </h3>
                <p className="text-sm font-medium text-slate-600 mt-1.5 max-w-md mx-auto">
                    {isApproved
                        ? "Approved termly and mock result sheets will appear in this register once verified."
                        : "All submitted score sheets have been reviewed. New teacher submissions will appear here automatically."}
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Filter & Bulk Action Toolbar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                        <Input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search subject, teacher, or class..."
                            className="h-10 sm:max-w-xs rounded-xl border-slate-200 text-sm font-semibold text-slate-900 placeholder:text-slate-600 focus-visible:ring-primary/20 focus-visible:border-primary"
                        />

                        <div className="inline-flex items-center bg-primary/[0.06] border border-primary/15 p-1 rounded-xl self-start flex-wrap">
                            {(
                                [
                                    { id: "ALL", label: "All Sheets" },
                                    { id: "TERM", label: "Term Results" },
                                    { id: "MOCK", label: "Mock Exams" },
                                ] as const
                            ).map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setCategoryFilter(opt.id)}
                                    className={cn(
                                        "px-3.5 h-9 rounded-lg text-sm transition-all",
                                        categoryFilter === opt.id
                                            ? "bg-primary text-white font-bold shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80 font-semibold"
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {!isApproved && filteredSubmissions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            {visibleSelectedIds.length > 0 && (
                                <Button
                                    type="button"
                                    disabled={isPending || isBulkProcessing}
                                    onClick={() => setConfirmBulkApprove("SELECTED")}
                                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
                                >
                                    {isBulkProcessing && (
                                        <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                                    )}
                                    Approve Selected ({visibleSelectedIds.length})
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant={visibleSelectedIds.length > 0 ? "outline" : "default"}
                                disabled={isPending || isBulkProcessing}
                                onClick={() => setConfirmBulkApprove("ALL_FILTERED")}
                                className={cn(
                                    "h-10 rounded-xl text-sm font-bold",
                                    visibleSelectedIds.length === 0
                                        ? "bg-primary hover:bg-primary/90 text-white px-5 shadow-sm"
                                        : "bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 px-4"
                                )}
                            >
                                {isBulkProcessing && (
                                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                                )}
                                Approve All Shown ({filteredSubmissions.length})
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
                    <select
                        value={periodFilter}
                        onChange={(e) => setPeriodFilter(e.target.value)}
                        className={selectClassName}
                    >
                        <option value="all">All Academic Periods</option>
                        {periods.map((p) => (
                            <option key={p.key} value={p.key}>
                                {p.label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={classFilter}
                        onChange={(e) => {
                            setClassFilter(e.target.value);
                            setArmFilter("all");
                        }}
                        className={selectClassName}
                    >
                        <option value="all">All Classes ({classes.length})</option>
                        {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={armFilter}
                        onChange={(e) => setArmFilter(e.target.value)}
                        disabled={arms.length === 0}
                        className={cn(selectClassName, "disabled:bg-slate-50 disabled:text-slate-500")}
                    >
                        <option value="all">All Class Arms</option>
                        {arms.map((a) => (
                            <option key={a.id} value={a.id}>
                                Arm {a.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={subjectFilter}
                        onChange={(e) => setSubjectFilter(e.target.value)}
                        className={selectClassName}
                    >
                        <option value="all">All Subjects ({subjects.length})</option>
                        {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>

                    <div className="flex items-center justify-between sm:justify-end gap-3 px-1">
                        <span className="text-sm font-semibold text-slate-700">
                            Showing <strong className="font-black text-slate-900">{filteredSubmissions.length}</strong> of {submissions.length}
                        </span>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="text-sm font-bold text-primary hover:underline underline-offset-2"
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Structured Submissions Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-primary/[0.05] border-b border-primary/15 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                {!isApproved && (
                                    <th className="py-3.5 pl-5 pr-2 w-10">
                                        <Checkbox
                                            checked={allVisibleSelected}
                                            onChange={(e) =>
                                                toggleSelectAllVisible(e.target.checked)
                                            }
                                            aria-label="Select all visible submissions"
                                            className="accent-primary"
                                        />
                                    </th>
                                )}
                                <th className="py-3.5 px-5">Subject &amp; Class Cohort</th>
                                <th className="py-3.5 px-4">Category</th>
                                <th className="py-3.5 px-4">Academic Period</th>
                                <th className="py-3.5 px-4">Submitted By</th>
                                <th className="py-3.5 px-4">
                                    {isApproved ? "Approved" : "Submitted"}
                                </th>
                                <th className="py-3.5 px-5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                            {filteredSubmissions.length > 0 ? (
                                filteredSubmissions.map((sub) => {
                                    const isRowBusy =
                                        (isPending && processingId === sub.id) ||
                                        isBulkProcessing;
                                    const isChecked = visibleSelectedIds.includes(sub.id);

                                    return (
                                        <tr
                                            key={sub.id}
                                            className={cn(
                                                "hover:bg-primary/[0.03] transition-colors",
                                                isChecked && "bg-primary/[0.05]"
                                            )}
                                        >
                                            {!isApproved && (
                                                <td className="py-4 pl-5 pr-2 align-middle">
                                                    <Checkbox
                                                        checked={isChecked}
                                                        onChange={(e) =>
                                                            toggleSelectRow(
                                                                sub.id,
                                                                e.target.checked
                                                            )
                                                        }
                                                        aria-label={`Select ${sub.subject.name}`}
                                                        className="accent-primary"
                                                    />
                                                </td>
                                            )}

                                            <td className="py-4 px-5 align-middle">
                                                <div className="flex flex-col gap-1.5">
                                                    <span className="text-sm sm:text-[15px] font-bold text-slate-900">
                                                        {sub.subject.name}
                                                    </span>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                                            {sub.class.name}
                                                        </span>
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
                                                            {sub.classArm
                                                                ? `Arm ${sub.classArm.name}`
                                                                : "All Arms"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-4 px-4 align-middle">
                                                <span
                                                    className={cn(
                                                        "inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border",
                                                        sub.isMock
                                                            ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                                            : "bg-primary/10 text-primary border border-primary/20"
                                                    )}
                                                >
                                                    {sub.typeLabel}
                                                </span>
                                            </td>

                                            <td className="py-4 px-4 align-middle">
                                                {sub.session && sub.term ? (
                                                    <div className="space-y-0.5">
                                                        <p className="text-sm font-bold text-slate-900">
                                                            {sub.term.name}
                                                        </p>
                                                        <p className="text-xs sm:text-sm font-semibold text-slate-700">
                                                            {sub.session.name}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <span className="text-sm font-semibold text-slate-600">—</span>
                                                )}
                                            </td>

                                            <td className="py-4 px-4 align-middle">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                                                        {getInitials(sub.teacherName)}
                                                    </div>
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                                                            {sub.teacherName}
                                                        </span>
                                                        {sub.teacherEmail && (
                                                            <span className="text-xs sm:text-sm font-medium text-slate-600 truncate max-w-[200px]">
                                                                {sub.teacherEmail}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-4 px-4 align-middle text-xs sm:text-sm font-semibold text-slate-700 whitespace-nowrap">
                                                {formatDistanceToNow(
                                                    new Date(
                                                        isApproved
                                                            ? sub.updatedAt
                                                            : sub.submittedAt
                                                    ),
                                                    { addSuffix: true }
                                                )}
                                            </td>

                                            <td className="py-4 px-5 align-middle text-right">
                                                <div className="inline-flex items-center justify-end gap-2">
                                                    {!isApproved ? (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                disabled={isRowBusy}
                                                                onClick={() =>
                                                                    setReopenTarget(sub)
                                                                }
                                                                className="h-9 px-3.5 rounded-xl bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 text-xs sm:text-sm font-bold"
                                                            >
                                                                Return to Draft
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                disabled={isRowBusy}
                                                                onClick={() =>
                                                                    handleApproveSingle(sub)
                                                                }
                                                                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm"
                                                            >
                                                                {isRowBusy && (
                                                                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                                                )}
                                                                Approve
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                                Approved
                                                            </span>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                disabled={isRowBusy}
                                                                onClick={() =>
                                                                    setReopenTarget(sub)
                                                                }
                                                                className="h-9 px-3.5 rounded-xl bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 text-xs sm:text-sm font-bold"
                                                            >
                                                                {isRowBusy ? (
                                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                ) : (
                                                                    "Reopen to Draft"
                                                                )}
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td
                                        colSpan={isApproved ? 6 : 7}
                                        className="py-12 px-6 text-center text-sm font-medium text-slate-600"
                                    >
                                        No score submissions match your active filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Bulk Approve Confirmation Dialog */}
            <Dialog
                open={confirmBulkApprove !== null}
                onOpenChange={(open) => !open && setConfirmBulkApprove(null)}
            >
                <DialogContent className="sm:max-w-md rounded-2xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                            Confirm Bulk Score Approval
                        </DialogTitle>
                        <DialogDescription className="text-sm font-medium text-slate-700 pt-1.5 leading-relaxed">
                            You are about to approve{" "}
                            <strong className="font-bold text-slate-900">
                                {confirmBulkApprove === "SELECTED"
                                    ? visibleSelectedIds.length
                                    : filteredSubmissions.length}{" "}
                                score submission(s)
                            </strong>
                            . Approved termly scores will immediately reflect on the Master Broadsheet and student report cards.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex items-center justify-end gap-2.5 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmBulkApprove(null)}
                            className="h-10 px-4 rounded-xl bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 text-sm font-bold"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={executeBulkApprove}
                            className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
                        >
                            Confirm &amp; Approve
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Return / Reopen to Draft Confirmation Dialog */}
            <Dialog
                open={reopenTarget !== null}
                onOpenChange={(open) => !open && setReopenTarget(null)}
            >
                <DialogContent className="sm:max-w-md rounded-2xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                            Return Score Sheet to Draft?
                        </DialogTitle>
                        <DialogDescription className="text-sm font-medium text-slate-700 pt-1.5 leading-relaxed">
                            Returning{" "}
                            <strong className="font-bold text-slate-900">
                                {reopenTarget?.subject.name} ({reopenTarget?.class.name}
                                {reopenTarget?.classArm ? ` ${reopenTarget.classArm.name}` : ""})
                            </strong>{" "}
                            to Draft unlocks the score sheet for{" "}
                            <strong className="font-bold text-slate-900">
                                {reopenTarget?.teacherName}
                            </strong>{" "}
                            to edit and resubmit. Until re-approved, it will appear as pending on broadsheets.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex items-center justify-end gap-2.5 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReopenTarget(null)}
                            className="h-10 px-4 rounded-xl bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 text-sm font-bold"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={executeReopen}
                            className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-white text-sm font-bold shadow-sm"
                        >
                            Return to Draft
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
