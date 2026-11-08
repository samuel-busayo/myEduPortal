"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn, formatStudentFullName, formatStudentListName } from "@/lib/utils";

const STAGE_LABELS = [
    "Attendance",
    "Psychomotor",
    "Affective",
    "Clubs",
    "Prefect/Position",
    "Comment",
] as const;

export interface ReportSheetStudentRow {
    id: string;
    firstName: string;
    lastName: string;
    middleName: string | null;
    admissionNumber: string;
    passportPhoto: string | null;
    stageFlags: boolean[];
    stagesComplete: number;
}

interface ReportSheetListClientProps {
    rows: ReportSheetStudentRow[];
}

export function ReportSheetListClient({ rows }: ReportSheetListClientProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [filterStatus, setFilterStatus] = useState<"ALL" | "COMPLETE" | "IN_PROGRESS" | "NOT_STARTED">(
        "ALL"
    );

    const filteredRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return rows.filter((r) => {
            if (filterStatus === "COMPLETE" && r.stagesComplete < 6) return false;
            if (filterStatus === "IN_PROGRESS" && (r.stagesComplete === 0 || r.stagesComplete === 6)) {
                return false;
            }
            if (filterStatus === "NOT_STARTED" && r.stagesComplete > 0) return false;

            if (!q) return true;
            const fullName = formatStudentFullName(
                r.lastName,
                r.firstName,
                r.middleName
            ).toLowerCase();
            const adm = (r.admissionNumber || "").toLowerCase();
            return fullName.includes(q) || adm.includes(q);
        });
    }, [rows, searchQuery, filterStatus]);

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Toolbar */}
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                <div>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                        Student Report Sheet Register
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
                        Showing {filteredRows.length} of {rows.length} student{rows.length === 1 ? "" : "s"}. Select a student to open the 6-stage builder.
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
                                { id: "COMPLETE", label: "Completed" },
                                { id: "IN_PROGRESS", label: "In Progress" },
                                { id: "NOT_STARTED", label: "Not Started" },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilterStatus(tab.id)}
                                className={cn(
                                    "h-8 px-3 rounded-lg text-xs font-bold transition-colors",
                                    filterStatus === tab.id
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
                        {rows.length === 0 ? "No students found in this class" : "No matching report records"}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                        {rows.length === 0
                            ? "Students will appear here once enrolled in your assigned class."
                            : "Try adjusting your search query or completion filter."}
                    </p>
                    {(searchQuery || filterStatus !== "ALL") && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSearchQuery("");
                                setFilterStatus("ALL");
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
                        const progressPct = Math.round((student.stagesComplete / 6) * 100);
                        const isComplete = student.stagesComplete === 6;

                        return (
                            <div
                                key={student.id}
                                className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center gap-4 xl:gap-6 hover:bg-primary/[0.02] transition-colors"
                            >
                                {/* Student Identity */}
                                <div className="flex items-center gap-3.5 xl:w-72 shrink-0 min-w-0">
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
                                        <p
                                            title={fullName}
                                            className="text-sm font-bold text-slate-900 uppercase truncate"
                                        >
                                            {idx + 1}. {listName}
                                        </p>
                                        <p className="text-xs font-mono font-semibold text-slate-600 mt-0.5 truncate">
                                            {student.admissionNumber}
                                        </p>
                                    </div>
                                </div>

                                {/* Stage Progress */}
                                <div className="flex-1 min-w-0 space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                                        <span className="text-slate-700 tabular-nums">
                                            {student.stagesComplete} of 6 Stages Filled
                                        </span>
                                        <span
                                            className={cn(
                                                "tabular-nums",
                                                isComplete ? "text-emerald-700" : "text-primary"
                                            )}
                                        >
                                            {progressPct}% Complete
                                        </span>
                                    </div>
                                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={cn(
                                                "h-full rounded-full transition-all duration-300",
                                                isComplete ? "bg-emerald-600" : "bg-primary"
                                            )}
                                            style={{ width: `${progressPct}%` }}
                                        />
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {STAGE_LABELS.map((label, stageIdx) => {
                                            const done = Boolean(student.stageFlags[stageIdx]);
                                            return (
                                                <span
                                                    key={label}
                                                    className={cn(
                                                        "text-[11px] font-bold px-2.5 py-0.5 rounded-full border",
                                                        done
                                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                            : "bg-slate-50 text-slate-600 border-slate-200"
                                                    )}
                                                >
                                                    {label}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* CTA */}
                                <div className="shrink-0 xl:w-44 flex items-center xl:justify-end">
                                    <Button
                                        asChild
                                        size="sm"
                                        variant={isComplete ? "outline" : "default"}
                                        className={cn(
                                            "rounded-xl font-bold text-xs h-9 px-4 w-full xl:w-auto",
                                            isComplete
                                                ? "border-slate-300 text-slate-800 hover:bg-slate-50"
                                                : "bg-primary hover:bg-primary/90 text-white"
                                        )}
                                    >
                                        <Link href={`/class/report-sheet/${student.id}`}>
                                            {student.stagesComplete === 0
                                                ? "Start Report Sheet"
                                                : isComplete
                                                  ? "Review Report"
                                                  : "Continue Builder"}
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

