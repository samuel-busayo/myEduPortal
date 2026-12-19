"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, Layers, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export interface SubjectAssignmentInput {
    id?: string;
    subject?: { id?: string; name?: string | null } | null;
    subjectName?: string | null;
    class?: { id?: string; name?: string | null } | null;
    className?: string | null;
    classArm?: { id?: string; name?: string | null } | null;
    classArmName?: string | null;
    label?: string | null;
}

export interface SubjectClassGroup {
    className: string;
    arms: string[];
    wholeClass: boolean;
    placementCount: number;
}

export interface StructuredSubjectAllocation {
    subjectName: string;
    classGroups: SubjectClassGroup[];
    totalPlacements: number;
    inlineSummary: string;
    fullTitle: string;
}

const naturalSort = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/**
 * Normalizes both Admin (`subject.name / class.name / classArm.name`) and Director
 * (`subjectName / className / classArmName / label`) assignment arrays into
 * naturally sorted `Subject -> Class Level -> Arms` groups.
 */
export function buildStructuredSubjectAllocations(
    assignments: SubjectAssignmentInput[] = []
): StructuredSubjectAllocation[] {
    const subjectMap = new Map<
        string,
        Map<string, { arms: Set<string>; wholeClass: boolean }>
    >();

    for (const raw of assignments) {
        if (!raw) continue;
        const subjectName = String(
            raw.subject?.name || raw.subjectName || "Subject"
        ).trim();

        let className = String(raw.class?.name || raw.className || "").trim();
        let armName = String(raw.classArm?.name || raw.classArmName || "").trim();

        // Fallback if only combined `label` exists (e.g. "Mathematics - Year 7 (Gold)")
        if (!className && typeof raw.label === "string" && raw.label.includes(" - ")) {
            const afterDash = raw.label.split(" - ").slice(1).join(" - ").trim();
            const armMatch = afterDash.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
            if (armMatch) {
                className = armMatch[1]!.trim();
                if (!armName) armName = armMatch[2]!.trim();
            } else {
                className = afterDash;
            }
        }

        if (!className) className = "Unassigned Class";

        if (!subjectMap.has(subjectName)) {
            subjectMap.set(subjectName, new Map());
        }
        const classMap = subjectMap.get(subjectName)!;
        if (!classMap.has(className)) {
            classMap.set(className, { arms: new Set(), wholeClass: false });
        }
        const entry = classMap.get(className)!;
        if (armName) {
            entry.arms.add(armName);
        } else {
            entry.wholeClass = true;
        }
    }

    return Array.from(subjectMap.entries())
        .sort(([a], [b]) => naturalSort(a, b))
        .map(([subjectName, classMap]) => {
            const classGroups: SubjectClassGroup[] = Array.from(classMap.entries())
                .sort(([a], [b]) => naturalSort(a, b))
                .map(([className, data]) => {
                    const arms = Array.from(data.arms).sort(naturalSort);
                    const placementCount = arms.length > 0 ? arms.length : 1;
                    return {
                        className,
                        arms,
                        wholeClass: data.wholeClass,
                        placementCount,
                    };
                });

            const totalPlacements = classGroups.reduce(
                (acc, cg) => acc + cg.placementCount,
                0
            );

            // Compact inline preview tailored to placement density
            let inlineSummary = "";
            if (totalPlacements <= 3) {
                inlineSummary = classGroups
                    .map((cg) =>
                        cg.arms.length > 0
                            ? `${cg.className} (${cg.arms.join(", ")})`
                            : cg.className
                    )
                    .join(" · ");
            } else if (classGroups.length <= 3) {
                inlineSummary = classGroups
                    .map((cg) =>
                        cg.arms.length > 1 ? `${cg.className} (${cg.arms.length})` : cg.className
                    )
                    .join(" · ");
            } else {
                const head = classGroups
                    .slice(0, 2)
                    .map((cg) =>
                        cg.arms.length > 1 ? `${cg.className} (${cg.arms.length})` : cg.className
                    )
                    .join(", ");
                inlineSummary = `${head} +${classGroups.length - 2} classes`;
            }

            const fullTitle = `${subjectName}: ${classGroups
                .map((cg) =>
                    cg.arms.length > 0
                        ? `${cg.className} (${cg.arms.join(", ")})`
                        : cg.className
                )
                .join("; ")}`;

            return {
                subjectName,
                classGroups,
                totalPlacements,
                inlineSummary,
                fullTitle,
            };
        });
}

export function SubjectAllocationsMatrix({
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
            <p className="text-xs italic text-slate-500 py-4 text-center">
                No matching subject or class allocations found.
            </p>
        );
    }

    return (
        <div className="space-y-3">
            {filtered.map((sub) => (
                <div
                    key={sub.subjectName}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"
                >
                    <div className="px-4 py-2.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="h-6 w-6 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center shrink-0">
                                <BookOpen className="h-3.5 w-3.5" />
                            </span>
                            <span className="font-bold text-sm text-slate-900 truncate">
                                {sub.subjectName}
                            </span>
                        </div>
                        <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full whitespace-nowrap tabular-nums">
                            {sub.classGroups.length}{" "}
                            {sub.classGroups.length === 1 ? "class" : "classes"} ·{" "}
                            {sub.totalPlacements}{" "}
                            {sub.totalPlacements === 1 ? "arm" : "arms"}
                        </span>
                    </div>

                    <div className="divide-y divide-slate-200/60">
                        {sub.classGroups.map((cg) => (
                            <div
                                key={`${sub.subjectName}-${cg.className}`}
                                className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
                            >
                                <span className="text-xs font-bold text-slate-700 sm:w-28 shrink-0">
                                    {cg.className}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {cg.arms.length > 0 ? (
                                        cg.arms.map((arm) => (
                                            <span
                                                key={arm}
                                                className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-white text-slate-800 border border-slate-200 shadow-2xs"
                                            >
                                                {arm}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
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

interface SubjectAllocationsCellProps {
    teacherName: string;
    teacherEmail?: string | null;
    assignments: SubjectAssignmentInput[];
    manageHref?: string;
    emptyLabel?: string;
    compact?: boolean;
}

export function SubjectAllocationsCell({
    teacherName,
    teacherEmail,
    assignments,
    manageHref,
    emptyLabel = "No subjects assigned",
    compact = false,
}: SubjectAllocationsCellProps) {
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
            <span className="text-xs sm:text-sm font-medium text-slate-400">
                {emptyLabel}
            </span>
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
            <div className="flex flex-wrap items-center gap-1.5 max-w-[360px]">
                {visibleSubjects.map((sub) => (
                    <button
                        key={sub.subjectName}
                        type="button"
                        onClick={() => openModal(sub.subjectName)}
                        title={`${sub.fullTitle} — Click to view full breakdown`}
                        className="group/alloc inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/90 bg-indigo-50/75 hover:bg-indigo-100/80 hover:border-indigo-300 px-2.5 py-1 text-left transition-colors cursor-pointer max-w-full"
                    >
                        <span className="text-xs font-bold text-indigo-950 truncate max-w-[130px]">
                            {sub.subjectName}
                        </span>
                        {sub.totalPlacements > 3 && (
                            <span className="px-1.5 py-0.2 rounded bg-white/90 border border-indigo-200/80 text-[10px] font-extrabold text-indigo-700 tabular-nums shrink-0">
                                {sub.totalPlacements}
                            </span>
                        )}
                        <span className="text-[11px] font-medium text-indigo-700/90 truncate max-w-[165px]">
                            {sub.inlineSummary}
                        </span>
                        <ChevronRight className="h-3 w-3 text-indigo-400 group-hover/alloc:text-indigo-700 shrink-0 transition-transform group-hover/alloc:translate-x-0.5" />
                    </button>
                ))}

                {hiddenSubjectCount > 0 && (
                    <button
                        type="button"
                        onClick={() => openModal()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200/80 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                    >
                        <Layers className="h-3 w-3 text-slate-500" />
                        +{hiddenSubjectCount} more
                    </button>
                )}
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-xl max-h-[85dvh] flex flex-col overflow-hidden rounded-2xl p-0 border-slate-200 bg-white">
                    <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-100 bg-slate-50/70 shrink-0 text-left">
                        <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                                Subject Allocations
                            </span>
                            <span className="text-xs font-bold text-slate-600 tabular-nums">
                                {allocations.length}{" "}
                                {allocations.length === 1 ? "Subject" : "Subjects"} ·{" "}
                                {totalPlacements}{" "}
                                {totalPlacements === 1 ? "Class Arm" : "Class Arms"}
                            </span>
                        </div>
                        <DialogTitle className="text-lg font-extrabold text-slate-900 pt-1">
                            {teacherName}
                        </DialogTitle>
                        {teacherEmail && (
                            <DialogDescription className="text-xs font-medium text-slate-500">
                                {teacherEmail}
                            </DialogDescription>
                        )}
                    </DialogHeader>

                    {totalPlacements > 6 && (
                        <div className="px-6 py-3 border-b border-slate-100 bg-white shrink-0">
                            <div className="relative">
                                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <Input
                                    value={modalSearch}
                                    onChange={(e) => setModalSearch(e.target.value)}
                                    placeholder="Filter by subject, class level, or arm..."
                                    className="h-9 pl-9 text-xs bg-slate-50 border-slate-200 rounded-xl"
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto p-6">
                        <SubjectAllocationsMatrix
                            allocations={orderedForModal}
                            filterQuery={modalSearch}
                        />
                    </div>

                    <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setOpen(false)}
                            className="rounded-xl text-xs font-bold"
                        >
                            Close
                        </Button>
                        {manageHref && (
                            <Button
                                asChild
                                size="sm"
                                className="rounded-xl bg-primary text-white hover:bg-primary/90 text-xs font-bold"
                            >
                                <Link href={manageHref}>
                                    <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" />
                                    Manage Assignments
                                </Link>
                            </Button>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

