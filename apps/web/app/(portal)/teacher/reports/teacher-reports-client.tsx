"use client";

import { useState, useEffect } from "react";
import { 
    Card, 
    CardContent, 
    CardDescription, 
    CardHeader, 
    CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from "@/components/ui/table";
import { 
    CheckCircle2, 
    Clock, 
    AlertCircle, 
    LayoutDashboard, 
    Send, 
    Loader2, 
    Eye,
    ChevronRight,
    GraduationCap,
    BookOpen,
    Users
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface Props {
    schoolId: string;
    activeTermId: string;
    activeSessionId: string;
    schoolThemeColor?: string;
}

export default function TeacherReportsClient({ schoolId, activeTermId, activeSessionId, schoolThemeColor = "#0284c7" }: Props) {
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
        } catch (error) {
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
                    classArmId: data.classArmId
                })
            });

            if (res.ok) {
                toast.success("Class reports submitted for approval!");
                fetchSummary();
            } else {
                const err = await res.json();
                toast.error(err?.error || "Failed to submit batch");
            }
        } catch (error) {
            toast.error("Something went wrong");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!data?.isClassTeacher) {
        return (
            <div className="max-w-4xl mx-auto p-8 text-center space-y-4">
                <div className="h-20 w-20 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                    <AlertCircle size={40} />
                </div>
                <h1 className="text-2xl font-black text-slate-900 uppercase italic">Access Restricted</h1>
                <p className="text-slate-500 max-w-md mx-auto">{data?.message || "You must be assigned as a Class Teacher to manage class reports."}</p>
            </div>
        );
    }

    const { stats, matrix, termlyStatus } = data;

    return (
        <div className="max-w-7xl mx-auto space-y-8 px-4 sm:px-6 lg:px-8 py-8">
            {/* Header Section */}
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <div className="space-y-2">
                    <div className="flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-xs">
                        <LayoutDashboard size={14} />
                        Class Master Dashboard
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight uppercase leading-none">
                        Termly <span className="text-primary underline decoration-slate-900 underline-offset-4">Reports</span>
                    </h1>
                    <p className="text-slate-500 font-medium">
                        Managing reports for <span className="text-slate-900 font-bold underline">{data.className}</span> • {data.activeTermName} {data.activeSessionName}
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3 px-4">
                        <div className="text-right">
                            <p className="text-[10px] font-black uppercase text-slate-400 leading-none">Status</p>
                            <p className="font-black text-slate-900 uppercase italic">{termlyStatus}</p>
                        </div>
                        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                            termlyStatus === 'PUBLISHED' ? 'bg-emerald-100 text-emerald-600' :
                            termlyStatus === 'SUBMITTED' ? 'bg-primary/20 text-primary' :
                            'bg-amber-100 text-amber-600'
                        }`}>
                            {termlyStatus === 'PUBLISHED' ? <CheckCircle2 size={24} /> : <Clock size={24} />}
                        </div>
                    </div>
                </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                    { label: "Total Subjects", value: stats.total, icon: BookOpen, color: "blue" },
                    { label: "Submitted", value: stats.submitted, icon: CheckCircle2, color: "indigo" },
                    { label: "Approved", value: stats.approved, icon: GraduationCap, color: "emerald" }
                ].map((stat, i) => (
                    <Card key={i} className="border-2 border-slate-100 shadow-sm hover:border-primary/30 transition-all group overflow-hidden relative">
                        <div className={`absolute top-0 right-0 h-24 w-24 -mr-8 -mt-8 bg-${stat.color}-50 rounded-full group-hover:scale-110 transition-transform`} />
                        <CardHeader className="relative flex flex-row items-center justify-between pb-2 space-y-0">
                            <CardTitle className="text-sm font-black uppercase tracking-widest text-slate-500">{stat.label}</CardTitle>
                            <stat.icon className={`h-4 w-4 text-${stat.color}-600`} />
                        </CardHeader>
                        <CardContent className="relative">
                            <div className="text-3xl font-black italic text-slate-900">{stat.value}</div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Main Action Banner */}
            {termlyStatus === 'DRAFT' || termlyStatus === 'REJECTED' ? (
                <div className="bg-slate-900 rounded-3xl p-8 text-white flex flex-col md:flex-row items-center justify-between gap-8 border-4 border-primary shadow-2xl overflow-hidden relative">
                    <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
                        <div className="grid grid-cols-10 gap-1 h-full w-full rotate-12 scale-150">
                            {Array.from({ length: 100 }).map((_, i) => (
                                <div key={i} className="border border-white/20 aspect-square" />
                            ))}
                        </div>
                    </div>
                    
                    <div className="relative space-y-2 text-center md:text-left">
                        <h2 className="text-3xl font-black tracking-tight uppercase italic underline decoration-indigo-500 underline-offset-8">Ready to Submit?</h2>
                        <p className="text-slate-400 font-medium max-w-lg">
                            Submit the final batch for <span className="text-white font-bold">{data.className}</span>. 
                            {stats.submitted < stats.total && (
                                <span className="text-amber-400 block mt-2 text-sm">
                                    <AlertCircle className="inline mr-1" size={14} />
                                    Warning: {stats.total - stats.submitted} subject(s) have not submitted scores yet.
                                </span>
                            )}
                        </p>
                    </div>

                    <Button 
                        size="lg" 
                        onClick={submitBatch}
                        disabled={submitting}
                        className="relative bg-primary hover:bg-white hover:text-primary text-white font-black px-12 h-16 rounded-2xl transition-all border-b-4 border-primary/70 active:translate-y-1 active:border-b-0 uppercase italic tracking-wider flex items-center gap-3 group"
                    >
                        {submitting ? <Loader2 className="animate-spin" /> : <Send className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />}
                        Submit For Approval
                    </Button>
                </div>
            ) : null}

            {/* Completion Matrix */}
            <Card className="border-2 border-slate-100 shadow-xl rounded-3xl overflow-hidden">
                <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="text-xl font-black text-slate-900 uppercase italic">Completion Matrix</CardTitle>
                            <CardDescription className="text-slate-500 font-medium">Tracking subject score submissions across the class arm</CardDescription>
                        </div>
                        <Users className="text-slate-300" size={32} />
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-100">
                                <TableHead className="w-[300px] font-black text-[10px] uppercase tracking-widest px-8">Subject</TableHead>
                                <TableHead className="font-black text-[10px] uppercase tracking-widest text-center">Assigned Teacher</TableHead>
                                <TableHead className="font-black text-[10px] uppercase tracking-widest text-center">Submission Status</TableHead>
                                <TableHead className="font-black text-[10px] uppercase tracking-widest text-right px-8">Last Updated</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {matrix.map((row: any) => (
                                <TableRow key={row.subjectId} className="hover:bg-slate-50/50 transition-colors border-b border-slate-100 last:border-none group">
                                    <TableCell className="font-black text-slate-900 py-6 px-8 italic text-lg">
                                        {row.subjectName}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <div className="inline-flex items-center gap-2 font-bold text-slate-600 group-hover:text-slate-900 transition-colors">
                                            {row.teacherName}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <Badge className={`rounded-lg px-3 py-1 font-black text-[10px] uppercase tracking-[0.1em] ${
                                            row.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' :
                                            row.status === 'PENDING' ? 'bg-primary/20 text-indigo-700' :
                                            'bg-slate-100 text-slate-400 border border-slate-200'
                                        }`}>
                                            {row.status === 'NOT_SUBMITTED' ? 'Not Submitted' : row.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right px-8">
                                        <div className="flex flex-col items-end">
                                            <span className="font-bold text-slate-400 text-xs">
                                                {row.lastUpdated ? format(new Date(row.lastUpdated), "MMM dd, yyyy") : "-"}
                                            </span>
                                            <span className="text-[10px] font-black uppercase text-slate-300 tabular-nums">
                                                {row.lastUpdated ? format(new Date(row.lastUpdated), "HH:mm") : ""}
                                            </span>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* Bottom Footer Tip */}
            <div className="bg-primary/10/50 rounded-2xl p-6 border border-primary/20 flex items-center gap-4 group">
                <div className="bg-primary p-2 rounded-xl text-white group-hover:rotate-12 transition-transform shadow-lg shadow-primary/30">
                    <CheckCircle2 size={20} />
                </div>
                <div>
                    <h4 className="font-black text-slate-900 text-sm italic uppercase">Pro Tip</h4>
                    <p className="text-slate-500 text-xs font-medium">Reports can be approved by administrators even if some subjects haven't submitted yet, but it's recommended to wait for 100% completion for accurate ranking.</p>
                </div>
            </div>
        </div>
    );
}
