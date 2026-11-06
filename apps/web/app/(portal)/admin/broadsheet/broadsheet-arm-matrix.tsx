"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { BroadsheetExportPdf } from "../../class/scores/broadsheet/broadsheet-export-pdf";
import { BroadsheetPayload } from "./broadsheet-export-all";
import { cn } from "@/lib/utils";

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
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden break-inside-avoid">
            {/* Arm Header & Controls */}
            <div className="p-5 border-b border-slate-200 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold text-slate-900">
                                {payload.classTitle}
                            </h2>
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                {payload.students.length} Students
                            </span>
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {approvedCount}/{payload.subjects.length} Subjects Approved
                            </span>
                            {pendingCount > 0 && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                    {pendingCount} Pending
                                </span>
                            )}
                            {armMean !== null && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-900 text-white">
                                    Arm Mean: {armMean.toFixed(1)}%
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500">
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
                        />
                    </div>
                </div>

                {/* Search & Sort Toolbar */}
                {payload.students.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 hide-print">
                        <Input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter students by name or admission no..."
                            className="h-9 sm:max-w-xs rounded-lg border-slate-200 text-xs font-medium"
                        />

                        <div className="flex items-center gap-3">
                            <div className="hidden md:flex items-center gap-3 text-[11px] text-slate-500">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                                    Score &lt; 40
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                                    Score ≥ 75
                                </span>
                            </div>

                            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setSortMode("ALPHA")}
                                    className={cn(
                                        "px-3 py-1 rounded-md text-xs font-semibold transition-colors",
                                        sortMode === "ALPHA"
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    )}
                                >
                                    Alphabetical
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSortMode("RANK")}
                                    className={cn(
                                        "px-3 py-1 rounded-md text-xs font-semibold transition-colors",
                                        sortMode === "RANK"
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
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
                <table className="w-full text-xs text-left whitespace-nowrap border-collapse">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                        <tr>
                            <th className="px-3 py-3 border-r border-slate-200 sticky left-0 bg-slate-50 z-10 w-10 text-center">
                                #
                            </th>
                            <th className="px-4 py-3 border-r border-slate-200 sticky left-10 bg-slate-50 z-10 min-w-[210px]">
                                Student Name &amp; ID
                            </th>
                            {payload.subjects.map((sub: any) => {
                                const isApproved = payload.approvedSubjectIds.includes(sub.id);
                                return (
                                    <th
                                        key={sub.id}
                                        className="px-3 py-3 border-r border-slate-200 text-center align-bottom h-32 min-w-[52px]"
                                    >
                                        <div
                                            className="whitespace-nowrap -rotate-180 text-slate-800 font-bold tracking-tight mx-auto"
                                            style={{ writingMode: "vertical-rl" }}
                                        >
                                            {sub.name}
                                        </div>
                                        {!isApproved && (
                                            <span className="mt-2 inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                PEND
                                            </span>
                                        )}
                                    </th>
                                );
                            })}
                            <th className="px-3.5 py-3 border-l border-r border-slate-200 text-center bg-slate-100 text-slate-800">
                                Total
                            </th>
                            <th className="px-3.5 py-3 border-r border-slate-200 text-center bg-slate-100 text-slate-800">
                                Avg %
                            </th>
                            <th className="px-3.5 py-3 text-center bg-slate-100 text-slate-800">
                                Pos
                            </th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                        {displayedRows.map((row, idx) => {
                            const { student, excludedIds, total, count, avg, position } = row;
                            return (
                                <tr
                                    key={student.id}
                                    className="hover:bg-slate-50/80 transition-colors group"
                                >
                                    <td className="px-3 py-2.5 border-r border-slate-100 text-center sticky left-0 bg-white group-hover:bg-slate-50 text-slate-400 font-semibold tabular-nums">
                                        {idx + 1}
                                    </td>
                                    <td className="px-4 py-2.5 border-r border-slate-100 sticky left-10 bg-white group-hover:bg-slate-50 max-w-[230px]">
                                        <p className="font-bold text-slate-900 text-xs truncate">
                                            {student.lastName}, {student.firstName}{" "}
                                            {student.middleName
                                                ? `${student.middleName.charAt(0)}.`
                                                : ""}
                                        </p>
                                        {student.admissionNumber && (
                                            <p className="text-[10px] font-medium text-slate-400">
                                                {student.admissionNumber}
                                            </p>
                                        )}
                                    </td>

                                    {payload.subjects.map((sub: any) => {
                                        if (excludedIds.has(sub.id)) {
                                            return (
                                                <td
                                                    key={sub.id}
                                                    className="px-3 py-2.5 border-r border-slate-100 bg-slate-50/60 text-slate-400 text-center text-[10px] font-semibold"
                                                >
                                                    N/A
                                                </td>
                                            );
                                        }

                                        if (!payload.approvedSubjectIds.includes(sub.id)) {
                                            return (
                                                <td
                                                    key={sub.id}
                                                    className="px-3 py-2.5 border-r border-slate-100 text-slate-300 text-center font-medium"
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
                                                    className="px-3 py-2.5 border-r border-slate-100 text-slate-300 text-center"
                                                >
                                                    -
                                                </td>
                                            );
                                        }

                                        return (
                                            <td
                                                key={sub.id}
                                                className={cn(
                                                    "px-3 py-2.5 border-r border-slate-100 text-center font-bold tabular-nums",
                                                    val < 40
                                                        ? "text-rose-600 bg-rose-50/30"
                                                        : val >= 75
                                                          ? "text-emerald-700"
                                                          : "text-slate-800"
                                                )}
                                            >
                                                {val}
                                            </td>
                                        );
                                    })}

                                    <td className="px-3.5 py-2.5 border-l border-r border-slate-200 text-center font-bold text-slate-900 bg-slate-50/70 tabular-nums">
                                        {count > 0 ? total : "-"}
                                    </td>
                                    <td
                                        className={cn(
                                            "px-3.5 py-2.5 border-r border-slate-200 text-center font-bold bg-slate-50/70 tabular-nums",
                                            avg === null
                                                ? "text-slate-400"
                                                : avg < 40
                                                  ? "text-rose-600"
                                                  : avg >= 75
                                                    ? "text-emerald-700"
                                                    : "text-slate-900"
                                        )}
                                    >
                                        {avg !== null ? avg.toFixed(1) : "-"}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center font-bold text-slate-700 bg-slate-50/70 tabular-nums">
                                        {position !== null ? formatOrdinal(position) : "-"}
                                    </td>
                                </tr>
                            );
                        })}

                        {displayedRows.length === 0 && (
                            <tr>
                                <td
                                    colSpan={payload.subjects.length + 5}
                                    className="p-10 text-center text-xs text-slate-500"
                                >
                                    {payload.students.length === 0
                                        ? "No active students enrolled in this class arm."
                                        : "No students match your search query."}
                                </td>
                            </tr>
                        )}
                    </tbody>

                    {payload.students.length > 0 && (
                        <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-xs font-bold text-slate-800">
                            <tr>
                                <td className="px-3 py-3 border-r border-slate-200 sticky left-0 bg-slate-50 text-center text-slate-400">
                                    Ø
                                </td>
                                <td className="px-4 py-3 border-r border-slate-200 sticky left-10 bg-slate-50 uppercase tracking-wider text-[11px] text-slate-600">
                                    Subject Mean Average
                                </td>
                                {payload.subjects.map((sub: any) => (
                                    <td
                                        key={sub.id}
                                        className="px-3 py-3 border-r border-slate-200 text-center tabular-nums text-slate-700"
                                    >
                                        {subjectAverages[sub.id]}
                                    </td>
                                ))}
                                <td className="px-3.5 py-3 border-l border-r border-slate-200 text-center text-slate-400">
                                    —
                                </td>
                                <td className="px-3.5 py-3 border-r border-slate-200 text-center tabular-nums text-slate-900">
                                    {armMean !== null ? armMean.toFixed(1) : "—"}
                                </td>
                                <td className="px-3.5 py-3 text-center text-slate-400">—</td>
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </div>
    );
}

