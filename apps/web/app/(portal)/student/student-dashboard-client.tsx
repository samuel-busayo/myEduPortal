"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
    Download, 
    FileText, 
    GraduationCap, 
    Award, 
    Calendar, 
    BookOpen, 
    ChevronRight,
    Eye,
    Printer,
    FlaskConical,
    BadgeCheck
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
        <div className="max-w-7xl mx-auto space-y-8 px-4 sm:px-6 lg:px-8 py-8">
            {/* ID Card & Summary Section */}
            <div className="grid lg:grid-cols-3 gap-8">
                {/* Premium ID Card */}
                <div className="lg:col-span-1 relative bg-slate-900 rounded-[2.5rem] overflow-hidden shadow-2xl group border border-slate-800 transition-all duration-500 hover:shadow-primary/20">
                    <div className="absolute top-0 right-0 p-8 pointer-events-none opacity-20 transition-opacity duration-500 group-hover:opacity-40">
                        <GraduationCap className="h-32 w-32 text-indigo-400" />
                    </div>
                    
                    <div className="relative z-10 p-8 h-full flex flex-col justify-between">
                        <div>
                            <div className="flex justify-between items-start mb-8">
                                <div className="h-16 w-16 bg-gradient-to-br from-indigo-500 to-primary rounded-2xl flex items-center justify-center p-0.5 shadow-lg group-hover:scale-110 transition-transform duration-500">
                                    <div className="w-full h-full bg-slate-900 rounded-[0.9rem] flex items-center justify-center font-black text-2xl text-white">
                                        {student.user.name.substring(0, 2).toUpperCase()}
                                    </div>
                                </div>
                                <div className="flex flex-col items-end gap-2">
                                    <Badge variant="secondary" className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 px-3 py-1 font-bold tracking-wider">
                                        {student.status}
                                    </Badge>
                                </div>
                            </div>
                            
                            <div className="space-y-1">
                                <h2 className="text-3xl font-black text-white tracking-tight leading-tight">
                                    {student.user.name.split(' ')[0]} <br /> 
                                    <span className="text-slate-400 font-medium">{student.user.name.split(' ').slice(1).join(' ')}</span>
                                </h2>
                                <p className="text-indigo-400/90 font-bold text-sm tracking-widest uppercase mt-4">#{student.admissionNumber}</p>
                            </div>
                        </div>
                        
                        <div className="mt-12 grid grid-cols-2 gap-4">
                            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 group-hover:border-indigo-500/30 transition-colors duration-500">
                                <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-1.5">Class</p>
                                <p className="font-bold text-lg text-white">{student.class.name}</p>
                            </div>
                            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 group-hover:border-indigo-500/30 transition-colors duration-500">
                                <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-1.5">Arm</p>
                                <p className="font-bold text-lg text-white">{student.classArm?.name || "N/A"}</p>
                            </div>
                        </div>
                    </div>
                    
                    {/* Decorative accent */}
                    <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-600 via-primary to-indigo-600" />
                </div>

                {/* Status Widgets */}
                <div className="lg:col-span-2 grid sm:grid-cols-2 gap-6">
                    {/* Active Term Card */}
                    <Card className="rounded-[2.5rem] border-slate-100 shadow-sm overflow-hidden group hover:shadow-xl transition-all duration-500">
                        <CardContent className="p-8 flex flex-col h-full justify-between">
                            <div className="flex items-start justify-between">
                                <div className="space-y-2">
                                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Active Term</p>
                                    <h3 className="text-3xl font-black text-slate-900">{activeTerm?.name || "Not Set"}</h3>
                                    <p className="text-sm font-medium text-slate-500">{activeSession?.name || "No Active Session"}</p>
                                </div>
                                <div className="h-14 w-14 bg-indigo-50 text-indigo-600 rounded-[1.25rem] flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all duration-500 shadow-sm group-hover:rotate-6">
                                    <Calendar className="h-6 w-6" />
                                </div>
                            </div>
                            <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                                <div className="flex flex-col">
                                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider">Academic Year</span>
                                    <span className="text-sm font-bold text-slate-700">{activeSession?.name || "N/A"}</span>
                                </div>
                                <Badge className="bg-emerald-50 text-emerald-600 hover:bg-emerald-50 border-emerald-100 font-bold px-3 py-1">
                                    Current
                                </Badge>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Academic Progress */}
                    <Card className="rounded-[2.5rem] border-slate-100 shadow-sm overflow-hidden group hover:shadow-xl transition-all duration-500">
                        <CardContent className="p-8 flex flex-col h-full justify-between">
                            <div className="flex items-start justify-between">
                                <div className="space-y-2">
                                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Curriculum</p>
                                    <h3 className="text-3xl font-black text-slate-900">{subjectsCount} Subjects</h3>
                                    <p className="text-sm font-medium text-slate-500">Enrolled for this term</p>
                                </div>
                                <div className="h-14 w-14 bg-amber-50 text-amber-600 rounded-[1.25rem] flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-all duration-500 shadow-sm group-hover:rotate-6">
                                    <BookOpen className="h-6 w-6" />
                                </div>
                            </div>
                            <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                                <div className="flex flex-col">
                                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider">Scores Recorded</span>
                                    <span className="text-sm font-bold text-slate-700">{student._count.scores} entries</span>
                                </div>
                                <div className="p-2 bg-slate-50 rounded-lg">
                                    <ChevronRight className="h-4 w-4 text-slate-400" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Reports Section */}
            <Card className="rounded-[2.5rem] border-slate-200 shadow-lg overflow-hidden border-none outline-none">
                <CardHeader className="bg-white px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        <div className="h-14 w-14 bg-slate-50 text-slate-900 rounded-[1.25rem] flex items-center justify-center shadow-inner border border-slate-100">
                            <Award className="h-6 w-6" />
                        </div>
                        <div>
                            <CardTitle className="text-2xl font-black text-slate-900 tracking-tight">Academic Performance Logs</CardTitle>
                            <CardDescription className="font-semibold text-slate-500 mt-1">Official termly report sheets published by the administration.</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0 bg-slate-50/30">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent border-b border-slate-100 px-8">
                                <TableHead className="py-5 px-8 font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">Term & Session</TableHead>
                                <TableHead className="py-5 px-4 font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">Class Info</TableHead>
                                <TableHead className="py-5 px-4 font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">Publication Date</TableHead>
                                <TableHead className="py-5 px-8 font-black text-[10px] uppercase tracking-[0.2em] text-slate-400 text-right">Actions</TableHead>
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
                                reports.map((report) => (
                                    <TableRow key={report.id} className="bg-white/50 hover:bg-white transition-all duration-300 border-b border-slate-100 group">
                                        <TableCell className="py-6 px-8">
                                            <div className="flex flex-col">
                                                <span className="font-black text-slate-900 text-lg leading-tight">{report.term.name}</span>
                                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">{report.session.name}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-6 px-4">
                                            <Badge variant="outline" className="font-black text-slate-600 border-slate-200 bg-white">
                                                {student.class.name} {student.classArm?.name || ""}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="py-6 px-4">
                                            <span className="text-sm font-bold text-slate-500 italic">{format(new Date(report.createdAt), "PPP")}</span>
                                        </TableCell>
                                        <TableCell className="py-6 px-8 text-right">
                                            <div className="flex items-center justify-end gap-3">
                                                <Button 
                                                    variant="ghost" 
                                                    size="sm"
                                                    className="rounded-xl font-bold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
                                                    onClick={() => fetchReportDetails(report)}
                                                    disabled={isFetching}
                                                >
                                                    <Eye className="h-4 w-4 mr-2" />
                                                    {isFetching && selectedReport?.id === report.id ? "Loading..." : "View Details"}
                                                </Button>
                                                <Button 
                                                    variant="outline"
                                                    size="sm" 
                                                    className="rounded-xl font-bold border-slate-200 hover:bg-slate-900 hover:text-white transition-all duration-300"
                                                    onClick={() => handleDownloadReport(report)}
                                                    disabled={isFetching}
                                                >
                                                    <Download className="h-4 w-4 mr-2" />
                                                    {isFetching && selectedReport?.id === report.id ? "Working..." : "Download PDF"}
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* View Report Modal */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl rounded-[2rem] border-none shadow-2xl p-0 overflow-hidden">
                    <div className="p-8 bg-slate-900 text-white">
                        <DialogHeader>
                            <DialogTitle className="text-3xl font-black tracking-tight flex items-center gap-4">
                                <Award className="h-8 w-8 text-indigo-400" />
                                {selectedReport?.term.name} Report Sheet
                            </DialogTitle>
                            <DialogDescription className="text-slate-400 font-bold tracking-widest uppercase text-xs pt-1">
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
                                            <TableHead className="font-black text-[10px] uppercase tracking-widest px-6">Subject</TableHead>
                                            <TableHead className="text-center font-black text-[10px] uppercase tracking-widest">CA</TableHead>
                                            <TableHead className="text-center font-black text-[10px] uppercase tracking-widest">Exam</TableHead>
                                            <TableHead className="text-center font-black text-[10px] uppercase tracking-widest">Total</TableHead>
                                            <TableHead className="text-center font-black text-[10px] uppercase tracking-widest">Grade</TableHead>
                                            <TableHead className="text-right font-black text-[10px] uppercase tracking-widest px-6">Remark</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {reportDetails.breakdown.map((row: any, i: number) => (
                                            <TableRow key={i} className="hover:bg-slate-50/50 transition-colors border-b last:border-none">
                                                <TableCell className="font-black text-slate-900 py-4 px-6 italic">{row.subject}</TableCell>
                                                <TableCell className="text-center font-bold text-slate-500">{row.ca1 || "-"}</TableCell>
                                                <TableCell className="text-center font-bold text-slate-500">{row.exam || "-"}</TableCell>
                                                <TableCell className="text-center">
                                                    <Badge className="bg-slate-900 text-white font-black rounded-lg">
                                                        {row.total}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-center font-black text-indigo-600">
                                                    {row.grade}
                                                </TableCell>
                                                <TableCell className="text-right font-black text-[10px] uppercase tracking-widest text-slate-400 italic px-6">
                                                    {row.remark}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="text-center py-12 space-y-4">
                                <div className="h-20 w-20 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Printer className="h-10 w-10 animate-pulse" />
                                </div>
                                <h4 className="text-xl font-black text-slate-800">Loading Report...</h4>
                            </div>
                        )}
                    </div>

                    <div className="p-6 bg-slate-50 border-t flex justify-end gap-3">
                        <Button variant="ghost" className="rounded-xl font-bold" onClick={() => setIsViewModalOpen(false)}>Close</Button>
                        <Button 
                            className="rounded-xl font-bold px-8 bg-indigo-600 hover:bg-indigo-700"
                            onClick={() => handleDownloadReport(selectedReport)}
                            disabled={isFetching}
                        >
                            <Printer className="h-4 w-4 mr-2" />
                            {isFetching ? "Generating..." : "Print Official Copy"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
