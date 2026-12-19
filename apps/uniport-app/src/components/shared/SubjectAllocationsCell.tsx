import { useMemo, useState } from "react";
import { BookOpen, ChevronRight, Layers, Search, SlidersHorizontal, X } from "lucide-react";
import {
    buildStructuredSubjectAllocations,
    type StructuredSubjectAllocation,
    type SubjectClassGroup,
} from "../../lib/staffUtils";

export function UniPortSubjectAllocationsMatrix({
    allocations,
    filterQuery = "",
}: {
    allocations: StructuredSubjectAllocation[];
    filterQuery?: string;
}) {
    const q = filterQuery.trim().toLowerCase();

    const filtered = useMemo(() => {
        if (!q) return allocations;
        return allocations
            .map((sub) => {
                if (sub.subjectName.toLowerCase().includes(q)) return sub;
                const matchingClasses = sub.classGroups
                    .map((cg) => {
                        if (cg.className.toLowerCase().includes(q)) return cg;
                        const matchingArms = cg.arms.filter((a) =>
                            a.toLowerCase().includes(q)
                        );
                        if (matchingArms.length === 0) return null;
                        return {
                            ...cg,
                            arms: matchingArms,
                            placementCount: matchingArms.length,
                        };
                    })
                    .filter(Boolean) as SubjectClassGroup[];

                if (matchingClasses.length === 0) return null;
                return {
                    ...sub,
                    classGroups: matchingClasses,
                    totalPlacements: matchingClasses.reduce(
                        (acc, cg) => acc + cg.placementCount,
                        0
                    ),
                };
            })
            .filter(Boolean) as StructuredSubjectAllocation[];
    }, [allocations, q]);

    if (filtered.length === 0) {
        return (
            <p className="text-xs italic text-slate-400 py-4 text-center">
                No matching subject or class allocations found.
            </p>
        );
    }

    return (
        <div className="space-y-3">
            {filtered.map((sub) => (
                <div
                    key={sub.subjectName}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 overflow-hidden"
                >
                    <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="h-6 w-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center shrink-0">
                                <BookOpen className="h-3.5 w-3.5" />
                            </span>
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                                {sub.subjectName}
                            </span>
                        </div>
                        <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2.5 py-0.5 rounded-full whitespace-nowrap tabular-nums">
                            {sub.classGroups.length}{" "}
                            {sub.classGroups.length === 1 ? "class" : "classes"} ·{" "}
                            {sub.totalPlacements}{" "}
                            {sub.totalPlacements === 1 ? "arm" : "arms"}
                        </span>
                    </div>

                    <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
                        {sub.classGroups.map((cg) => (
                            <div
                                key={`${sub.subjectName}-${cg.className}`}
                                className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
                            >
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 sm:w-28 shrink-0">
                                    {cg.className}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {cg.arms.length > 0 ? (
                                        cg.arms.map((arm) => (
                                            <span
                                                key={arm}
                                                className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-2xs"
                                            >
                                                {arm}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                            Whole Class
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

interface UniPortSubjectAllocationsCellProps {
    teacherName: string;
    teacherEmail?: string | null;
    assignments: any[];
    onManageAssignments?: () => void;
    emptyLabel?: string;
    compact?: boolean;
}

export function UniPortSubjectAllocationsCell({
    teacherName,
    teacherEmail,
    assignments,
    onManageAssignments,
    emptyLabel = "No subjects assigned",
    compact = false,
}: UniPortSubjectAllocationsCellProps) {
    const [open, setOpen] = useState(false);
    const [focusedSubject, setFocusedSubject] = useState<string | null>(null);
    const [modalSearch, setModalSearch] = useState("");

    const allocations = useMemo(
        () => buildStructuredSubjectAllocations(assignments),
        [assignments]
    );

    const totalPlacements = useMemo(
        () => allocations.reduce((acc, s) => acc + s.totalPlacements, 0),
        [allocations]
    );

    const orderedForModal = useMemo(() => {
        if (!focusedSubject) return allocations;
        const hit = allocations.find((a) => a.subjectName === focusedSubject);
        if (!hit) return allocations;
        return [hit, ...allocations.filter((a) => a.subjectName !== focusedSubject)];
    }, [allocations, focusedSubject]);

    if (allocations.length === 0) {
        return emptyLabel ? (
            <span className="text-slate-400 italic">{emptyLabel}</span>
        ) : null;
    }

    const maxVisibleSubjects = compact ? 2 : 3;
    const visibleSubjects = allocations.slice(0, maxVisibleSubjects);
    const hiddenSubjectCount = Math.max(0, allocations.length - maxVisibleSubjects);

    const openModal = (subjectName?: string) => {
        setFocusedSubject(subjectName || null);
        setModalSearch("");
        setOpen(true);
    };

    return (
        <>
            <div className="flex flex-wrap items-center gap-1.5 max-w-[340px]">
                {visibleSubjects.map((sub) => (
                    <button
                        key={sub.subjectName}
                        type="button"
                        onClick={() => openModal(sub.subjectName)}
                        title={`${sub.fullTitle} — Click to view full breakdown`}
                        className="group inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 px-2.5 py-1 text-left transition-colors cursor-pointer max-w-full"
                    >
                        <span className="text-[11px] font-bold text-indigo-950 dark:text-indigo-100 truncate max-w-[120px]">
                            {sub.subjectName}
                        </span>
                        {sub.totalPlacements > 3 && (
                            <span className="px-1.5 py-0.2 rounded bg-white/90 dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-700 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                                {sub.totalPlacements}
                            </span>
                        )}
                        <span className="text-[10px] font-medium text-indigo-700 dark:text-indigo-300 truncate max-w-[155px]">
                            {sub.inlineSummary}
                        </span>
                        <ChevronRight className="h-3 w-3 text-indigo-400 group-hover:text-indigo-700 dark:group-hover:text-indigo-200 shrink-0" />
                    </button>
                ))}

                {hiddenSubjectCount > 0 && (
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                        <Layers className="h-3 w-3 text-slate-500" />
                        +{hiddenSubjectCount} more
                    </button>
                )}
            </div>

            {open && (
                <div className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-xl w-full max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl">
                        <div className="px-5 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
                            <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                            Subject Allocations
                                        </span>
                                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                                            {allocations.length}{" "}
                                            {allocations.length === 1 ? "Subject" : "Subjects"} ·{" "}
                                            {totalPlacements}{" "}
                                            {totalPlacements === 1 ? "Class Arm" : "Class Arms"}
                                        </span>
                                    </div>
                                    <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                        {teacherName}
                                    </h4>
                                    {teacherEmail && (
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {teacherEmail}
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    aria-label="Close modal"
                                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        {totalPlacements > 6 && (
                            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
                                <div className="relative">
                                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={modalSearch}
                                        onChange={(e) => setModalSearch(e.target.value)}
                                        placeholder="Filter by subject, class level, or arm..."
                                        className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex-1 overflow-y-auto p-5">
                            <UniPortSubjectAllocationsMatrix
                                allocations={orderedForModal}
                                filterQuery={modalSearch}
                            />
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 shrink-0">
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                            >
                                Close
                            </button>
                            {onManageAssignments && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOpen(false);
                                        onManageAssignments();
                                    }}
                                    className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-90 inline-flex items-center gap-1.5"
                                >
                                    <SlidersHorizontal className="h-3.5 w-3.5" />
                                    Manage Assignments
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

