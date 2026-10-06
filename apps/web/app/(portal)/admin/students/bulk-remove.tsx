"use client";

import { useState, useTransition } from "react";
import { bulkRemoveStudents } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Trash2, Loader2, AlertTriangle, CheckCircle2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface BulkRemoveButtonProps {
    classes: { id: string; name: string }[];
    arms: { id: string; name: string; classId: string }[];
}

export function BulkRemoveButton({ classes, arms }: BulkRemoveButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedArmId, setSelectedArmId] = useState("");
    const [confirmed, setConfirmed] = useState(false);
    const [result, setResult] = useState<{ success: boolean; count?: number; error?: string } | null>(null);
    const [isPending, startTransition] = useTransition();

    const filteredArms = arms.filter(a => a.classId === selectedClassId);
    const selectedClassName = classes.find(c => c.id === selectedClassId)?.name ?? "";
    const selectedArmName = arms.find(a => a.id === selectedArmId)?.name ?? "";

    const handleReset = () => {
        setSelectedClassId("");
        setSelectedArmId("");
        setConfirmed(false);
        setResult(null);
    };

    const handleClose = (open: boolean) => {
        if (!open) handleReset();
        setIsOpen(open);
    };

    const handleRemove = () => {
        if (!selectedClassId) return;
        startTransition(async () => {
            const res = await bulkRemoveStudents(selectedClassId, selectedArmId || null);
            setResult(res as any);
            setConfirmed(false);
        });
    };

    const targetLabel = selectedArmName
        ? `${selectedClassName} - ${selectedArmName}`
        : selectedClassName;

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogTrigger asChild>
                <Button
                    variant="outline"
                    className="h-11 rounded-xl border-dashed border-rose-300 hover:border-rose-500 hover:bg-rose-50 text-rose-600 font-bold transition-all px-6"
                >
                    <Trash2 className="mr-2 h-4 w-4" /> Bulk Remove
                </Button>
            </DialogTrigger>

            <DialogContent className="sm:max-w-[480px] rounded-[2rem] p-8 border-none shadow-2xl bg-white overflow-hidden">
                <div className="absolute top-0 right-0 w-40 h-40 bg-rose-500/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />

                <DialogHeader className="relative z-10">
                    <DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                        <div className="p-2 bg-rose-500 text-white rounded-xl shadow-lg shadow-rose-200">
                            <Trash2 className="h-5 w-5" />
                        </div>
                        Bulk Remove Students
                    </DialogTitle>
                    <p className="text-slate-500 font-medium text-sm pt-1">
                        Permanently remove all students in a selected class or arm.
                        This cannot be undone.
                    </p>
                </DialogHeader>

                <div className="space-y-5 mt-6 relative z-10">
                    {result ? (
                        <div className="animate-in fade-in zoom-in-95 duration-300">
                            <div className={cn(
                                "p-6 rounded-3xl border-2 flex flex-col items-center text-center",
                                result.success ? "bg-emerald-50 border-emerald-100" : "bg-rose-50 border-rose-100"
                            )}>
                                <div className={cn(
                                    "h-16 w-16 rounded-full flex items-center justify-center mb-4 shadow-lg",
                                    result.success ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-500"
                                )}>
                                    {result.success
                                        ? <CheckCircle2 className="h-8 w-8" />
                                        : <AlertTriangle className="h-8 w-8" />
                                    }
                                </div>
                                {result.success ? (
                                    <>
                                        <h4 className="text-lg font-black text-slate-900">
                                            {result.count === 0 ? "No Students Found" : "Removal Complete"}
                                        </h4>
                                        {(result.count ?? 0) > 0 && (
                                            <p className="text-slate-500 text-sm mt-1">
                                                <span className="font-black text-rose-500">{result.count}</span> student{result.count !== 1 ? "s" : ""} removed successfully.
                                            </p>
                                        )}
                                        {result.count === 0 && (
                                            <p className="text-slate-400 text-sm mt-1">No students matched the selected filter.</p>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <h4 className="text-lg font-black text-slate-900">Removal Failed</h4>
                                        <p className="text-rose-600 text-sm mt-1 font-medium">{result.error}</p>
                                    </>
                                )}
                            </div>
                            <Button
                                onClick={() => { setIsOpen(false); handleReset(); }}
                                className="w-full mt-5 bg-slate-900 hover:bg-slate-800 text-white font-black h-12 rounded-2xl"
                            >
                                Close
                            </Button>
                        </div>
                    ) : !confirmed ? (
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-black uppercase tracking-wider text-slate-500">
                                    Select Class <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    value={selectedClassId}
                                    onChange={e => { setSelectedClassId(e.target.value); setSelectedArmId(""); }}
                                    className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 px-4 focus:outline-none focus:ring-2 focus:ring-rose-400"
                                >
                                    <option value="">-- Choose a class --</option>
                                    {classes.map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>

                            {filteredArms.length > 0 && (
                                <div className="space-y-1.5">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-500">
                                        Filter by Arm <span className="text-slate-400 font-medium">(optional - leave blank for all arms)</span>
                                    </label>
                                    <select
                                        value={selectedArmId}
                                        onChange={e => setSelectedArmId(e.target.value)}
                                        className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 px-4 focus:outline-none focus:ring-2 focus:ring-rose-400"
                                    >
                                        <option value="">All Arms in {selectedClassName}</option>
                                        {filteredArms.map(a => (
                                            <option key={a.id} value={a.id}>{a.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-100 rounded-2xl">
                                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-700 font-medium leading-relaxed">
                                    This will <strong>permanently delete</strong> all student records and portal accounts in the selected class/arm. This action is irreversible.
                                </p>
                            </div>

                            <Button
                                onClick={() => setConfirmed(true)}
                                disabled={!selectedClassId}
                                className="w-full h-12 bg-rose-500 hover:bg-rose-600 text-white font-black rounded-2xl shadow-lg shadow-rose-100 disabled:opacity-50 transition-all"
                            >
                                <Users className="mr-2 h-4 w-4" />
                                Continue to Confirm
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
                            <div className="p-5 bg-rose-50 border-2 border-rose-200 rounded-2xl text-center space-y-2">
                                <div className="h-14 w-14 rounded-full bg-rose-100 flex items-center justify-center mx-auto mb-3">
                                    <AlertTriangle className="h-7 w-7 text-rose-500" />
                                </div>
                                <p className="text-sm font-bold text-slate-700">
                                    You are about to permanently remove all students in:
                                </p>
                                <p className="text-xl font-black text-rose-600">{targetLabel}</p>
                                <p className="text-xs text-slate-400 font-medium">
                                    All their portal accounts and academic records will be deleted.
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <Button
                                    variant="outline"
                                    className="rounded-xl h-12 font-bold border-slate-200"
                                    onClick={() => setConfirmed(false)}
                                    disabled={isPending}
                                >
                                    Go Back
                                </Button>
                                <Button
                                    onClick={handleRemove}
                                    disabled={isPending}
                                    className="rounded-xl h-12 bg-rose-500 hover:bg-rose-600 text-white font-black shadow-lg shadow-rose-100 transition-all"
                                >
                                    {isPending
                                        ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Removing...</>
                                        : <><Trash2 className="h-4 w-4 mr-2" /> Yes, Remove All</>
                                    }
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
