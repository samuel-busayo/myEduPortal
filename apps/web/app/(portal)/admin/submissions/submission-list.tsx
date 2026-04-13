"use client";

import { useTransition } from "react";
import { approveSubmission } from "@/app/actions/scores";
import { approveMockSubmission } from "@/app/actions/mock-scores";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Clock, User, BookOpen, AlertCircle, Loader2, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function SubmissionList({ submissions }: { submissions: any[] }) {
    const [isPending, startTransition] = useTransition();

    const handleApprove = async (sub: any) => {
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {submissions.map((sub: any) => (
                <Card key={sub.id} className={cn(
                    "overflow-hidden transition-all group shadow-sm hover:shadow-md bg-white rounded-xl border",
                    sub.isMock ? "border-indigo-100 hover:border-indigo-400" : "border-slate-100 hover:border-emerald-500"
                )}>
                    <div className="p-5 space-y-4">
                        <div className="flex items-start justify-between">
                            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-lg">
                                <Clock className="h-5 w-5 animate-pulse" />
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-[9px] font-black uppercase text-amber-600 bg-amber-50 px-2 py-1 rounded-md mb-1">
                                    Pending Review
                                </span>
                                <span className={cn(
                                    "text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded flex items-center gap-1",
                                    sub.isMock ? "bg-indigo-50 text-indigo-600" : "bg-slate-100 text-slate-500"
                                )}>
                                    {sub.isMock && <FlaskConical className="h-2.5 w-2.5" />} {sub.typeLabel}
                                </span>
                            </div>
                        </div>

                        <div>
                            <h3 className="text-lg font-black text-slate-900 leading-tight uppercase truncate">
                                {sub.subject.name}
                            </h3>
                            <div className="flex items-center gap-1.5 mt-1 text-slate-400 font-bold text-[10px] uppercase">
                                <BookOpen className="h-3 w-3" />
                                {sub.class.name} {sub.classArm ? `— ${sub.classArm.name}` : ""}
                            </div>
                        </div>

                        <div className="pt-3 border-t border-slate-50 flex items-center gap-3">
                            <div className="h-8 w-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-500">
                                <User className="h-4 w-4" />
                            </div>
                            <div className="text-[10px]">
                                <p className="text-slate-400 font-bold uppercase tracking-tighter leading-none">Submitted By</p>
                                <p className="text-slate-900 font-black mt-0.5 uppercase truncate max-w-[120px]">
                                    {sub.teacher?.user?.name || sub.teacher?.userId || "Unknown"}
                                </p>
                            </div>
                        </div>

                        <Button 
                            onClick={() => handleApprove(sub)}
                            disabled={isPending}
                            className={cn(
                                "w-full text-white rounded-lg h-9 font-bold transition-all uppercase tracking-widest text-[10px]",
                                sub.isMock 
                                    ? "bg-indigo-600 hover:bg-indigo-700" 
                                    : "bg-slate-900 hover:bg-emerald-600"
                            )}
                        >
                            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                            Approve {sub.isMock ? "Mock" : "Term"} Results
                        </Button>
                    </div>
                </Card>
            ))}
        </div>
    );
}
