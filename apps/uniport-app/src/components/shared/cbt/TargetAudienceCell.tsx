import { useMemo, useState } from "react";
import { BarChart3, ChevronRight, Layers, Search, SlidersHorizontal, Users, X } from "lucide-react";
import {
    resolveUniPortTargetArms,
    type UniPortTargetAudienceArmOption,
} from "../../../lib/cbtUtils";

export type { UniPortTargetAudienceArmOption };
export { resolveUniPortTargetArms };

export interface UniPortTargetAudienceCellProps {
    assessmentTitle: string;
    subjectName: string;
    category?: "CBT" | "CBP" | "CBE" | string;
    classNameLabel: string;
    arms?: UniPortTargetAudienceArmOption[];
    targetArmIds?: string[];
    singleArmName?: string | null;
    explicitTargetArmsLabel?: string | null;
    enrolledCount?: number;
    submissionsCount?: number;
    onManage?: () => void;
    onViewResults?: () => void;
}

/**
 * Assessment Hub counterpart to UniPortSubjectAllocationsCell in the Teacher Directory:
 * summarizes target class & arms cleanly and opens a searchable breakdown modal on click.
 */
export function UniPortTargetAudienceCell({
    assessmentTitle,
    subjectName,
    category,
    classNameLabel,
    arms,
    targetArmIds,
    singleArmName,
    explicitTargetArmsLabel,
    enrolledCount,
    submissionsCount,
    onManage,
    onViewResults,
}: UniPortTargetAudienceCellProps) {
    const [open, setOpen] = useState(false);
    const [armSearch, setArmSearch] = useState("");

    const resolved = useMemo(
        () =>
            resolveUniPortTargetArms({
                arms,
                targetArmIds,
                singleArmName,
                explicitTargetArmsLabel,
            }),
        [arms, explicitTargetArmsLabel, singleArmName, targetArmIds]
    );

    const filteredArms = useMemo(() => {
        const q = armSearch.trim().toLowerCase();
        if (!q) return resolved.armNames;
        return resolved.armNames.filter((arm) => arm.toLowerCase().includes(q));
    }, [armSearch, resolved.armNames]);

    return (
        <>
            <div className="space-y-1 max-w-[230px]">
                <p
                    className="font-bold text-slate-900 dark:text-slate-100 truncate"
                    title={subjectName}
                >
                    {subjectName || "General Subject"}
                </p>
                <button
                    type="button"
                    onClick={() => {
                        setArmSearch("");
                        setOpen(true);
                    }}
                    title={`${classNameLabel} (${resolved.armNames.length > 0 ? resolved.armNames.join(", ") : resolved.inlineText}) — Tap to inspect target arms`}
                    className="group/target inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/90 dark:border-indigo-700/80 bg-indigo-50/75 dark:bg-indigo-950/50 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 px-2 py-1 text-left transition-colors cursor-pointer max-w-full"
                >
                    <span className="text-[11px] font-bold text-indigo-950 dark:text-indigo-200 shrink-0">
                        {classNameLabel || "All Classes"}
                    </span>
                    {resolved.countLabel && (
                        <span className="px-1.5 py-0.2 rounded bg-white/90 dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-700 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                            {resolved.countLabel}
                        </span>
                    )}
                    <span className="text-[10px] font-medium text-indigo-700/90 dark:text-indigo-300/90 truncate max-w-[120px]">
                        {resolved.inlineText}
                    </span>
                    <ChevronRight className="h-3 w-3 text-indigo-400 group-hover/target:text-indigo-700 shrink-0 transition-transform group-hover/target:translate-x-0.5" />
                </button>
            </div>

            {open && (
                <div
                    className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setOpen(false)}
                >
                    <div
                        className="w-full max-w-lg max-h-[85vh] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b1224] shadow-2xl flex flex-col overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-start justify-between gap-3 shrink-0">
                            <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                        <Layers className="h-3 w-3" />
                                        Assessment Target Audience
                                    </span>
                                    {category && (
                                        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                            {category}
                                        </span>
                                    )}
                                </div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                                    {assessmentTitle}
                                </h3>
                                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    {subjectName} · {classNameLabel}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {(typeof enrolledCount === "number" || typeof submissionsCount === "number") && (
                            <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                {typeof enrolledCount === "number" && enrolledCount > 0 && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                        <Users className="w-3.5 h-3.5 text-slate-500" />
                                        {enrolledCount} Class Students
                                    </span>
                                )}
                                {typeof submissionsCount === "number" && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                                        <BarChart3 className="w-3.5 h-3.5" />
                                        {submissionsCount} Submission{submissionsCount === 1 ? "" : "s"}
                                    </span>
                                )}
                            </div>
                        )}

                        {resolved.armNames.length > 6 && (
                            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={armSearch}
                                        onChange={(e) => setArmSearch(e.target.value)}
                                        placeholder="Filter class arms..."
                                        className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex-1 overflow-y-auto p-5">
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 overflow-hidden">
                                <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                                    <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                                        {classNameLabel}
                                    </span>
                                    <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2.5 py-0.5 rounded-full tabular-nums">
                                        {resolved.isAllArms
                                            ? "All Arms Included"
                                            : `${resolved.armNames.length || targetArmIds?.length || 0} ${(resolved.armNames.length || targetArmIds?.length || 0) === 1 ? "Arm" : "Arms"}`}
                                    </span>
                                </div>
                                <div className="p-4 flex flex-wrap gap-2">
                                    {resolved.isAllArms ? (
                                        <span className="inline-flex items-center px-3 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                            Whole Class · All Enrolled Arms
                                        </span>
                                    ) : filteredArms.length > 0 ? (
                                        filteredArms.map((arm) => (
                                            <span
                                                key={arm}
                                                className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                                            >
                                                {arm}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-xs text-slate-500 italic">
                                            {armSearch.trim()
                                                ? "No matching class arm found."
                                                : `${targetArmIds?.length || 0} selected class arm(s).`}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
                            >
                                Close
                            </button>
                            <div className="flex items-center gap-2">
                                {onViewResults && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOpen(false);
                                            onViewResults();
                                        }}
                                        className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                                    >
                                        <BarChart3 className="w-3.5 h-3.5" />
                                        Results
                                    </button>
                                )}
                                {onManage && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOpen(false);
                                            onManage();
                                        }}
                                        className="px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95"
                                    >
                                        <SlidersHorizontal className="w-3.5 h-3.5" />
                                        Manage Paper
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
