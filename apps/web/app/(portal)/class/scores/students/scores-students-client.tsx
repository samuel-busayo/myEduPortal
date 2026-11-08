"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn, formatStudentFullName, formatStudentListName } from "@/lib/utils";

export interface StudentScoreProgressRow {
    id: string;
    firstName: string;
    lastName: string;
    middleName: string | null;
    admissionNumber: string;
    passportPhoto: string | null;
    applicableCount: number;
    uploadedCount: number;
    approvedCount: number;
    allApproved: boolean;
}

interface ScoresStudentsClientProps {
    rows: StudentScoreProgressRow[];
}

export function ScoresStudentsClient({ rows }: ScoresStudentsClientProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETE" | "IN_PROGRESS" | "APPROVED">(
        "ALL"
    );

    const filteredRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return rows.filter((row) => {
            if (statusFilter === "APPROVED" && !row.allApproved) return false;
            if (
                statusFilter === "COMPLETE" &&
                !(row.applicableCount > 0 && row.uploadedCount === row.applicableCount)
            ) {
                return false;
            }
            if (
                statusFilter === "IN_PROGRESS" &&
                row.applicableCount > 0 &&
                row.uploadedCount === row.applicableCount
            ) {
                return false;
            }

            if (!q) return true;
            const fullName = formatStudentFullName(
                row.lastName,
                row.firstName,
                row.middleName
            ).toLowerCase();
            const adm = (row.admissionNumber || "").toLowerCase();
            return fullName.includes(q) || adm.includes(q);
        });
    }, [rows, searchQuery, statusFilter]);

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Toolbar */}
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                <div>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                        Student Subject Score Progress
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
                        Showing {filteredRows.length} of {rows.length} student{rows.length === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name or admission no..."
                        className="h-10 w-full sm:w-64 rounded-xl border-slate-300 bg-white text-sm font-medium text-slate-900 placeholder:text-slate-500"
                    />

                    <div className="inline-flex flex-wrap p-1 bg-primary/[0.06] border border-primary/15 rounded-xl gap-1 self-start sm:self-auto">
                        {(
                            [
                                { id: "ALL", label: "All" },
                                { id: "APPROVED", label: "Approved" },
                                { id: "COMPLETE", label: "All Uploaded" },
                                { id: "IN_PROGRESS", label: "In Progress" },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={cn(
                                    "h-8 px-3 rounded-lg text-xs font-bold transition-colors",
                                    statusFilter === tab.id
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-700 hover:text-primary hover:bg-white/80"
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {filteredRows.length === 0 ? (
                <div className="py-16 px-6 text-center">
                    <p className="text-base font-bold text-slate-900">
                        {rows.length === 0 ? "No students found in this class" : "No matching students"}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                        {rows.length === 0
                            ? "Students enrolled in this class will appear here."
                            : "Try resetting your search or status filter."}
                    </p>
                    {(searchQuery || statusFilter !== "ALL") && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSearchQuery("");
                                setStatusFilter("ALL");
                            }}
                            className="mt-4 h-9 rounded-xl border-slate-300 text-xs font-bold text-slate-700"
                        >
                            Reset Filters
                        </Button>
                    )}
                </div>
            ) : (
                <div className="divide-y divide-slate-200/80">
                    {filteredRows.map((student, idx) => {
                        const listName = formatStudentListName(
                            student.lastName,
                            student.firstName,
                            student.middleName
                        );
                        const fullName = formatStudentFullName(
                            student.lastName,
                            student.firstName,
                            student.middleName
                        );
                        const pct =
                            student.applicableCount === 0
                                ? 0
                                : Math.round((student.uploadedCount / student.applicableCount) * 100);
                        const isFullyUploaded =
                            student.applicableCount > 0 && student.uploadedCount === student.applicableCount;

                        const statusPill = student.allApproved
                            ? {
                                  label: "All Approved",
                                  cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
                              }
                            : isFullyUploaded
                              ? {
                                    label: "Awaiting Admin Approval",
                                    cls: "bg-amber-50 text-amber-800 border-amber-200",
                                }
                              : {
                                    label: `${student.uploadedCount}/${student.applicableCount} Uploaded`,
                                    cls: "bg-slate-100 text-slate-700 border-slate-200",
                                };

                        return (
                            <div
                                key={student.id}
                                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6 hover:bg-primary/[0.02] transition-colors"
                            >
                                {/* Student Identity */}
                                <div className="flex items-center gap-3.5 lg:w-72 shrink-0 min-w-0">
                                    <div className="h-11 w-11 rounded-xl bg-primary/10 border border-primary/20 overflow-hidden shrink-0 relative flex items-center justify-center">
                                        {student.passportPhoto ? (
                                            <Image
                                                src={student.passportPhoto}
                                                alt={fullName}
                                                fill
                                                className="object-cover"
                                                sizes="44px"
                                                unoptimized={student.passportPhoto.startsWith("data:")}
                                            />
                                        ) : (
                                            <span className="text-xs font-black text-primary uppercase">
                                                {student.firstName?.[0]}
                                                {student.lastName?.[0]}
                                            </span>
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <h3
                                            title={fullName}
                                            className="text-sm font-bold text-slate-900 uppercase truncate"
                                        >
                                            {idx + 1}. {listName}
                                        </h3>
                                        <p className="text-xs font-mono font-semibold text-slate-600 mt-0.5 truncate">
                                            {student.admissionNumber}
                                        </p>
                                    </div>
                                </div>

                                {/* Progress Bar + Approval Status */}
                                <div className="flex-1 min-w-0 space-y-2">
                                    {student.applicableCount > 0 ? (
                                        <>
                                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                                                <span className="text-slate-700">
                                                    {student.approvedCount} approved · {student.uploadedCount} of{" "}
                                                    {student.applicableCount} recorded
                                                </span>
                                                <span
                                                    className={cn(
                                                        "px-2 py-0.5 rounded-md text-[11px] font-bold border",
                                                        statusPill.cls
                                                    )}
                                                >
                                                    {statusPill.label}
                                                </span>
                                            </div>
                                            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className={cn(
                                                        "h-full transition-all duration-300 rounded-full",
                                                        student.allApproved
                                                            ? "bg-emerald-600"
                                                            : isFullyUploaded
                                                              ? "bg-amber-500"
                                                              : "bg-primary"
                                                    )}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <p className="text-xs font-semibold text-slate-600">
                                            No applicable subjects assigned to this student.
                                        </p>
                                    )}
                                </div>

                                {/* Action Button */}
                                <div className="shrink-0 lg:w-40 flex items-center lg:justify-end">
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="rounded-xl font-bold text-xs h-9 w-full lg:w-auto px-4 border-slate-300 text-slate-800 hover:bg-primary hover:text-white hover:border-primary transition-colors"
                                    >
                                        <Link href={`/class/scores/students/${student.id}`}>
                                            View Score Card →
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

