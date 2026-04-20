"use client";

import { useState, useTransition } from "react";
import { approveSubmission } from "@/app/actions/scores";
import { approveMockSubmission } from "@/app/actions/mock-scores";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Clock, User, BookOpen, AlertCircle, Loader2, FlaskConical, Calendar, Filter, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

export function SubmissionList({ 
    submissions, 
    isApproved = false 
}: { 
    submissions: any[], 
    isApproved?: boolean 
}) {
    const [isPending, startTransition] = useTransition();
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [isApprovingAll, setIsApprovingAll] = useState(false);
    const [classFilter, setClassFilter] = useState("all");
    const [armFilter, setArmFilter] = useState("all");
    const [subjectFilter, setSubjectFilter] = useState("all");

    // Extract Unique Options
    const classes = Array.from(new Set(submissions.map(s => s.class.id))).map(id => {
        const sub = submissions.find(s => s.class.id === id);
        return { id, name: sub.class.name };
    }).sort((a, b) => a.name.localeCompare(b.name));

    const arms = Array.from(new Set(submissions.filter(s => s.classArm).map(s => s.classArm.id))).map(id => {
        const sub = submissions.find(s => s.classArm?.id === id);
        return { id, name: sub.classArm?.name };
    }).sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    const subjects = Array.from(new Set(submissions.map(s => s.subject.id))).map(id => {
        const sub = submissions.find(s => s.subject.id === id);
        return { id, name: sub.subject.name };
    }).sort((a, b) => a.name.localeCompare(b.name));

    const filteredSubmissions = submissions.filter(sub => {
        const matchesClass = classFilter === "all" || sub.class.id === classFilter;
        const matchesArm = armFilter === "all" || sub.classArm?.id === armFilter;
        const matchesSubject = subjectFilter === "all" || sub.subject.id === subjectFilter;
        return matchesClass && matchesArm && matchesSubject;
    });

    const handleApprove = async (sub: any) => {
        setProcessingId(sub.id);
        startTransition(async () => {
            let result;
            if (sub.isMock) {
                result = await approveMockSubmission(sub.id);
            } else {
                result = await approveSubmission(sub.id);
            }

            if (result.success) {
                toast.success("Submission approved successfully!");
            } else {
                toast.error((result as any).error || "Failed to approve submission");
            }
            setProcessingId(null);
        });
    };

    const handleApproveAll = async () => {
        if (!filteredSubmissions.length) return;
        setIsApprovingAll(true);
        startTransition(async () => {
            let successCount = 0;
            let errorCount = 0;
            
            for (const sub of filteredSubmissions) {
                let result;
                if (sub.isMock) {
                    result = await approveMockSubmission(sub.id);
                } else {
                    result = await approveSubmission(sub.id);
                }
                
                if (result.success) successCount++;
                else errorCount++;
            }
            
            if (successCount > 0) {
                toast.success(`Successfully approved ${successCount} submissions.`);
            }
            if (errorCount > 0) {
                toast.error(`Failed to approve ${errorCount} submissions.`);
            }
            setIsApprovingAll(false);
        });
    };

    if (submissions.length === 0) {
        return (
            <div className="p-16 text-center flex flex-col items-center gap-4 bg-white rounded-3xl border-2 border-dashed border-slate-100">
                <div className="h-16 w-16 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center">
                    <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                    <h3 className="text-xl font-black text-slate-900 uppercase">All Caught Up!</h3>
                    <p className="text-slate-500 font-medium">There are no pending score submissions awaiting review.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Filter Bar */}
            <div className="flex flex-col md:flex-row items-center gap-3 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
                    <div className="flex items-center gap-2 px-2 text-slate-400 w-full sm:w-auto">
                        <Filter className="h-4 w-4" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-nowrap">Filters</span>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
                    <Select value={classFilter} onValueChange={setClassFilter}>
                        <SelectTrigger className="h-9 rounded-xl border-slate-100 font-bold text-[10px] uppercase shadow-none bg-slate-50/50">
                            <SelectValue placeholder="All Classes" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-slate-100">
                            <SelectItem value="all" className="text-[10px] font-bold uppercase tracking-tight">All Classes</SelectItem>
                            {classes.map(c => (
                                <SelectItem key={c.id} value={c.id} className="text-[10px] font-bold uppercase tracking-tight">{c.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select value={armFilter} onValueChange={setArmFilter}>
                        <SelectTrigger className="h-9 rounded-xl border-slate-100 font-bold text-[10px] uppercase shadow-none bg-slate-50/50">
                            <SelectValue placeholder="All Arms" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-slate-100">
                            <SelectItem value="all" className="text-[10px] font-bold uppercase tracking-tight">All Arms</SelectItem>
                            {arms.map(a => (
                                <SelectItem key={a.id} value={a.id} className="text-[10px] font-bold uppercase tracking-tight">{a.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                        <SelectTrigger className="h-9 rounded-xl border-slate-100 font-bold text-[10px] uppercase shadow-none bg-slate-50/50">
                            <SelectValue placeholder="All Subjects" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-slate-100">
                            <SelectItem value="all" className="text-[10px] font-bold uppercase tracking-tight">All Subjects</SelectItem>
                            {subjects.map(s => (
                                <SelectItem key={s.id} value={s.id} className="text-[10px] font-bold uppercase tracking-tight">{s.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    </div>
                </div>

                {!isApproved && filteredSubmissions.length > 0 && (
                    <Button 
                        onClick={handleApproveAll}
                        disabled={isPending || isApprovingAll}
                        className="w-full md:w-auto shrink-0 bg-primary text-white rounded-xl h-9 px-6 font-bold transition-all uppercase tracking-widest text-[10px] shadow-sm hover:bg-primary/90 hover:shadow-md"
                    >
                        {isApprovingAll ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                        Approve All
                    </Button>
                )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl overflow-hidden">
                {/* List Header - Hidden on mobile */}
                <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-4 bg-slate-50 border-b border-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    <div className="col-span-4">Subject & Class</div>
                    <div className="col-span-3">Submitted By</div>
                    <div className="col-span-2">Type</div>
                    <div className="col-span-3 text-right">Actions</div>
                </div>

                <div className="divide-y divide-slate-50">
                    {filteredSubmissions.length > 0 ? (
                        filteredSubmissions.map((sub: any) => (
                            <div key={sub.id} className="grid grid-cols-1 md:grid-cols-12 gap-4 p-5 md:px-6 md:py-4 items-center hover:bg-slate-50/50 transition-colors group">
                                {/* Subject & Class Info */}
                                <div className="col-span-1 md:col-span-4 flex items-center gap-4">
                                    <div className={cn(
                                        "h-10 w-10 shrink-0 rounded-xl flex items-center justify-center",
                                        sub.isMock ? "bg-primary/10 text-primary" : "bg-emerald-50 text-emerald-600"
                                    )}>
                                        <BookOpen className="h-5 w-5" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-sm font-black text-slate-900 uppercase leading-none truncate">
                                                {sub.subject.name}
                                            </h3>
                                            <span className={cn(
                                                "text-[8px] font-black uppercase px-1.5 py-0.5 rounded border leading-none",
                                                isApproved 
                                                    ? "bg-emerald-50 text-emerald-600 border-emerald-100" 
                                                    : "bg-amber-50 text-amber-600 border-amber-100"
                                            )}>
                                                {isApproved ? "Approved" : "Pending"}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5 mt-1 text-slate-400 font-bold text-[9px] uppercase tracking-tighter">
                                            {sub.class.name} {sub.classArm ? ` ${sub.classArm.name}` : ""}
                                        </div>
                                    </div>
                                </div>

                                {/* Submitted By Info */}
                                <div className="col-span-1 md:col-span-3 flex items-center gap-3">
                                    <div className="h-8 w-8 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 shrink-0">
                                        <User className="h-4 w-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-black text-slate-700 uppercase truncate">
                                            {sub.teacher?.user?.name || "Unknown"}
                                        </p>
                                        <div className="flex items-center gap-1 text-[8px] font-bold text-slate-400 uppercase mt-0.5">
                                            <Clock className="h-2.5 w-2.5" />
                                            {isApproved ? (
                                                <>Approved {formatDistanceToNow(new Date(sub.updatedAt), { addSuffix: true })}</>
                                            ) : (
                                                <>Submitted {formatDistanceToNow(new Date(sub.submittedAt), { addSuffix: true })}</>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Type Label */}
                                <div className="col-span-1 md:col-span-2">
                                    <span className={cn(
                                        "text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md flex items-center gap-1.5 w-fit border",
                                        sub.isMock 
                                            ? "bg-indigo-50 text-indigo-500 border-indigo-100" 
                                            : "bg-emerald-50 text-emerald-600 border-emerald-100"
                                    )}>
                                        {sub.isMock ? <FlaskConical className="h-2.5 w-2.5" /> : <Calendar className="h-2.5 w-2.5" />}
                                        {sub.typeLabel}
                                    </span>
                                </div>

                                {/* Actions */}
                                <div className="col-span-1 md:col-span-3 flex justify-end">
                                    {!isApproved ? (
                                        <Button 
                                            onClick={() => handleApprove(sub)}
                                            disabled={isPending || isApprovingAll}
                                            className={cn(
                                                "w-full md:w-auto text-white rounded-xl h-9 px-5 font-bold transition-all uppercase tracking-widest text-[9px] shadow-sm",
                                                "bg-primary hover:bg-primary/90 hover:shadow-md hover:-translate-y-0.5"
                                            )}
                                        >
                                            {(isPending && processingId === sub.id) || (isApprovingAll) ? (
                                                <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> 
                                            ) : (
                                                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                                            )}
                                            Approve {sub.isMock ? "Mock" : "Score"}
                                        </Button>
                                    ) : (
                                        <div className="flex items-center gap-1.5 text-emerald-500 font-black text-[9px] uppercase tracking-widest bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-100 shadow-sm">
                                            <BadgeCheck className="h-3.5 w-3.5" /> Finalized
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="p-10 text-center text-slate-400 font-bold italic text-xs uppercase tracking-widest">
                            No submissions match the selected filters.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
