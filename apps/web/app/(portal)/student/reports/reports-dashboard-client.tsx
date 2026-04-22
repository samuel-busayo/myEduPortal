"use client";

import { useState, useMemo } from "react";
import { 
    FileText, 
    Download, 
    Eye, 
    Search, 
    Calendar, 
    Award,
    Clock,
    Lock,
    Loader2,
    Printer,
    ArrowUpRight,
    TrendingUp
} from "lucide-react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription 
} from "@/components/ui/dialog";
import { generateTermlyReportPDF } from "@/lib/report-export-utils";

interface StudentReportsDashboardProps {
    student: any;
    reports: any[];
    activeSession: any;
    activeTerm: any;
}

export function ReportsDashboardClient({ 
    student, 
    reports, 
    activeSession, 
    activeTerm 
}: StudentReportsDashboardProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [reportDetails, setReportDetails] = useState<any>(null);
    const [isFetching, setIsFetching] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);

    // Filter reports based on search
    const filteredReports = useMemo(() => {
        return reports.filter(report => 
            report.session.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            report.term.name.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [reports, searchQuery]);

    const fetchReportDetails = async (report: any) => {
        setIsFetching(true);
        setSelectedReport(report);
        try {
            const url = `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
            const res = await fetch(url);
            const data = await res.json();
            setReportDetails(data);
            setIsViewModalOpen(true);
        } catch (error) {
            console.error("Failed to fetch report details", error);
        } finally {
            setIsFetching(false);
        }
    };

    const handleDownloadReport = async (report: any) => {
        setIsFetching(true);
        setSelectedReport(report);
        try {
            const url = `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
            const res = await fetch(url);
            const data = await res.json();
            await generateTermlyReportPDF(data);
        } catch (error) {
            console.error("Failed to download PDF", error);
        } finally {
            setIsFetching(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-8 px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-700">
            {/* Header / Hero Section */}
            <div className="relative overflow-hidden rounded-[2.5rem] bg-white border-2 border-slate-100 shadow-xl p-8 md:p-12">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-primary font-bold text-[10px] tracking-[0.2em] leading-none mb-3">
                            <Clock className="h-4 w-4" /> Academic Progress Tracking
                        </div>
                        <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-none">
                            My Report Sheets
                        </h1>
                        <p className="text-slate-500 font-medium max-w-xl text-lg tracking-tight">
                            View and analyze your performance across all terms and academic sessions at <span className="text-primary font-bold">{student.school?.name}</span>.
                        </p>
                    </div>
                    
                    {/* Simple Stats Highlights */}
                    <div className="flex gap-4">
                        <div className="bg-slate-50 border border-slate-100 rounded-3xl p-6 min-w-[160px] shadow-sm group hover:border-primary/20 transition-all">
                            <p className="text-[10px] font-bold tracking-widest text-slate-400 mb-2 uppercase">Total Reports</p>
                            <div className="flex items-end gap-2">
                                <span className="text-4xl font-bold text-slate-900 tracking-tight">{reports.length}</span>
                                <TrendingUp className="h-5 w-5 text-green-500 mb-1" />
                            </div>
                        </div>
                        <div className="bg-primary/5 border border-primary/10 rounded-3xl p-6 min-w-[160px] shadow-sm group hover:border-primary/30 transition-all">
                            <p className="text-[10px] font-bold tracking-widest text-primary/60 mb-2 uppercase">Latest Status</p>
                            <div className="flex items-end gap-2">
                                <Badge className="bg-primary text-white font-bold rounded-lg mb-1 tracking-wider uppercase text-[10px]">Active</Badge>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Reports List Management Card */}
            <Card className="rounded-[2.5rem] border-2 border-slate-100 shadow-2xl overflow-hidden scroll-mt-6">
                <CardHeader className="bg-white px-10 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-8 border-b border-slate-100">
                    <div className="flex items-center gap-6">
                        <div className="h-14 w-14 bg-slate-900 rounded-2xl flex items-center justify-center shadow-lg">
                            <FileText className="h-7 w-7 text-indigo-400" />
                        </div>
                        <div>
                            <CardTitle className="text-2xl font-bold text-slate-900 tracking-tight">Academic Records</CardTitle>
                            <CardDescription className="font-semibold text-slate-400 text-xs tracking-widest uppercase mt-1">Official performance evaluations across sessions.</CardDescription>
                        </div>
                    </div>

                    <div className="relative group w-full sm:w-[320px]">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input 
                            className="bg-slate-50/50 border-slate-100 rounded-2xl pl-11 pr-4 py-6 font-bold text-sm tracking-tight focus:ring-primary/20 transition-all outline-none border-none shadow-inner"
                            placeholder="Search by session or term..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b border-slate-100 px-10">
                                <TableHead className="py-6 px-10 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Academic Target</TableHead>
                                <TableHead className="py-6 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Publication status</TableHead>
                                <TableHead className="py-6 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Date Logged</TableHead>
                                <TableHead className="py-6 px-10 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredReports.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="py-32 text-center">
                                        <div className="flex flex-col items-center justify-center gap-4">
                                            <div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center">
                                                <Search className="h-8 w-8 text-slate-200" />
                                            </div>
                                            <p className="font-bold text-slate-400 uppercase tracking-widest text-xs">No records found matching your search</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredReports.map((report) => {
                                    const isPublished = (report as any).isPublished;
                                    return (
                                        <TableRow key={report.id} className={`hover:bg-slate-50/30 transition-all duration-300 border-b border-slate-50 group font-semibold ${!isPublished ? "opacity-60" : ""}`}>
                                            <TableCell className="py-7 px-10">
                                                <div className="flex flex-col">
                                                    <span className="text-lg font-bold text-slate-900 tracking-tight">{report.term.name}</span>
                                                    <span className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase mt-1 flex items-center gap-2">
                                                        <Calendar className="h-3 w-3" /> {report.session.name}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-7 px-4">
                                                {isPublished ? (
                                                    <Badge className="bg-green-100 text-green-700 border-none font-bold uppercase text-[9px] tracking-widest px-3 py-1 rounded-md">
                                                       Official / Release
                                                    </Badge>
                                                ) : (
                                                    <Badge className="bg-slate-100 text-slate-400 border-none font-bold uppercase text-[9px] tracking-widest px-3 py-1 rounded-md flex items-center gap-1.5 w-fit">
                                                        <Lock className="h-3 w-3" /> Processing
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell className="py-7 px-4">
                                                <span className="text-sm font-semibold text-slate-400 tracking-tight">
                                                    {format(new Date(report.createdAt), "MMM d, yyyy")}
                                                </span>
                                            </TableCell>
                                            <TableCell className="py-7 px-10 text-right">
                                                <div className="flex items-center justify-end gap-3 group-hover:translate-x-0 transition-all duration-500">
                                                    <Button 
                                                        variant="ghost" 
                                                        size="sm"
                                                        className="rounded-xl font-bold uppercase text-[10px] tracking-widest text-slate-600 hover:text-primary hover:bg-primary/5 h-11 px-6 shadow-sm border border-slate-100"
                                                        onClick={() => fetchReportDetails(report)}
                                                        disabled={isFetching || !isPublished}
                                                    >
                                                        <Eye className="h-4 w-4 mr-2" />
                                                        Preview
                                                    </Button>
                                                    <Button 
                                                        variant="ghost"
                                                        size="sm" 
                                                        className="rounded-xl font-bold uppercase text-[10px] tracking-widest bg-slate-900 text-white hover:bg-slate-800 transition-all duration-300 shadow-xl h-11 px-8 active:scale-95 disabled:hover:bg-slate-900"
                                                        onClick={() => handleDownloadReport(report)}
                                                        disabled={isFetching || !isPublished}
                                                    >
                                                        {isFetching && selectedReport?.id === report.id ? (
                                                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                        ) : (
                                                            <Download className="h-4 w-4 mr-2" />
                                                        )}
                                                        {isFetching && selectedReport?.id === report.id ? "Working..." : "Export"}
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* View Report Modal (Consistent from main dashboard) */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
                    <div className="p-8 bg-slate-900 text-white">
                        <DialogHeader>
                            <DialogTitle className="text-3xl font-bold tracking-tight flex items-center gap-4">
                                <Award className="h-8 w-8 text-primary" />
                                {selectedReport?.term.name} Report Sheet
                            </DialogTitle>
                            <DialogDescription className="text-slate-400 font-semibold tracking-widest uppercase text-xs pt-1">
                                Academic Session: {selectedReport?.session.name}
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                    
                    <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto bg-white">
                        {reportDetails ? (
                            <div className="rounded-3xl border-2 border-slate-100 overflow-hidden shadow-sm">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                                            <TableHead className="font-bold text-[10px] uppercase tracking-widest px-8 py-5">Subject</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-5">CA</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-5">Exam</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-5">Total</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest py-5">Grade</TableHead>
                                            <TableHead className="text-right font-bold text-[10px] uppercase tracking-widest px-8 py-5">Remark</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {reportDetails.breakdown.map((row: any, i: number) => (
                                            <TableRow key={i} className="hover:bg-slate-50/50 transition-colors border-b last:border-none font-semibold">
                                                <TableCell className="font-bold text-slate-900 py-4 px-8 text-lg tracking-tight">{row.subject}</TableCell>
                                                <TableCell className="text-center font-bold text-slate-500">{row.ca1 || "-"}</TableCell>
                                                <TableCell className="text-center font-bold text-slate-500">{row.exam || "-"}</TableCell>
                                                <TableCell className="text-center">
                                                    <Badge className="bg-primary text-white font-bold rounded-lg shadow-sm border-none px-3 py-1">
                                                        {row.total}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-center font-bold text-xl text-primary underline decoration-primary/10 underline-offset-4">
                                                    {row.grade}
                                                </TableCell>
                                                <TableCell className="text-right font-bold text-[10px] uppercase tracking-widest text-slate-400 px-8">
                                                    {row.remark}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="text-center py-20 space-y-4">
                                <div className="h-20 w-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Loader2 className="h-10 w-10 animate-spin" />
                                </div>
                                <h4 className="text-2xl font-bold text-slate-800 uppercase tracking-tight">Fetching Details...</h4>
                            </div>
                        )}
                    </div>

                    <div className="p-8 bg-slate-50 border-t flex justify-end gap-3">
                        <Button variant="ghost" className="rounded-2xl font-bold uppercase text-xs tracking-widest px-8 h-12" onClick={() => setIsViewModalOpen(false)}>Close View</Button>
                        <Button 
                            className="rounded-2xl font-bold uppercase tracking-widest text-[10px] px-10 bg-primary hover:opacity-90 shadow-2xl text-white h-12 active:scale-95"
                            onClick={() => handleDownloadReport(selectedReport)}
                            disabled={isFetching}
                        >
                            <Printer className="h-4 w-4 mr-2" />
                            {isFetching ? "Syncing..." : "Print Sheet"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
