"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { BroadsheetExportPdf } from "../../class/scores/broadsheet/broadsheet-export-pdf";
import { BroadsheetPayload } from "./broadsheet-export-all";
import { cn, formatStudentListName, formatStudentFullName } from "@/lib/utils";

function formatOrdinal(n: number): string {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]!);
}

export function BroadsheetArmMatrix({
    payload,
    excludedLookup = {},
}: {
    payload: BroadsheetPayload;
    excludedLookup?: Record<string, string[]>;
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [sortMode, setSortMode] = useState<"ALPHA" | "RANK">("ALPHA");

    // Compute student totals, averages, and dense positions
    const enrichedStudents = useMemo(() => {
        const base = payload.students.map((student: any) => {
            let total = 0;
            let count = 0;
            const excludedIds = new Set(
                excludedLookup[student.id] ||
                    (student.subjectExclusions || []).map((e: any) => e.subjectId)
            );

            payload.subjects.forEach((sub: any) => {
                if (excludedIds.has(sub.id)) return;
                if (!payload.approvedSubjectIds.includes(sub.id)) return;
                const val = payload.scoreMap[student.id]?.[sub.id];
                if (val != null) {
                    total += val;
                    count += 1;
                }
            });

            const avg = count > 0 ? total / count : null;
            return {
                student,
                excludedIds,
                total,
                count,
                avg,
                position: null as number | null,
            };
        });

        // Compute competition rank by average descending
        const ranked = [...base]
            .filter((r) => r.avg !== null)
            .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));

        let currentRank = 1;
        for (let i = 0; i < ranked.length; i++) {
            if (i > 0 && Math.abs((ranked[i]!.avg ?? 0) - (ranked[i - 1]!.avg ?? 0)) > 0.0001) {
                currentRank = i + 1;
            }
            ranked[i]!.position = currentRank;
        }

        return base;
    }, [payload, excludedLookup]);

    // Subject-level class averages for footer row
    const subjectAverages = useMemo(() => {
        const map: Record<string, string> = {};
        payload.subjects.forEach((sub: any) => {
            if (!payload.approvedSubjectIds.includes(sub.id)) {
                map[sub.id] = "—";
                return;
            }
            let sum = 0;
            let count = 0;
            enrichedStudents.forEach((row) => {
                if (row.excludedIds.has(sub.id)) return;
                const val = payload.scoreMap[row.student.id]?.[sub.id];
                if (val != null) {
                    sum += val;
                    count += 1;
                }
            });
            map[sub.id] = count > 0 ? (sum / count).toFixed(1) : "—";
        });
        return map;
    }, [payload, enrichedStudents]);

    const armMean = useMemo(() => {
        const valid = enrichedStudents.filter((r) => r.avg !== null);
        if (valid.length === 0) return null;
        return valid.reduce((acc, r) => acc + (r.avg ?? 0), 0) / valid.length;
    }, [enrichedStudents]);

    const displayedRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = q
            ? enrichedStudents.filter((r) => {
                  const fullName = `${r.student.lastName} ${r.student.firstName} ${
                      r.student.middleName || ""
                  } ${r.student.admissionNumber || ""}`.toLowerCase();
                  return fullName.includes(q);
              })
            : enrichedStudents;

        if (sortMode === "RANK") {
            return [...filtered].sort((a, b) => {
                if (a.avg === null && b.avg === null) return 0;
                if (a.avg === null) return 1;
                if (b.avg === null) return -1;
                return b.avg - a.avg;
            });
        }

        return filtered;
    }, [enrichedStudents, searchQuery, sortMode]);

    const approvedCount = payload.subjects.filter((s: any) =>
        payload.approvedSubjectIds.includes(s.id)
    ).length;
    const pendingCount = payload.subjects.length - approvedCount;

    return (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden break-inside-avoid">
            {/* Arm Header & Controls */}
            <div className="p-5 md:p-6 border-b border-slate-200 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                                {payload.classTitle}
                            </h2>
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                {payload.students.length} Students
                            </span>
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {approvedCount}/{payload.subjects.length} Subjects Approved
                            </span>
                            {pendingCount > 0 && (
                                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    {pendingCount} Pending
                                </span>
                            )}
                            {armMean !== null && (
                                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                                    Arm Mean: {armMean.toFixed(1)}%
                                </span>
                            )}
                        </div>
                        <p className="text-sm font-medium text-slate-700">
                            {payload.termTitle} · Only approved subject sheets populate numeric cells; unapproved subjects show &ldquo;—&rdquo; and excluded subjects show &ldquo;N/A&rdquo;.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 hide-print shrink-0">
                        <BroadsheetExportPdf
                            students={payload.students}
                            subjects={payload.subjects}
                            scoreMap={payload.scoreMap}
                            approvedSubjectIds={payload.approvedSubjectIds}
                            classTitle={payload.classTitle}
                            termTitle={payload.termTitle}
                            schoolName={payload.schoolName}
                            themePrimary={payload.themePrimary}
                            branding={payload.branding}
                        />
                    </div>
                </div>

                {/* Search & Sort Toolbar */}
                {payload.students.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 hide-print">
                        <Input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter students by name or admission no..."
                            className="h-10 sm:max-w-xs rounded-xl border-slate-200 text-sm font-semibold text-slate-900 placeholder:text-slate-600 focus-visible:ring-primary/20 focus-visible:border-primary"
                        />

                        <div className="flex flex-wrap items-center gap-3">
                            <div className="hidden md:flex items-center gap-3.5 text-xs sm:text-sm font-semibold text-slate-700">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                                    Score &lt; 40
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                                    Score ≥ 75
                                </span>
                            </div>

                            <div className="inline-flex items-center bg-primary/[0.06] border border-primary/15 p-1 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => setSortMode("ALPHA")}
                                    className={cn(
                                        "px-3.5 h-9 rounded-lg text-sm transition-all",
                                        sortMode === "ALPHA"
                                            ? "bg-primary text-white font-bold shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80 font-semibold"
                                    )}
                                >
                                    Alphabetical
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSortMode("RANK")}
                                    className={cn(
                                        "px-3.5 h-9 rounded-lg text-sm transition-all",
                                        sortMode === "RANK"
                                            ? "bg-primary text-white font-bold shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80 font-semibold"
                                    )}
                                >
                                    Rank by Average
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Matrix Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left whitespace-nowrap border-collapse">
                    <thead className="bg-primary/[0.05] text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary border-b border-primary/15">
                        <tr>
                            <th className="px-3 py-3.5 border-r border-primary/15 sticky left-0 bg-white z-10 w-12 text-center">
                                #
                            </th>
                            <th className="px-4 py-3.5 border-r border-primary/15 sticky left-12 bg-white z-10 min-w-[220px]">
                                Student Name &amp; ID
                            </th>
                            {payload.subjects.map((sub: any) => {
                                const isApproved = payload.approvedSubjectIds.includes(sub.id);
                                return (
                                    <th
                                        key={sub.id}
                                        className="px-3 py-3.5 border-r border-primary/15 text-center align-bottom h-36 min-w-[58px]"
                                    >
                                        <div
                                            className="whitespace-nowrap -rotate-180 text-slate-900 font-bold tracking-tight mx-auto"
                                            style={{ writingMode: "vertical-rl" }}
                                        >
                                            {sub.name}
                                        </div>
                                        {!isApproved && (
                                            <span className="mt-2 inline-block px-1.5 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                PEND
                                            </span>
                                        )}
                                    </th>
                                );
                            })}
                            <th className="px-4 py-3.5 border-l border-r border-primary/15 text-center bg-primary/10 text-primary">
                                Total
                            </th>
                            <th className="px-4 py-3.5 border-r border-primary/15 text-center bg-primary/10 text-primary">
                                Avg %
                            </th>
                            <th className="px-4 py-3.5 text-center bg-primary/10 text-primary">
                                Pos
                            </th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                        {displayedRows.map((row, idx) => {
                            const { student, excludedIds, total, count, avg, position } = row;
                            const compactName = formatStudentListName(
                                student.lastName,
                                student.firstName,
                                student.middleName
                            );
                            const fullName = formatStudentFullName(
                                student.lastName,
                                student.firstName,
                                student.middleName
                            );

                            return (
                                <tr
                                    key={student.id}
                                    className="hover:bg-primary/[0.03] transition-colors group"
                                >
                                    <td className="px-3 py-3 border-r border-slate-100 text-center sticky left-0 bg-white group-hover:bg-slate-50 z-10 text-xs sm:text-sm text-slate-700 font-bold tabular-nums">
                                        {idx + 1}
                                    </td>
                                    <td className="px-4 py-3 border-r border-slate-100 sticky left-12 bg-white group-hover:bg-slate-50 z-10 max-w-[240px]">
                                        <p
                                            className="font-bold text-slate-900 text-sm truncate"
                                            title={fullName}
                                        >
                                            {compactName}
                                        </p>
                                        {student.admissionNumber && (
                                            <p className="text-xs font-semibold text-slate-600 mt-0.5 font-mono">
                                                {student.admissionNumber}
                                            </p>
                                        )}
                                    </td>

                                    {payload.subjects.map((sub: any) => {
                                        if (excludedIds.has(sub.id)) {
                                            return (
                                                <td
                                                    key={sub.id}
                                                    className="px-3 py-3 border-r border-slate-100 bg-slate-50/70 text-slate-600 text-center text-xs font-bold"
                                                >
                                                    N/A
                                                </td>
                                            );
                                        }

                                        if (!payload.approvedSubjectIds.includes(sub.id)) {
                                            return (
                                                <td
                                                    key={sub.id}
                                                    className="px-3 py-3 border-r border-slate-100 text-slate-500 text-center text-sm font-semibold"
                                                >
                                                    —
                                                </td>
                                            );
                                        }

                                        const val = payload.scoreMap[student.id]?.[sub.id];
                                        if (val == null) {
                                            return (
                                                <td
                                                    key={sub.id}
                                                    className="px-3 py-3 border-r border-slate-100 text-slate-500 text-center text-sm font-semibold"
                                                >
                                                    -
                                                </td>
                                            );
                                        }

                                        return (
                                            <td
                                                key={sub.id}
                                                className={cn(
                                                    "px-3 py-3 border-r border-slate-100 text-center text-sm font-bold tabular-nums",
                                                    val < 40
                                                        ? "text-rose-600 bg-rose-50/40"
                                                        : val >= 75
                                                          ? "text-emerald-700"
                                                          : "text-slate-900"
                                                )}
                                            >
                                                {val}
                                            </td>
                                        );
                                    })}

                                    <td className="px-4 py-3 border-l border-r border-primary/15 text-center text-sm font-bold text-slate-900 bg-primary/[0.04] tabular-nums">
                                        {count > 0 ? total : "-"}
                                    </td>
                                    <td
                                        className={cn(
                                            "px-4 py-3 border-r border-primary/15 text-center text-sm font-bold bg-primary/[0.04] tabular-nums",
                                            avg === null
                                                ? "text-slate-600"
                                                : avg < 40
                                                  ? "text-rose-600"
                                                  : avg >= 75
                                                    ? "text-emerald-700"
                                                    : "text-slate-900"
                                        )}
                                    >
                                        {avg !== null ? avg.toFixed(1) : "-"}
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm font-bold text-primary bg-primary/[0.04] tabular-nums">
                                        {position !== null ? formatOrdinal(position) : "-"}
                                    </td>
                                </tr>
                            );
                        })}

                        {displayedRows.length === 0 && (
                            <tr>
                                <td
                                    colSpan={payload.subjects.length + 5}
                                    className="p-10 text-center text-sm font-medium text-slate-600"
                                >
                                    {payload.students.length === 0
                                        ? "No active students enrolled in this class arm."
                                        : "No students match your search query."}
                                </td>
                            </tr>
                        )}
                    </tbody>

                    {payload.students.length > 0 && (
                        <tfoot className="bg-primary/[0.05] border-t-2 border-primary/20 text-sm font-bold text-slate-900">
                            <tr>
                                <td className="px-3 py-3.5 border-r border-primary/15 sticky left-0 bg-white z-10 text-center text-primary font-bold">
                                    Ø
                                </td>
                                <td className="px-4 py-3.5 border-r border-primary/15 sticky left-12 bg-white z-10 uppercase tracking-wider text-xs sm:text-[13px] font-bold text-primary">
                                    Subject Mean Average
                                </td>
                                {payload.subjects.map((sub: any) => (
                                    <td
                                        key={sub.id}
                                        className="px-3 py-3.5 border-r border-primary/15 text-center tabular-nums text-sm font-bold text-slate-900"
                                    >
                                        {subjectAverages[sub.id]}
                                    </td>
                                ))}
                                <td className="px-4 py-3.5 border-l border-r border-primary/15 text-center bg-primary/10 text-primary">
                                    —
                                </td>
                                <td className="px-4 py-3.5 border-r border-primary/15 text-center tabular-nums bg-primary/10 text-primary font-black">
                                    {armMean !== null ? armMean.toFixed(1) : "—"}
                                </td>
                                <td className="px-4 py-3.5 text-center bg-primary/10 text-primary">—</td>
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </div>
    );
}
