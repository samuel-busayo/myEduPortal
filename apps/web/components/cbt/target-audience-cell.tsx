"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, ChevronRight, Layers, Search, SlidersHorizontal, Users } from "lucide-react";
import {
    resolveAssessmentTargetArms,
    type TargetAudienceArmOption,
} from "@/lib/cbt-category";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export type { TargetAudienceArmOption };
export { resolveAssessmentTargetArms };

export interface TargetAudienceCellProps {
    assessmentTitle: string;
    subjectName: string;
    category?: "CBT" | "CBP" | "CBE" | string;
    classNameLabel: string;
    arms?: TargetAudienceArmOption[];
    targetArmIds?: string[];
    singleArmName?: string | null;
    explicitTargetArmsLabel?: string | null;
    enrolledCount?: number;
    submissionsCount?: number;
    manageHref?: string;
    resultsHref?: string;
}

/**
 * Assessment Hub counterpart to SubjectAllocationsCell in the Teacher Directory:
 * collapses crowded multi-arm class lists into crisp interactive chips with a
 * searchable breakdown modal on click.
 */
export function TargetAudienceCell({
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
    manageHref,
    resultsHref,
}: TargetAudienceCellProps) {
    const [open, setOpen] = useState(false);
    const [armSearch, setArmSearch] = useState("");

    const resolved = useMemo(
        () =>
            resolveAssessmentTargetArms({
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
            <div className="space-y-1 max-w-[260px]">
                <span className="text-sm font-semibold text-slate-900 block truncate" title={subjectName}>
                    {subjectName || "General Subject"}
                </span>
                <button
                    type="button"
                    onClick={() => {
                        setArmSearch("");
                        setOpen(true);
                    }}
                    title={`${classNameLabel} (${resolved.armNames.length > 0 ? resolved.armNames.join(", ") : resolved.inlineText}) — Click to inspect target arms`}
                    className="group/target inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/90 bg-indigo-50/75 hover:bg-indigo-100/80 hover:border-indigo-300 px-2.5 py-1 text-left transition-colors cursor-pointer max-w-full"
                >
                    <span className="text-[11px] font-bold text-indigo-950 shrink-0">
                        {classNameLabel || "All Classes"}
                    </span>
                    {resolved.countLabel && (
                        <span className="px-1.5 py-0.2 rounded bg-white/90 border border-indigo-200/80 text-[10px] font-extrabold text-indigo-700 tabular-nums shrink-0">
                            {resolved.countLabel}
                        </span>
                    )}
                    <span className="text-[11px] font-medium text-indigo-700/90 truncate max-w-[140px]">
                        {resolved.inlineText}
                    </span>
                    <ChevronRight className="h-3 w-3 text-indigo-400 group-hover/target:text-indigo-700 shrink-0 transition-transform group-hover/target:translate-x-0.5" />
                </button>
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-lg max-h-[85dvh] flex flex-col overflow-hidden rounded-2xl p-0 border-slate-200 bg-white">
                    <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-100 bg-slate-50/70 shrink-0 text-left">
                        <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                                <Layers className="h-3 w-3" />
                                Assessment Target Audience
                            </span>
                            {category && (
                                <span className="text-[11px] font-bold text-slate-600 px-2 py-0.5 rounded-md bg-white border border-slate-200">
                                    {category}
                                </span>
                            )}
                        </div>
                        <DialogTitle className="text-lg font-extrabold text-slate-900 pt-1">
                            {assessmentTitle}
                        </DialogTitle>
                        <DialogDescription className="text-xs font-medium text-slate-500">
                            {subjectName} · {classNameLabel}
                        </DialogDescription>
                    </DialogHeader>

                    {(typeof enrolledCount === "number" || typeof submissionsCount === "number") && (
                        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
                            {typeof enrolledCount === "number" && enrolledCount > 0 && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
                                    <Users className="h-3.5 w-3.5 text-slate-500" />
                                    {enrolledCount} Class Students
                                </span>
                            )}
                            {typeof submissionsCount === "number" && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                                    <BarChart3 className="h-3.5 w-3.5" />
                                    {submissionsCount} Submission{submissionsCount === 1 ? "" : "s"}
                                </span>
                            )}
                        </div>
                    )}

                    {resolved.armNames.length > 6 && (
                        <div className="px-6 py-3 border-b border-slate-100 bg-white shrink-0">
                            <div className="relative">
                                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <Input
                                    value={armSearch}
                                    onChange={(e) => setArmSearch(e.target.value)}
                                    placeholder="Filter class arms..."
                                    className="h-9 pl-9 text-xs bg-slate-50 border-slate-200 rounded-xl"
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto p-6">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                            <div className="px-4 py-2.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2">
                                <span className="font-bold text-sm text-slate-900">
                                    {classNameLabel}
                                </span>
                                <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full tabular-nums">
                                    {resolved.isAllArms
                                        ? "All Arms Included"
                                        : `${resolved.armNames.length || targetArmIds?.length || 0} ${(resolved.armNames.length || targetArmIds?.length || 0) === 1 ? "Arm" : "Arms"}`}
                                </span>
                            </div>
                            <div className="p-4 flex flex-wrap gap-2">
                                {resolved.isAllArms ? (
                                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        Whole Class · All Enrolled Arms
                                    </span>
                                ) : filteredArms.length > 0 ? (
                                    filteredArms.map((arm) => (
                                        <span
                                            key={arm}
                                            className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold bg-white text-slate-800 border border-slate-200 shadow-2xs"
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

                    <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setOpen(false)}
                            className="rounded-xl text-xs font-bold"
                        >
                            Close
                        </Button>
                        <div className="flex items-center gap-2">
                            {resultsHref && (
                                <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="rounded-xl text-xs font-bold"
                                >
                                    <Link href={resultsHref} onClick={() => setOpen(false)}>
                                        <BarChart3 className="h-3.5 w-3.5 mr-1.5" />
                                        Results
                                    </Link>
                                </Button>
                            )}
                            {manageHref && (
                                <Button
                                    asChild
                                    size="sm"
                                    className="rounded-xl bg-primary text-white hover:bg-primary/90 text-xs font-bold"
                                >
                                    <Link href={manageHref} onClick={() => setOpen(false)}>
                                        <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" />
                                        Manage Paper
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
