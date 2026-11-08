"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface Props {
    schoolId: string;
    activeTermId: string;
    activeSessionId: string;
    schoolThemeColor?: string;
}

export default function TeacherReportsClient({
    schoolId,
    activeTermId,
    activeSessionId,
}: Props) {
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [data, setData] = useState<any>(null);

    useEffect(() => {
        fetchSummary();
    }, []);

    const fetchSummary = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/teacher/reports/summary");
            const d = await res.json();
            setData(d);
        } catch {
            toast.error("Failed to load report summary");
        } finally {
            setLoading(false);
        }
    };

    const submitBatch = async () => {
        setSubmitting(true);
        try {
            const res = await fetch("/api/teacher/reports/summary", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    classId: data.classId,
                    classArmId: data.classArmId,
                }),
            });

            if (res.ok) {
                toast.success("Class reports submitted for approval!");
                fetchSummary();
            } else {
                const err = await res.json();
                toast.error(err?.error || "Failed to submit batch");
            }
        } catch {
            toast.error("Something went wrong");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Loading Report Completion Matrix...
                </p>
            </div>
        );
    }

    if (!data?.isClassTeacher) {
        return (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center space-y-2 max-w-2xl mx-auto mt-6">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-amber-50 text-amber-800 border border-amber-200">
                    Access Restricted
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight pt-1">
                    Class Teacher Assignment Required
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-md mx-auto">
                    {data?.message ||
                        "You must be assigned as a Class Teacher to manage and submit termly class reports."}
                </p>
            </div>
        );
    }

    const { stats, matrix, termlyStatus } = data;
    const isSubmittable = termlyStatus === "DRAFT" || termlyStatus === "REJECTED";

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-12">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Class Master Terminal
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            {data.activeTermName} • {data.activeSessionName}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">
                        Termly Report Submission
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
                        Subject score verification and approval batch dispatch for{" "}
                        <span className="font-bold text-slate-900">{data.className}</span>.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                    <div
                        className={cn(
                            "px-3.5 py-2 rounded-xl border text-left",
                            termlyStatus === "PUBLISHED"
                                ? "bg-emerald-50 border-emerald-200"
                                : termlyStatus === "SUBMITTED"
                                ? "bg-primary/10 border-primary/25"
                                : termlyStatus === "REJECTED"
                                ? "bg-rose-50 border-rose-200"
                                : "bg-amber-50 border-amber-200"
                        )}
                    >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 leading-none">
                            Batch Status
                        </p>
                        <p
                            className={cn(
                                "text-xs font-black uppercase tracking-wider mt-1 leading-none",
                                termlyStatus === "PUBLISHED"
                                    ? "text-emerald-800"
                                    : termlyStatus === "SUBMITTED"
                                    ? "text-primary"
                                    : termlyStatus === "REJECTED"
                                    ? "text-rose-800"
                                    : "text-amber-800"
                            )}
                        >
                            {termlyStatus}
                        </p>
                    </div>
                    <Button
                        asChild
                        variant="outline"
                        className="h-10 px-4 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                        <Link href="/class/report-sheet">Report Sheet Builder</Link>
                    </Button>
                </div>
            </div>

            {/* 3 KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Total Subjects
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                        {stats.total}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Curriculum allocations</p>
                </Card>

                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                        Submitted
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-950 mt-1 tabular-nums">
                        {stats.submitted}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        {stats.notSubmitted > 0
                            ? `${stats.notSubmitted} subject${stats.notSubmitted === 1 ? "" : "s"} pending`
                            : "All subjects submitted"}
                    </p>
                </Card>

                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Approved
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-950 mt-1 tabular-nums">
                        {stats.approved}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Verified by school admin</p>
                </Card>
            </div>

            {/* Submission Action Callout */}
            {isSubmittable && (
                <Card className="bg-white rounded-2xl border-2 border-primary/25 shadow-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                            Action Ready
                        </span>
                        <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                            Submit {data.className} Batch for Administrative Approval
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
                            Dispatch your compiled termly results to the school administration for final sign-off and publication.
                        </p>
                        {stats.submitted < stats.total && (
                            <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 inline-block mt-1">
                                Notice: {stats.total - stats.submitted} subject
                                {stats.total - stats.submitted === 1 ? "" : "s"} have not submitted scores yet.
                            </p>
                        )}
                    </div>

                    <Button
                        onClick={submitBatch}
                        disabled={submitting}
                        className="h-10 px-6 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs shadow-sm shrink-0 w-full md:w-auto"
                    >
                        {submitting ? (
                            <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> Submitting Batch...
                            </>
                        ) : (
                            "Submit For Approval"
                        )}
                    </Button>
                </Card>
            )}

            {/* Subject Completion Matrix */}
            <Card className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70">
                    <div>
                        <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight uppercase">
                            Subject Completion Matrix
                        </h2>
                        <p className="text-xs text-slate-600 font-medium mt-0.5">
                            Live score submission status across all subjects in {data.className}.
                        </p>
                    </div>
                    <span className="text-xs font-bold text-slate-700 bg-white px-3 py-1 rounded-lg border border-slate-200 self-start sm:self-auto">
                        {stats.submitted} / {stats.total} Submitted
                    </span>
                </div>

                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-slate-100">
                    {matrix.length === 0 ? (
                        <div className="p-8 text-center text-sm font-semibold text-slate-500">
                            No subjects registered for this class arm yet.
                        </div>
                    ) : (
                        matrix.map((row: any) => {
                            const statusBadge =
                                row.status === "APPROVED"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : row.status === "PENDING"
                                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                    : "bg-slate-100 text-slate-700 border-slate-200";
                            return (
                                <div key={row.subjectId} className="p-4 space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-slate-900 truncate">
                                                {row.subjectName}
                                            </p>
                                            <p className="text-xs font-medium text-slate-600 mt-0.5">
                                                Teacher: {row.teacherName}
                                            </p>
                                        </div>
                                        <span
                                            className={cn(
                                                "shrink-0 px-2.5 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider",
                                                statusBadge
                                            )}
                                        >
                                            {row.status === "NOT_SUBMITTED" ? "Not Submitted" : row.status}
                                        </span>
                                    </div>
                                    <p className="text-[11px] font-medium text-slate-500">
                                        Last updated:{" "}
                                        {row.lastUpdated
                                            ? format(new Date(row.lastUpdated), "MMM dd, yyyy • HH:mm")
                                            : "Not submitted yet"}
                                    </p>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-primary/[0.05] hover:bg-primary/[0.05] border-b border-primary/15">
                                <TableHead className="font-bold text-xs uppercase tracking-wider text-primary px-6 py-3.5">
                                    Subject
                                </TableHead>
                                <TableHead className="font-bold text-xs uppercase tracking-wider text-primary text-center py-3.5">
                                    Assigned Teacher
                                </TableHead>
                                <TableHead className="font-bold text-xs uppercase tracking-wider text-primary text-center py-3.5">
                                    Submission Status
                                </TableHead>
                                <TableHead className="font-bold text-xs uppercase tracking-wider text-primary text-right px-6 py-3.5">
                                    Last Updated
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100">
                            {matrix.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={4}
                                        className="py-12 text-center text-sm font-semibold text-slate-500"
                                    >
                                        No subjects registered for this class arm yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                matrix.map((row: any) => (
                                    <TableRow
                                        key={row.subjectId}
                                        className="hover:bg-primary/[0.02] transition-colors"
                                    >
                                        <TableCell className="font-bold text-slate-900 py-4 px-6 text-sm">
                                            {row.subjectName}
                                        </TableCell>
                                        <TableCell className="text-center text-sm font-semibold text-slate-700">
                                            {row.teacherName}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <span
                                                className={cn(
                                                    "inline-flex items-center rounded-md px-2.5 py-0.5 font-bold text-[11px] uppercase tracking-wider border",
                                                    row.status === "APPROVED"
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : row.status === "PENDING"
                                                        ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                                )}
                                            >
                                                {row.status === "NOT_SUBMITTED"
                                                    ? "Not Submitted"
                                                    : row.status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right px-6">
                                            {row.lastUpdated ? (
                                                <div className="flex flex-col items-end">
                                                    <span className="font-semibold text-slate-700 text-xs">
                                                        {format(new Date(row.lastUpdated), "MMM dd, yyyy")}
                                                    </span>
                                                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                                                        {format(new Date(row.lastUpdated), "HH:mm")}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-xs font-medium text-slate-500">—</span>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            {/* Administrative Tip */}
            <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200">
                <p className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    Submission Guideline
                </p>
                <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                    Reports can be reviewed by school administrators even when some subjects are pending, but waiting for 100% subject submission guarantees accurate class totals, averages, and rankings.
                </p>
            </div>
        </div>
    );
}
