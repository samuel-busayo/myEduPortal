"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Calendar, Award, Lock, Loader2, Eye, Download, User, Printer } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { toast } from "sonner";

interface ParentReportsClientProps {
    students: any[];
    activeStudentId: string;
    reports: any[];
}

export function ParentReportsClient({ students, activeStudentId, reports }: ParentReportsClientProps) {
    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [reportDetails, setReportDetails] = useState<any>(null);
    const [isFetching, setIsFetching] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);

    const activeStudent = students.find(s => s.id === activeStudentId) || students[0];

    const fetchReportDetails = async (report: any) => {
        setIsFetching(true);
        setSelectedReport(report);
        try {
            const url = `/api/student/reports/details?studentId=${activeStudent.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
            const res = await fetch(url);
            const data = await res.json();
            setReportDetails(data);
            setIsViewModalOpen(true);
        } catch (error) {
            console.error("Failed to fetch report details", error);
            toast.error("Failed to fetch report card details.");
        } finally {
            setIsFetching(false);
        }
    };

    const handleDownloadReport = async (report: any) => {
        setIsFetching(true);
        setSelectedReport(report);
        try {
            const url = `/api/student/reports/details?studentId=${activeStudent.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
            const res = await fetch(url);
            const data = await res.json();
            
            const studentName = `${activeStudent.lastName}_${activeStudent.firstName}`;
            const filename = `${studentName}_Report_Sheet.pdf`;
            
            const exportRes = await fetch("/api/export/report-pdf", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reports: [data], filename }),
            });
            
            if (!exportRes.ok) {
                const err = await exportRes.json().catch(() => ({}));
                throw new Error(err?.message ?? "Failed to generate PDF");
            }
            
            const blob = await exportRes.blob();
            const blobUrl = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = blobUrl;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
            URL.revokeObjectURL(blobUrl);
            
            toast.success("Report Sheet downloaded successfully!");
        } catch (error: any) {
            console.error("Failed to download PDF", error);
            toast.error(`Failed to download report sheet: ${error?.message ?? "Unknown error"}`);
        } finally {
            setIsFetching(false);
        }
    };

    return (
        <div className="space-y-8">
            {/* Child Selector Tabs */}
            {students.length > 1 && (
                <div className="flex gap-2 flex-wrap border-b pb-4">
                    {students.map((student) => {
                        const isActive = student.id === activeStudentId;
                        return (
                            <Button
                                key={student.id}
                                asChild
                                variant={isActive ? "default" : "outline"}
                                className="rounded-xl h-10 font-bold active:scale-95 text-xs"
                            >
                                <Link href={`/parent/dashboard/reports?studentId=${student.id}`}>
                                    <User className="w-3.5 h-3.5 mr-1" /> {student.firstName} {student.lastName}
                                </Link>
                            </Button>
                        );
                    })}
                </div>
            )}

            {/* List */}
            <div className="space-y-6">
                <h2 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2">
                    <Printer className="h-5 w-5 text-primary" /> Published Report Sheets for {activeStudent.firstName}
                </h2>

                <Card className="rounded-xl sm:rounded-[2.5rem] border-2 border-slate-100 shadow-2xl overflow-hidden">
                    <CardHeader className="bg-white px-4 sm:px-10 py-5 sm:py-8 border-b border-slate-100">
                        <div>
                            <CardTitle className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Academic Evaluations</CardTitle>
                            <CardDescription className="font-semibold text-slate-400 text-xs tracking-widest uppercase mt-1">Official Termly Cards.</CardDescription>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b border-slate-100">
                                    <TableHead className="py-4 px-6 font-bold text-[10px] uppercase tracking-wider text-slate-400">Academic Target</TableHead>
                                    <TableHead className="py-4 px-4 font-bold text-[10px] uppercase tracking-wider text-slate-400">Status</TableHead>
                                    <TableHead className="py-4 px-6 font-bold text-[10px] uppercase tracking-wider text-slate-400 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {reports.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={3} className="py-20 text-center text-slate-400 font-semibold">
                                            No published report cards available for this student.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    reports.map((report) => (
                                        <TableRow key={report.id} className="hover:bg-slate-50/30 transition-all duration-300 border-b border-slate-50">
                                            <TableCell className="py-4 px-6">
                                                <div className="flex flex-col">
                                                    <span className="text-md sm:text-lg font-bold text-slate-900 tracking-tight">{report.term.name}</span>
                                                    <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 tracking-widest uppercase mt-1 flex items-center gap-1.5">
                                                        <Calendar className="h-3 w-3" /> {report.session.name}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-4 px-4">
                                                <Badge className="bg-green-100 text-green-700 border-none font-bold uppercase text-[9px] tracking-widest px-3 py-1 rounded-md">
                                                    Released
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-4 px-6 text-right space-x-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={isFetching}
                                                    onClick={() => fetchReportDetails(report)}
                                                    className="rounded-xl font-bold uppercase text-[10px] tracking-widest text-slate-600 hover:text-primary h-10 px-4 border border-slate-200"
                                                >
                                                    {isFetching && selectedReport?.id === report.id ? (
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                                                    ) : (
                                                        <Eye className="h-3.5 w-3.5 mr-1" />
                                                    )}
                                                    Preview
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    disabled={isFetching}
                                                    onClick={() => handleDownloadReport(report)}
                                                    className="rounded-xl font-bold uppercase text-[10px] tracking-widest bg-primary hover:bg-primary/95 text-white h-10 px-4 shadow-sm"
                                                >
                                                    {isFetching && selectedReport?.id === report.id ? (
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                                                    ) : (
                                                        <Download className="h-3.5 w-3.5 mr-1" />
                                                    )}
                                                    Download
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>

            {/* View Modal */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl h-[90vh] max-h-[90vh] rounded-2xl border-none shadow-2xl p-0 overflow-hidden flex flex-col bg-white">
                    <div className="p-6 text-white shrink-0" style={{ backgroundColor: activeStudent.school?.themePrimary || "#0f172a" }}>
                        <DialogHeader>
                            <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-3 text-white">
                                <Award className="h-6 w-6 text-white/90" />
                                {selectedReport?.term.name} Report Card
                            </DialogTitle>
                            <DialogDescription className="text-white/60 font-bold tracking-widest uppercase text-xs pt-1">
                                Session: {selectedReport?.session.name}
                            </DialogDescription>
                        </DialogHeader>
                    </div>

                    <div className="p-6 space-y-6 flex-1 overflow-y-auto bg-white">
                        {reportDetails ? (
                            <div className="rounded-2xl border-2 border-slate-100 overflow-hidden shadow-sm">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                                            <TableHead className="font-bold text-[10px] uppercase tracking-widest px-6 py-4">Subject</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-4">CA</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-4">Exam</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-4">Total</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-4">Grade</TableHead>
                                            <TableHead className="text-right font-bold text-[10px] uppercase tracking-widest px-6 py-4">Remark</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {(reportDetails.scores ?? []).map((score: any, i: number) => {
                                            const rules = reportDetails.gradingSystem?.rules ?? [];
                                            const total = score.totalScore ?? null;
                                            const matched = rules.sort((a: any, b: any) => b.minScore - a.minScore).find((r: any) => total !== null && total >= r.minScore && total <= r.maxScore);
                                            return (
                                                <TableRow key={i} className="hover:bg-slate-50/50 transition-colors border-b last:border-none font-medium">
                                                    <TableCell className="font-bold text-slate-900 py-3.5 px-6 text-sm">{score.subject?.name ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-500 text-xs">{score.caScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-500 text-xs">{score.examScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge className="bg-primary text-white font-bold rounded-lg shadow-sm border-none px-2 text-[10px]">
                                                            {score.totalScore ?? "—"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center font-bold text-base text-primary">
                                                        {matched?.grade ?? "—"}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-[10px] uppercase tracking-widest text-slate-400 px-6">
                                                        {matched?.remark ?? "—"}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="text-center py-20 space-y-4">
                                <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Loader2 className="h-8 w-8 animate-spin" />
                                </div>
                                <h4 className="text-xl font-bold text-slate-800 uppercase tracking-tight">Fetching Details...</h4>
                            </div>
                        )}
                    </div>

                    <div className="p-4 bg-slate-50 border-t flex justify-end gap-3 shrink-0">
                        <Button variant="outline" className="rounded-xl font-bold uppercase text-xs tracking-widest px-6 h-11" onClick={() => setIsViewModalOpen(false)}>Close</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
