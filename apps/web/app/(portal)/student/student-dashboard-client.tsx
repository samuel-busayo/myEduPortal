"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
    Download, 
    FileText, 
    Award, 
    Calendar, 
    BookOpen, 
    ChevronRight,
    Eye,
    Printer,
    FlaskConical,
    BadgeCheck,
    Lock,
    Loader2,
    ArrowUpRight,
    BookOpenCheck,
    Monitor
} from "lucide-react";
import { format } from "date-fns";
import { generateTermlyReportPDF } from "@/lib/report-export-utils";
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription,
    DialogTrigger 
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StudentDashboardClientProps {
    student: any;
    activeSession: any;
    activeTerm: any;
    reports: any[];
    mockExams?: any[];
    subjectsCount: number;
}

export function StudentDashboardClient({ 
    student, 
    activeSession, 
    activeTerm, 
    reports,
    mockExams = [],
    subjectsCount 
}: StudentDashboardClientProps) {
    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [reportDetails, setReportDetails] = useState<any>(null);
    const [isFetching, setIsFetching] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const router = useRouter();

    const fetchReportDetails = async (report: any) => {
        setIsFetching(true);
        setSelectedReport(report);
        try {
            const url = report.isMock 
                ? `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}&mockId=${report.id}`
                : `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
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
            const url = report.isMock 
                ? `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}&mockId=${report.id}`
                : `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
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
            {/* Simplified Hero Section */}
            <div className="relative overflow-hidden rounded-2xl sm:rounded-[2.5rem] bg-white border-2 border-primary shadow-sm text-slate-900 p-6 sm:p-10">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-8">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-primary font-bold text-[10px] uppercase tracking-[0.2em] leading-none mb-3">
                            <BadgeCheck className="h-4 w-4" /> Official Student Portal
                        </div>
                        <h1 className="text-xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-none">
                            Welcome back, {student.user.name.split(' ')[0]}!
                        </h1>
                        <p className="text-slate-500 font-medium max-w-xl text-base tracking-tight">
                            Your academic journey at <span className="text-primary font-bold">{student.school?.name || "the academy"}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-6 sm:mt-8">
                            <div className="px-3 sm:px-5 py-2 rounded-xl bg-primary/5 text-primary text-[10px] sm:text-[11px] font-bold flex items-center border border-primary/10 shadow-sm">
                                Session: <span className="ml-1.5 text-slate-900">{activeSession?.name || "N/A"}</span>
                            </div>
                            <div className="px-3 sm:px-5 py-2 rounded-xl bg-slate-50 text-slate-600 text-[10px] sm:text-[11px] font-bold flex items-center border border-slate-200 shadow-sm">
                                Term: <span className="ml-1.5 text-slate-900">{activeTerm?.name || "N/A"}</span>
                            </div>
                            <div className="px-3 sm:px-5 py-2 rounded-xl bg-amber-50 text-amber-700 text-[10px] sm:text-[11px] font-bold flex items-center border border-amber-200 shadow-sm">
                                Enrolled: <span className="ml-1.5 text-slate-900">{student.class.name} {student.classArm?.name || ""}</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 w-full sm:w-auto mt-2 sm:mt-0 flex-wrap">
                        <Button 
                            className="shadow-lg bg-primary hover:bg-primary/90 text-white font-bold uppercase tracking-widest text-[10px] h-12 px-10 rounded-2xl transition-all hover:shadow-primary/20 active:scale-95 flex-1 sm:flex-none" 
                            onClick={() => router.push('/student/reports')}
                        >
                             <FileText className="mr-2 h-4 w-4" /> View Full Reports
                        </Button>
                        <Button 
                            variant="outline"
                            className="border-emerald-600/30 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-50 font-bold uppercase tracking-widest text-[10px] h-12 px-6 rounded-2xl transition-all flex-1 sm:flex-none" 
                            onClick={() => router.push('/student/cbt?hub=assignment')}
                        >
                             <BookOpenCheck className="mr-2 h-4 w-4" /> Assignment Hub
                        </Button>
                        <Button 
                            variant="outline"
                            className="border-primary/20 text-primary font-bold uppercase tracking-widest text-[10px] h-12 px-6 rounded-2xl transition-all hover:bg-primary/5 flex-1 sm:flex-none" 
                            onClick={() => router.push('/student/cbt?hub=exam')}
                        >
                             <Monitor className="mr-2 h-4 w-4" /> Test & Exam Hub
                        </Button>
                    </div>
                </div>
                
            </div>


            {/* My Report Sheets Section */}
            <Card id="report-sheets" className="rounded-2xl sm:rounded-[2.5rem] border-2 border-slate-100 shadow-xl overflow-hidden scroll-mt-8">
                <CardHeader className="bg-white px-4 sm:px-10 py-5 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 border-b border-slate-50">
                    <div className="flex items-center gap-3 sm:gap-6">
                        <div className="h-10 w-10 sm:h-16 sm:w-16 bg-primary/10 text-primary rounded-xl sm:rounded-2xl flex items-center justify-center shadow-inner border border-primary/20 shrink-0">
                            <FileText className="h-5 w-5 sm:h-8 sm:w-8" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <CardTitle className="text-xl sm:text-3xl font-bold text-slate-900 tracking-tight">Latest Report Sheets</CardTitle>
                                <Button variant="ghost" size="sm" className="rounded-xl text-[9px] font-bold tracking-widest text-primary hover:bg-primary/5 capitalize h-7 px-2" onClick={() => router.push('/student/reports')}>
                                    Full Dashboard <ArrowUpRight className="ml-1 h-2.5 w-2.5" />
                                </Button>
                            </div>
                            <CardDescription className="font-semibold text-slate-500 tracking-tight text-[10px] sm:text-sm">Review your most recent evaluations.</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0 bg-slate-50/30">
                    {/* Desktop View Table */}
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent border-b border-slate-100 px-8">
                                    <TableHead className="py-5 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Term & Session</TableHead>
                                    <TableHead className="py-5 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Status</TableHead>
                                    <TableHead className="py-5 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Date</TableHead>
                                    <TableHead className="py-5 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {reports.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="py-16 text-center">
                                            <div className="flex flex-col items-center justify-center space-y-3 opacity-40">
                                                <FileText className="h-12 w-12 text-slate-300" />
                                                <p className="italic font-bold text-slate-400">No reports have been published yet.</p>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    reports.map((report) => {
                                        const isPublished = (report as any).isPublished;
                                        return (
                                            <TableRow key={report.id} className={`bg-white/50 hover:bg-white transition-all duration-300 border-b border-slate-100 group ${!isPublished ? "opacity-75" : ""}`}>
                                                <TableCell className="py-6 px-8">
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-slate-900 text-lg leading-tight tracking-tight">{report.term.name}</span>
                                                        <span className="text-[10px] font-semibold text-slate-400 tracking-widest mt-1 uppercase">{report.session.name}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-6 px-4">
                                                    {isPublished ? (
                                                        <Badge className="bg-green-50 text-green-700 border-green-100 font-bold uppercase text-[10px] tracking-widest px-3 py-1">Published</Badge>
                                                    ) : (
                                                        <Badge className="bg-slate-100 text-slate-500 border-slate-200 font-bold uppercase text-[10px] tracking-widest px-3 py-1 flex items-center gap-1.5 w-fit">
                                                            <Lock className="h-3 w-3" /> Pending
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-6 px-4">
                                                    <span className="text-sm font-semibold text-slate-500">{report.term.endDate ? format(new Date(report.term.endDate), "PPP") : "—"}</span>
                                                </TableCell>
                                                <TableCell className="py-6 px-8 text-right">
                                                    <Button 
                                                        variant="ghost" 
                                                        size="sm"
                                                        className="rounded-xl font-bold uppercase text-[10px] tracking-widest text-slate-600 hover:text-primary hover:bg-primary/5 h-10 px-4"
                                                        onClick={() => fetchReportDetails(report)}
                                                        disabled={isFetching || !isPublished}
                                                    >
                                                        <Eye className="h-4 w-4 mr-2" />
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

                    {/* Mobile Card List */}
                    <div className="block md:hidden divide-y divide-slate-100">
                        {reports.length === 0 ? (
                            <div className="py-16 text-center bg-white/50">
                                <div className="flex flex-col items-center justify-center space-y-3 opacity-40">
                                    <FileText className="h-10 w-10 text-slate-300" />
                                    <p className="italic font-bold text-slate-400 text-sm px-10">No reports have been published yet for your profile.</p>
                                </div>
                            </div>
                        ) : (
                            reports.map((report) => {
                                const isPublished = (report as any).isPublished;
                                return (
                                    <div key={report.id} className={cn("p-4 bg-white space-y-3", !isPublished && "opacity-75 bg-slate-50/50")}>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className="font-bold text-slate-900 text-base leading-none">{report.term.name}</h4>
                                                <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mt-1.5">{report.session.name}</p>
                                            </div>
                                            {isPublished ? (
                                                <Badge className="bg-green-50 text-green-700 border-green-100 font-bold uppercase text-[8px] tracking-widest px-1.5 py-0.5">Published</Badge>
                                            ) : (
                                                <Badge className="bg-slate-100 text-slate-500 border-slate-200 font-bold uppercase text-[8px] tracking-widest px-1.5 py-0.5 flex items-center gap-1">
                                                    <Lock className="h-2 w-2" /> Pending
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 pt-1">
                                           <div className="flex items-center gap-1.5">
                                                <Calendar className="h-3 w-3" />
                                                <span>{report.term.endDate ? format(new Date(report.term.endDate), "MMM d, yyyy") : "—"}</span>
                                           </div>
                                        </div>
                                        <Button 
                                            className="w-full rounded-xl font-bold uppercase text-[9px] tracking-widest text-primary bg-primary/5 hover:bg-primary hover:text-white h-10 transition-all border border-primary/10"
                                            onClick={() => fetchReportDetails(report)}
                                            disabled={isFetching || !isPublished}
                                        >
                                            <Eye className="h-3.5 w-3.5 mr-1.5" />
                                            {isFetching && selectedReport?.id === report.id ? "Syncing..." : "View Results"}
                                        </Button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Mock Examinations Section */}
            {(mockExams && mockExams.length > 0) && (
                <Card className="rounded-[2.5rem] border-slate-200 shadow-lg overflow-hidden border-none outline-none">
                    <CardHeader className="bg-white px-6 sm:px-8 py-6 sm:py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                        <div className="flex items-center gap-4 sm:gap-5">
                            <div className="h-12 w-12 sm:h-16 sm:w-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shadow-inner border border-amber-100 shrink-0">
                                <FlaskConical className="h-6 w-6 sm:h-8 sm:w-8" />
                            </div>
                            <div>
                                <CardTitle className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Mock Examinations</CardTitle>
                                <CardDescription className="font-semibold text-slate-400 capitalize tracking-widest text-[9px] sm:text-[10px] mt-1">Preparatory assessment tracking.</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0 bg-amber-50/10">
                        {/* Desktop Mock Table */}
                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent border-b border-amber-100 px-8">
                                        <TableHead className="py-5 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-600/60">Exam Title</TableHead>
                                        <TableHead className="py-5 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-600/60 text-center">Subjects</TableHead>
                                        <TableHead className="py-5 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-600/60 text-center">Status</TableHead>
                                        <TableHead className="py-5 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-600/60 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {mockExams.map((mock) => (
                                        <TableRow key={mock.id} className="bg-white/50 hover:bg-white transition-all duration-300 border-b border-amber-50 group">
                                            <TableCell className="py-6 px-8">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-900 text-lg leading-tight tracking-tight">{mock.title}</span>
                                                    <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-widest mt-1">Preparatory Series</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge variant="outline" className="font-bold text-amber-700 border-amber-200 bg-amber-50">
                                                    {mock.subjectCount || "10+"} Components
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge className="bg-amber-100 text-amber-700 font-bold uppercase text-[9px] tracking-widest px-2 py-0.5 rounded-md">
                                                    Finalized
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-6 px-8 text-right">
                                                <Button 
                                                    variant="ghost" 
                                                    size="sm"
                                                    className="rounded-xl font-bold uppercase text-[10px] tracking-widest text-amber-600 hover:bg-amber-50"
                                                    onClick={() => fetchReportDetails({...mock, isMock: true})}
                                                    disabled={isFetching}
                                                >
                                                    <Eye className="h-4 w-4 mr-2" />
                                                    View Analysis
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        {/* Mobile Mock List */}
                        <div className="block md:hidden divide-y divide-amber-100">
                            {mockExams.map((mock) => (
                                <div key={mock.id} className="p-6 bg-white space-y-4">
                                    <div className="flex justify-between items-start gap-4">
                                        <div>
                                            <h4 className="font-bold text-slate-900 text-lg leading-none">{mock.title}</h4>
                                            <p className="text-[10px] font-bold text-amber-600 tracking-widest uppercase mt-2">Preparatory Series</p>
                                        </div>
                                        <Badge className="bg-amber-100 text-amber-700 font-bold uppercase text-[8px] tracking-widest px-2 py-0.5 shrink-0 whitespace-nowrap">
                                            Finalized
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-2 text-[11px] font-bold text-amber-700/70 bg-amber-50 w-fit px-3 py-1 rounded-lg border border-amber-100">
                                        <BookOpen className="h-3.5 w-3.5" />
                                        <span>{mock.subjectCount || "10+"} Components</span>
                                    </div>
                                    <Button 
                                        className="w-full rounded-xl font-bold uppercase text-[10px] tracking-widest text-amber-700 bg-amber-50 hover:bg-amber-100 h-11 transition-all border border-amber-200"
                                        onClick={() => fetchReportDetails({...mock, isMock: true})}
                                        disabled={isFetching}
                                    >
                                        <Eye className="h-4 w-4 mr-2" />
                                        {isFetching ? "Loading..." : "View Performance Analysis"}
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* View Report Modal */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl h-[90vh] max-h-[90vh] rounded-[1.5rem] sm:rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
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
                            <div className="rounded-2xl border-2 border-slate-100 overflow-hidden shadow-sm">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/80">
                                            <TableHead className="font-bold text-[10px] uppercase tracking-widest px-6 py-4">Subject</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest">CA</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest">Exam</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest">Total</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-widest">Grade</TableHead>
                                            <TableHead className="text-right font-bold text-[10px] uppercase tracking-widest px-6">Remark</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {(reportDetails.scores ?? []).map((score: any, i: number) => {
                                            const rules = reportDetails.gradingSystem?.rules ?? [];
                                            const total = score.totalScore ?? null;
                                            const matched = rules.sort((a: any, b: any) => b.minScore - a.minScore).find((r: any) => total !== null && total >= r.minScore && total <= r.maxScore);
                                            return (
                                                <TableRow key={i} className="hover:bg-slate-50/50 transition-colors border-b last:border-none font-medium">
                                                    <TableCell className="font-bold text-slate-900 py-3 sm:py-4 px-3 sm:px-6 text-sm sm:text-base tracking-tight">{score.subject?.name ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-500 text-xs sm:text-base">{score.caScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-500 text-xs sm:text-base">{score.examScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge className="bg-primary text-white font-bold rounded-lg shadow-sm border-none px-2 sm:px-3 text-[10px] sm:text-sm">
                                                            {score.totalScore ?? "—"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center font-bold text-base sm:text-lg text-primary">
                                                        {matched?.grade ?? "—"}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-[9px] sm:text-[10px] uppercase tracking-widest text-slate-400 px-3 sm:px-6">
                                                        {matched?.remark ?? "—"}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="text-center py-12 space-y-4">
                                <div className="h-20 w-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Printer className="h-10 w-10 animate-pulse" />
                                </div>
                                <h4 className="text-xl font-bold text-slate-800">Loading Report...</h4>
                            </div>
                        )}
                    </div>

                    <div className="p-6 bg-slate-50 border-t flex justify-end gap-3">
                        <Button variant="ghost" className="rounded-xl font-bold" onClick={() => setIsViewModalOpen(false)}>Close</Button>
                        <Button 
                            className="rounded-xl font-bold uppercase tracking-widest text-xs px-8 bg-primary hover:opacity-90 shadow-lg text-white"
                            onClick={() => handleDownloadReport(selectedReport)}
                            disabled={isFetching}
                        >
                            <Printer className="h-4 w-4 mr-2" />
                            {isFetching ? "Syncing..." : "Print Official Copy"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
