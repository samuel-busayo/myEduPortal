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
    TrendingUp,
    Filter
} from "lucide-react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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
    const [selectedSession, setSelectedSession] = useState("all");
    const [selectedTerm, setSelectedTerm] = useState("all");
    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [reportDetails, setReportDetails] = useState<any>(null);
    const [isFetching, setIsFetching] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);

    // Get unique sessions and terms from reports for the filters
    const uniqueSessions = useMemo(() => {
        const sessions = reports.map(r => r.session.name);
        return Array.from(new Set(sessions));
    }, [reports]);

    const uniqueTerms = useMemo(() => {
        const terms = reports.map(r => r.term.name);
        return Array.from(new Set(terms));
    }, [reports]);

    // Filter reports based on selections
    const filteredReports = useMemo(() => {
        return reports.filter(report => {
            const sessionMatch = selectedSession === "all" || report.session.name === selectedSession;
            const termMatch = selectedTerm === "all" || report.term.name === selectedTerm;
            return sessionMatch && termMatch;
        });
    }, [reports, selectedSession, selectedTerm]);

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

    const schoolThemeColor = student.school?.themePrimary || "#1d4ed8";

    return (
        <div className="max-w-7xl mx-auto space-y-8 px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-700">
            {/* Header / Hero Section */}
            <div 
                className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white shadow-sm p-6 sm:p-8"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-primary font-bold text-[10px] tracking-[0.2em] uppercase leading-none">
                            <Clock className="h-4 w-4" /> Academic Progress Tracking
                        </div>
                        <h1 className="text-xl sm:text-3xl font-black tracking-tight text-slate-900 leading-none uppercase">
                            My Report Sheets
                        </h1>
                        <p className="text-slate-500 font-medium max-w-xl text-xs sm:text-sm tracking-tight">
                            View official academic performance and report cards across all terms at <span className="text-primary font-bold">{student.school?.name}</span>.
                        </p>
                    </div>
                    
                    {/* Simple Stats Highlights */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="bg-slate-50 border border-slate-100 rounded-xl sm:rounded-3xl p-3 sm:p-6 sm:min-w-[160px] shadow-sm group hover:border-primary/20 transition-all flex sm:flex-col items-center sm:items-start justify-between">
                            <p className="text-[8px] sm:text-[10px] font-bold tracking-widest text-slate-400 sm:mb-2 uppercase">Total Reports</p>
                            <div className="flex items-end gap-1.5">
                                <span className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight">{reports.length}</span>
                                <TrendingUp className="h-4 w-4 text-green-500 mb-1" />
                            </div>
                        </div>
                        <div className="bg-primary/5 border border-primary/10 rounded-xl sm:rounded-3xl p-3 sm:p-6 sm:min-w-[160px] shadow-sm group hover:border-primary/30 transition-all flex sm:flex-col items-center sm:items-start justify-between">
                            <p className="text-[8px] sm:text-[10px] font-bold tracking-widest text-primary/60 sm:mb-2 uppercase">Latest Status</p>
                            <div className="flex items-end gap-1.5">
                                <Badge className="bg-primary text-white font-bold rounded-lg sm:mb-1 tracking-wider uppercase text-[8px] sm:text-[10px] px-2 py-0.5">Active</Badge>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <Card className="rounded-xl sm:rounded-[2.5rem] border-2 border-slate-100 shadow-2xl overflow-hidden scroll-mt-6">
                <CardHeader className="bg-white px-4 sm:px-10 py-5 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-8 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                        <div>
                            <CardTitle className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Academic Records</CardTitle>
                            <CardDescription className="font-semibold text-slate-400 text-[9px] sm:text-xs tracking-widest uppercase mt-1">Official evaluations.</CardDescription>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
                        <Select value={selectedSession} onValueChange={setSelectedSession}>
                            <SelectTrigger className="w-full sm:w-[180px] bg-slate-50/50 border-slate-100 rounded-xl sm:rounded-2xl h-10 sm:h-11 font-semibold text-slate-600 focus:ring-primary/20 text-xs">
                                <Filter className="h-3.5 w-3.5 mr-2 text-slate-400" />
                                <SelectValue placeholder="Session" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-slate-100">
                                <SelectItem value="all" className="text-xs">All Sessions</SelectItem>
                                {uniqueSessions.map(session => (
                                    <SelectItem key={session} value={session} className="text-xs">{session}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                            <SelectTrigger className="w-full sm:w-[160px] bg-slate-50/50 border-slate-100 rounded-xl sm:rounded-2xl h-10 sm:h-11 font-semibold text-slate-600 focus:ring-primary/20 text-xs">
                                <SelectValue placeholder="Term" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-slate-100">
                                <SelectItem value="all" className="text-xs">All Terms</SelectItem>
                                {uniqueTerms.map(term => (
                                    <SelectItem key={term} value={term} className="text-xs">{term}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    {/* Desktop View Table */}
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b border-slate-100 px-3 sm:px-10">
                                    <TableHead className="py-4 sm:py-6 px-3 sm:px-10 font-bold text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-slate-400">Academic Target</TableHead>
                                    <TableHead className="py-4 sm:py-6 px-2 sm:px-4 font-bold text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-slate-400">Publication status</TableHead>
                                    <TableHead className="py-4 sm:py-6 px-2 sm:px-4 font-bold text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-slate-400">Date Logged</TableHead>
                                    <TableHead className="py-4 sm:py-6 px-3 sm:px-10 font-bold text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-slate-400 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredReports.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="py-32 text-center">
                                            <div className="flex flex-col items-center justify-center gap-4">
                                                <div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center">
                                                    <Filter className="h-8 w-8 text-slate-200" />
                                                </div>
                                                <p className="font-bold text-slate-400 uppercase tracking-widest text-xs">No records found for the selected filters</p>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredReports.map((report) => {
                                        const isPublished = (report as any).isPublished;
                                        return (
                                            <TableRow key={report.id} className={`hover:bg-slate-50/30 transition-all duration-300 border-b border-slate-50 group font-semibold ${!isPublished ? "opacity-60" : ""}`}>
                                                <TableCell className="py-4 sm:py-7 px-3 sm:px-10">
                                                    <div className="flex flex-col">
                                                        <span className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">{report.term.name}</span>
                                                        <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase mt-0.5 sm:mt-1 flex items-center gap-1 sm:gap-2">
                                                            <Calendar className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> {report.session.name}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-4 sm:py-7 px-2 sm:px-4">
                                                    {isPublished ? (
                                                        <Badge className="bg-green-100 text-green-700 border-none font-bold uppercase text-[8px] sm:text-[9px] tracking-widest px-2 sm:px-3 py-1 rounded-md">
                                                            Official / Release
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-slate-100 text-slate-400 border-none font-bold uppercase text-[8px] sm:text-[9px] tracking-widest px-2 sm:px-3 py-1 rounded-md flex items-center gap-1 sm:gap-1.5 w-fit">
                                                            <Lock className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> Processing
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-4 sm:py-7 px-2 sm:px-4">
                                                    <span className="text-xs sm:text-sm font-semibold text-slate-400 tracking-tight">
                                                        {report.term.endDate ? format(new Date(report.term.endDate), "MMM d, yyyy") : "—"}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="py-4 sm:py-7 px-3 sm:px-10 text-right">
                                                    <Button 
                                                        variant="ghost" 
                                                        size="sm"
                                                        className="rounded-xl font-bold uppercase text-[9px] sm:text-[10px] tracking-widest text-slate-600 hover:text-primary hover:bg-primary/5 h-9 sm:h-11 px-4 sm:px-6 shadow-sm border border-slate-100"
                                                        onClick={() => fetchReportDetails(report)}
                                                        disabled={isFetching || !isPublished}
                                                    >
                                                        {isFetching && selectedReport?.id === report.id ? (
                                                            <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 animate-spin mr-1.5 sm:mr-2" />
                                                        ) : (
                                                            <Eye className="h-3 w-3 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
                                                        )}
                                                        {isFetching && selectedReport?.id === report.id ? "Loading..." : "Preview"}
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="block md:hidden divide-y divide-slate-100">
                        {filteredReports.length === 0 ? (
                            <div className="py-32 text-center bg-white/50">
                                <div className="flex flex-col items-center justify-center gap-4">
                                    <div className="h-12 w-12 bg-slate-50 rounded-full flex items-center justify-center">
                                        <Filter className="h-6 w-6 text-slate-200" />
                                    </div>
                                    <p className="font-bold text-slate-400 uppercase tracking-widest text-[10px] px-10">No records found for the selected filters</p>
                                </div>
                            </div>
                        ) : (
                            filteredReports.map((report) => {
                                const isPublished = (report as any).isPublished;
                                return (
                                    <div key={report.id} className={cn("p-4 bg-white space-y-3", !isPublished && "opacity-60")}>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className="font-bold text-slate-900 text-base leading-none tracking-tight">{report.term.name}</h4>
                                                <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mt-1.5">{report.session.name}</p>
                                            </div>
                                            {isPublished ? (
                                                <Badge className="bg-green-100 text-green-700 border-none font-bold uppercase text-[7px] tracking-widest px-1.5 py-0.5 rounded-sm">
                                                    Official
                                                </Badge>
                                            ) : (
                                                <Badge className="bg-slate-100 text-slate-400 border-none font-bold uppercase text-[7px] tracking-widest px-1.5 py-0.5 rounded-sm flex items-center gap-1">
                                                    <Lock className="h-2 w-2" /> Processing
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 pt-0.5">
                                            <Calendar className="h-3 w-3" />
                                            <span>{report.term.endDate ? format(new Date(report.term.endDate), "MMM d, yyyy") : "—"}</span>
                                        </div>
                                        <Button 
                                            className="w-full rounded-xl font-bold uppercase text-[9px] tracking-widest text-primary bg-primary/5 hover:bg-primary hover:text-white h-10 transition-all border border-primary/10 shadow-sm"
                                            onClick={() => fetchReportDetails(report)}
                                            disabled={isFetching || !isPublished}
                                        >
                                            {isFetching && selectedReport?.id === report.id ? (
                                                <><Loader2 className="h-3 w-3 animate-spin mr-1.5" /> Processing...</>
                                            ) : (
                                                <><Eye className="h-3 w-3 mr-1.5" /> View Report Sheet</>
                                            )}
                                        </Button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* View Report Modal (Consistent from main dashboard) */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl h-[90vh] max-h-[90vh] rounded-xl sm:rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-8 text-white shrink-0" style={{ backgroundColor: student.school?.themePrimary || "#0f172a" }}>
                        <DialogHeader>
                            <DialogTitle className="text-xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5 sm:gap-4">
                                <Award className="h-5 w-5 sm:h-8 sm:w-8 text-white/90" />
                                {selectedReport?.term.name} Report Sheet
                            </DialogTitle>
                            <DialogDescription className="text-white/60 font-bold tracking-widest uppercase text-[8px] sm:text-xs pt-0.5 sm:pt-1">
                                Session: {selectedReport?.session.name}
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                    
                    <div className="p-3 sm:p-8 space-y-4 sm:space-y-8 flex-1 overflow-y-auto bg-white">
                        {reportDetails ? (
                            <div className="rounded-3xl border-2 border-slate-100 overflow-hidden shadow-sm">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                                            <TableHead className="font-bold text-[9px] sm:text-[10px] uppercase tracking-widest px-2 sm:px-8 py-3 sm:py-5">Subject</TableHead>
                                            <TableHead className="text-center font-bold text-[9px] sm:text-[10px] uppercase tracking-widest py-3 sm:py-5">CA</TableHead>
                                            <TableHead className="text-center font-bold text-[9px] sm:text-[10px] uppercase tracking-widest py-3 sm:py-5">Exam</TableHead>
                                            <TableHead className="text-center font-bold text-[9px] sm:text-[10px] uppercase tracking-widest py-3 sm:py-5">Total</TableHead>
                                            <TableHead className="text-center font-bold text-[9px] sm:text-[10px] uppercase tracking-widest py-3 sm:py-5">Grade</TableHead>
                                            <TableHead className="text-right font-bold text-[9px] sm:text-[10px] uppercase tracking-widest px-2 sm:px-8 py-3 sm:py-5">Remark</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {(reportDetails.scores ?? []).map((score: any, i: number) => {
                                            const rules = reportDetails.gradingSystem?.rules ?? [];
                                            const total = score.totalScore ?? null;
                                            const matched = rules.sort((a: any, b: any) => b.minScore - a.minScore).find((r: any) => total !== null && total >= r.minScore && total <= r.maxScore);
                                            return (
                                                <TableRow key={i} className="hover:bg-slate-50/50 transition-colors border-b last:border-none font-medium">
                                                    <TableCell className="font-bold text-slate-900 py-3 sm:py-4 px-2 sm:px-8 text-xs sm:text-sm tracking-tight">{score.subject?.name ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-500 text-[10px] sm:text-xs">{score.caScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-500 text-[10px] sm:text-xs">{score.examScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge className="bg-primary text-white font-bold rounded-lg shadow-sm border-none px-2 text-[9px] sm:text-[10px]">
                                                            {score.totalScore ?? "—"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center font-bold text-sm sm:text-base text-primary">
                                                        {matched?.grade ?? "—"}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-[8px] sm:text-[9px] uppercase tracking-widest text-slate-400 px-2 sm:px-8">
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
                                <div className="h-20 w-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Loader2 className="h-10 w-10 animate-spin" />
                                </div>
                                <h4 className="text-2xl font-bold text-slate-800 uppercase tracking-tight">Fetching Details...</h4>
                            </div>
                        )}
                    </div>

                    <div className="p-2 bg-slate-50 border-t flex justify-end gap-3">
                        <Button variant="ghost" className="rounded-2xl font-bold uppercase text-xs tracking-widest px-8 h-12" onClick={() => setIsViewModalOpen(false)}>Close</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
