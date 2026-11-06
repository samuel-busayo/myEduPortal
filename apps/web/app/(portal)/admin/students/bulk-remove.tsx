"use client";

import { useState, useTransition } from "react";
import { bulkRemoveStudents } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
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

    const filteredArms = arms.filter((a) => a.classId === selectedClassId);
    const selectedClassName = classes.find((c) => c.id === selectedClassId)?.name ?? "";
    const selectedArmName = arms.find((a) => a.id === selectedArmId)?.name ?? "";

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
                    className="h-10 px-4 rounded-lg border-rose-200 bg-white text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-sm font-semibold"
                >
                    Bulk Remove
                </Button>
            </DialogTrigger>

            <DialogContent className="sm:max-w-[460px] rounded-2xl p-6 border border-slate-200 shadow-lg bg-white">
                <DialogHeader>
                    <DialogTitle className="text-lg font-bold text-slate-900">
                        Bulk Remove Students
                    </DialogTitle>
                    <DialogDescription className="text-slate-500 text-xs sm:text-sm pt-1">
                        Permanently remove all student profiles and login accounts in a selected class or arm.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 mt-4">
                    {result ? (
                        <div className="space-y-4">
                            <div
                                className={cn(
                                    "p-5 rounded-xl border text-center",
                                    result.success
                                        ? "bg-emerald-50 border-emerald-200"
                                        : "bg-rose-50 border-rose-200"
                                )}
                            >
                                {result.success ? (
                                    <>
                                        <h4 className="text-sm font-bold text-slate-900">
                                            {result.count === 0 ? "No Students Found" : "Removal Complete"}
                                        </h4>
                                        {(result.count ?? 0) > 0 ? (
                                            <p className="text-slate-600 text-xs mt-1">
                                                <span className="font-bold text-rose-600">{result.count}</span>{" "}
                                                student{result.count !== 1 ? "s" : ""} removed permanently.
                                            </p>
                                        ) : (
                                            <p className="text-slate-500 text-xs mt-1">
                                                No students matched the selected class filter.
                                            </p>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <h4 className="text-sm font-bold text-slate-900">Removal Failed</h4>
                                        <p className="text-rose-700 text-xs mt-1 font-medium">{result.error}</p>
                                    </>
                                )}
                            </div>
                            <Button
                                onClick={() => {
                                    setIsOpen(false);
                                    handleReset();
                                }}
                                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold h-10 rounded-lg text-sm"
                            >
                                Close
                            </Button>
                        </div>
                    ) : !confirmed ? (
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-slate-700 block">
                                    Select Class <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={selectedClassId}
                                    onChange={(e) => {
                                        setSelectedClassId(e.target.value);
                                        setSelectedArmId("");
                                    }}
                                    className="w-full h-10 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 px-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                >
                                    <option value="">Choose a class...</option>
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {filteredArms.length > 0 && (
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-700 block">
                                        Class Arm <span className="text-slate-400 font-normal">(optional)</span>
                                    </label>
                                    <select
                                        value={selectedArmId}
                                        onChange={(e) => setSelectedArmId(e.target.value)}
                                        className="w-full h-10 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 px-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    >
                                        <option value="">All Arms in {selectedClassName}</option>
                                        {filteredArms.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg">
                                <p className="text-xs text-amber-800 leading-relaxed">
                                    <strong>Warning:</strong> This permanently deletes all student records and login credentials in the selected class or arm. This action cannot be undone.
                                </p>
                            </div>

                            <Button
                                onClick={() => setConfirmed(true)}
                                disabled={!selectedClassId}
                                className="w-full h-10 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm rounded-lg disabled:opacity-50"
                            >
                                Continue to Confirm
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-1.5">
                                <p className="text-xs font-medium text-slate-700">
                                    Confirm permanent removal of all students in:
                                </p>
                                <p className="text-base font-bold text-rose-700">{targetLabel}</p>
                                <p className="text-[11px] text-slate-500">
                                    All associated portal accounts and academic records will be deleted.
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                <Button
                                    variant="outline"
                                    className="rounded-lg h-10 font-semibold text-sm border-slate-200"
                                    onClick={() => setConfirmed(false)}
                                    disabled={isPending}
                                >
                                    Go Back
                                </Button>
                                <Button
                                    onClick={handleRemove}
                                    disabled={isPending}
                                    className="rounded-lg h-10 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
                                >
                                    {isPending ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin mr-2" /> Removing...
                                        </>
                                    ) : (
                                        "Confirm Remove All"
                                    )}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
