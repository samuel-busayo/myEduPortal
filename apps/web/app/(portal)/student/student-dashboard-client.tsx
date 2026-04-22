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
    ArrowUpRight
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
            <div className="relative overflow-hidden rounded-[2.5rem] bg-white border-2 border-primary shadow-sm text-slate-900 p-6 md:p-10">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-8">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-primary font-bold text-[10px] uppercase tracking-[0.2em] leading-none mb-3">
                            <BadgeCheck className="h-4 w-4" /> Official Student Portal
                        </div>
                        <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-none">
                            Welcome back, {student.user.name.split(' ')[0]}!
                        </h1>
                        <p className="text-slate-500 font-medium max-w-xl text-base tracking-tight">
                            Your academic journey at <span className="text-primary font-bold">{student.school?.name || "the academy"}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-3 mt-8">
                            <div className="px-5 py-2 rounded-xl bg-primary/5 text-primary text-[11px] font-bold flex items-center border border-primary/10 shadow-sm">
                                Session: <span className="ml-1.5 text-slate-900">{activeSession?.name || "N/A"}</span>
                            </div>
                            <div className="px-5 py-2 rounded-xl bg-slate-50 text-slate-600 text-[11px] font-bold flex items-center border border-slate-200 shadow-sm">
                                Term: <span className="ml-1.5 text-slate-900">{activeTerm?.name || "N/A"}</span>
                            </div>
                            <div className="px-5 py-2 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-bold flex items-center border border-amber-200 shadow-sm">
                                Enrolled: <span className="ml-1.5 text-slate-900">{student.class.name} {student.classArm?.name || ""}</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                        <Button 
                            className="shadow-lg bg-primary hover:bg-primary/90 text-white font-bold uppercase tracking-widest text-[10px] h-12 px-10 rounded-2xl transition-all hover:shadow-primary/20 active:scale-95" 
                            onClick={() => router.push('/student/reports')}
                        >
                             <FileText className="mr-2 h-4 w-4" /> View Full Reports
                        </Button>
                    </div>
                </div>
                
            </div>


            {/* My Report Sheets Section */}
            <Card id="report-sheets" className="rounded-[2.5rem] border-2 border-slate-100 shadow-xl overflow-hidden scroll-mt-8">
                <CardHeader className="bg-white px-10 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-slate-50">
                    <div className="flex items-center gap-6">
                        <div className="h-16 w-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center shadow-inner border border-primary/20">
                            <FileText className="h-8 w-8" />
                        </div>
                        <div>
                            <div className="flex items-center gap-3">
                                <CardTitle className="text-3xl font-bold text-slate-900 tracking-tight">Latest Report Sheets</CardTitle>
                                <Button variant="ghost" size="sm" className="rounded-xl text-[10px] font-bold tracking-widest text-primary hover:bg-primary/5 capitalize" onClick={() => router.push('/student/reports')}>
                                    Full Dashboard <ArrowUpRight className="ml-2 h-3 w-3" />
                                </Button>
                            </div>
                            <CardDescription className="font-semibold text-slate-500 tracking-tight text-sm">Review your most recent academic evaluations.</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0 bg-slate-50/30">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent border-b border-slate-100 px-8">
                                <TableHead className="py-5 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Term & Session</TableHead>
                                <TableHead className="py-5 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Class Info</TableHead>
                                <TableHead className="py-5 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Publication Date</TableHead>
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
                                                <span className="text-sm font-semibold text-slate-500">{format(new Date(report.createdAt), "PPP")}</span>
                                            </TableCell>
                                            <TableCell className="py-6 px-8 text-right">
                                                <div className="flex items-center justify-end gap-3 transition-all duration-500">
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
                                                    <Button 
                                                        variant="outline"
                                                        size="sm" 
                                                        className="rounded-xl font-bold uppercase text-[10px] tracking-widest border-2 border-primary/20 text-primary hover:bg-primary hover:text-white transition-all duration-300 shadow-sm h-10 px-6"
                                                        onClick={() => handleDownloadReport(report)}
                                                        disabled={isFetching || !isPublished}
                                                    >
                                                        {isFetching && selectedReport?.id === report.id ? (
                                                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                        ) : (
                                                            <Download className="h-4 w-4 mr-2" />
                                                        )}
                                                        {isFetching && selectedReport?.id === report.id ? "Working..." : "Export PDF"}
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

            {/* Mock Examinations Section */}
            {(mockExams && mockExams.length > 0) && (
                <Card className="rounded-[2.5rem] border-slate-200 shadow-lg overflow-hidden border-none outline-none">
                    <CardHeader className="bg-white px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                        <div className="flex items-center gap-5">
                            <div className="h-16 w-16 bg-amber-50 text-amber-600 rounded-[1.5rem] flex items-center justify-center shadow-inner border border-amber-100">
                                <FlaskConical className="h-8 w-8" />
                            </div>
                            <div>
                                <CardTitle className="text-3xl font-bold text-slate-900 tracking-tight">Mock Examinations</CardTitle>
                                <CardDescription className="font-semibold text-slate-400 capitalize tracking-widest text-[10px] mt-1">Practice assessment results and preparatory performance tracking.</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0 bg-amber-50/10">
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
                    </CardContent>
                </Card>
            )}

            {/* View Report Modal */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl rounded-[2rem] border-none shadow-2xl p-0 overflow-hidden">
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
                                        {reportDetails.breakdown.map((row: any, i: number) => (
                                            <TableRow key={i} className="hover:bg-slate-50/50 transition-colors border-b last:border-none font-medium">
                                                <TableCell className="font-bold text-slate-900 py-4 px-6 text-base tracking-tight">{row.subject}</TableCell>
                                                <TableCell className="text-center font-bold text-slate-500">{row.ca1 || "-"}</TableCell>
                                                <TableCell className="text-center font-bold text-slate-500">{row.exam || "-"}</TableCell>
                                                <TableCell className="text-center">
                                                    <Badge className="bg-primary text-white font-bold rounded-lg shadow-sm border-none px-3">
                                                        {row.total}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-center font-bold text-lg text-primary">
                                                    {row.grade}
                                                </TableCell>
                                                <TableCell className="text-right font-semibold text-[10px] uppercase tracking-widest text-slate-400 px-6">
                                                    {row.remark}
                                                </TableCell>
                                            </TableRow>
                                        ))}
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
