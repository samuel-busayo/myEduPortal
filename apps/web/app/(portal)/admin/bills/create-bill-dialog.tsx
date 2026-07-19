"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Loader2, AlertCircle, CheckSquare, Square } from "lucide-react";
import { createSchoolBill } from "@/app/actions/billing";
import { toast } from "sonner";

interface CreateBillDialogProps {
    sessions: any[];
    terms: any[];
    classes: any[];
    classArms: any[];
}

export function CreateBillDialog({ sessions, terms, classes, classArms }: CreateBillDialogProps) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
    const [selectedClassArmIds, setSelectedClassArmIds] = useState<string[]>([]);
    const [sessionId, setSessionId] = useState("");
    const [termId, setTermId] = useState("");

    // Set defaults
    React.useEffect(() => {
        const activeSession = sessions.find(s => s.isActive);
        const activeTerm = terms.find(t => t.isActive);

        setSessionId(activeSession ? activeSession.id : (sessions[0]?.id || ""));
        setTermId(activeTerm ? activeTerm.id : (terms[0]?.id || ""));
        
        // Default to first class selected
        if (classes[0]) {
            setSelectedClassIds([classes[0].id]);
        }
    }, [sessions, terms, classes, open]);

    const handleClassToggle = (classId: string) => {
        setSelectedClassIds(prev => {
            const exists = prev.includes(classId);
            if (exists) {
                const next = prev.filter(id => id !== classId);
                // Also clean up checked arms that belong to the deselected class
                const armsToRemove = classArms.filter(arm => arm.classId === classId).map(arm => arm.id);
                setSelectedClassArmIds(arms => arms.filter(id => !armsToRemove.includes(id)));
                return next;
            } else {
                return [...prev, classId];
            }
        });
    };

    const handleArmToggle = (armId: string) => {
        setSelectedClassArmIds(prev =>
            prev.includes(armId) ? prev.filter(id => id !== armId) : [...prev, armId]
        );
    };

    const selectAllClasses = () => {
        setSelectedClassIds(classes.map(c => c.id));
    };

    const clearAllClasses = () => {
        setSelectedClassIds([]);
        setSelectedClassArmIds([]);
    };

    const filteredClassArms = classArms.filter(arm => selectedClassIds.includes(arm.classId));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!title.trim()) {
            setError("Bill title is required.");
            return;
        }

        if (selectedClassIds.length === 0) {
            setError("Please select at least one target class.");
            return;
        }

        setIsLoading(true);
        setError(null);

        const res = await createSchoolBill({
            title,
            description,
            classIds: selectedClassIds,
            classArmIds: selectedClassArmIds,
            termId,
            sessionId,
        });

        if (res.error) {
            setError(res.error);
            toast.error(res.error);
            setIsLoading(false);
        } else if (res.success) {
            toast.success(`Fee bill draft(s) created successfully!`);
            setOpen(false);
            setTitle("");
            setDescription("");
            setSelectedClassIds(classes[0] ? [classes[0].id] : []);
            setSelectedClassArmIds([]);
            setIsLoading(false);
            router.refresh();
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="shadow-md border-none font-bold transition-all hover:-translate-y-0.5 px-6 rounded-2xl h-11">
                    <Plus className="mr-2 h-5 w-5" /> Create Bill Template
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] max-h-[70vh] bg-white rounded-3xl p-0 border-none shadow-2xl overflow-hidden flex flex-col">
                <DialogHeader className="p-6 bg-primary text-white shrink-0">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="h-7 w-7 bg-white/20 rounded-lg flex items-center justify-center">
                            <Plus className="h-4 w-4 text-white" />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest opacity-70">New Schedule</span>
                    </div>
                    <DialogTitle className="text-xl font-black capitalize tracking-tight text-white leading-none">Create Fee Bill Drafts</DialogTitle>
                    <DialogDescription className="text-primary-foreground/60 font-semibold text-xs mt-1">
                        Create billing templates for multiple classes. You will configure item charges next.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
                    {error && (
                        <div className="p-4 text-xs font-semibold bg-rose-50 text-rose-600 rounded-2xl border border-rose-100 flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {error}
                        </div>
                    )}

                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Bill Title</Label>
                            <Input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g. Third Term School Fees"
                                className="h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium"
                                required
                                disabled={isLoading}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Description / Instructions</Label>
                            <Input
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="e.g. Mandatory fees breakdown, please pay by mid-term."
                                className="h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium"
                                disabled={isLoading}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Academic Session</Label>
                                <select
                                    value={sessionId}
                                    onChange={(e) => setSessionId(e.target.value)}
                                    className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white outline-none focus:ring-2 focus:ring-primary/20"
                                    required
                                    disabled={isLoading}
                                >
                                    {sessions.map((session) => (
                                        <option key={session.id} value={session.id}>
                                            {session.name} {session.isActive ? "(Active)" : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Academic Term</Label>
                                <select
                                    value={termId}
                                    onChange={(e) => setTermId(e.target.value)}
                                    className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white outline-none focus:ring-2 focus:ring-primary/20"
                                    required
                                    disabled={isLoading}
                                >
                                    {terms.map((term) => (
                                        <option key={term.id} value={term.id}>
                                            {term.name} {term.isActive ? "(Active)" : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Multi-Select Class List */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Target Classes (Multiple)</Label>
                                <div className="flex gap-2">
                                    <button type="button" onClick={selectAllClasses} className="text-[10px] font-bold text-primary hover:underline">Select All</button>
                                    <span className="text-slate-300 text-[10px]">|</span>
                                    <button type="button" onClick={clearAllClasses} className="text-[10px] font-bold text-slate-400 hover:underline">Clear</button>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100 max-h-[120px] overflow-y-auto custom-scrollbar">
                                {classes.map((cls) => {
                                    const checked = selectedClassIds.includes(cls.id);
                                    return (
                                        <button
                                            key={cls.id}
                                            type="button"
                                            onClick={() => handleClassToggle(cls.id)}
                                            className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs font-semibold border transition-all ${
                                                checked 
                                                    ? "bg-primary/5 border-primary/20 text-primary" 
                                                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                            }`}
                                        >
                                            {checked ? <CheckSquare className="h-4 w-4 shrink-0" /> : <Square className="h-4 w-4 shrink-0" />}
                                            <span className="truncate">{cls.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Multi-Select Arm List */}
                        {selectedClassIds.length > 0 && filteredClassArms.length > 0 && (
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Class Arms (Optional)</Label>
                                <p className="text-[10px] text-slate-400 font-medium italic mb-1">If no arms are selected for a class, the bill applies to "All Arms".</p>
                                <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100 max-h-[120px] overflow-y-auto custom-scrollbar">
                                    {filteredClassArms.map((arm) => {
                                        const checked = selectedClassArmIds.includes(arm.id);
                                        const parentClass = classes.find(c => c.id === arm.classId);
                                        return (
                                            <button
                                                key={arm.id}
                                                type="button"
                                                onClick={() => handleArmToggle(arm.id)}
                                                className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs font-semibold border transition-all ${
                                                    checked 
                                                        ? "bg-emerald-50 border-emerald-200 text-emerald-700" 
                                                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                                }`}
                                            >
                                                {checked ? <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" /> : <Square className="h-4 w-4 shrink-0" />}
                                                <span className="truncate">{parentClass?.name} - {arm.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="pt-4 border-t flex justify-end gap-3 shrink-0">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setOpen(false)}
                            className="rounded-xl h-11 px-6 font-bold"
                            disabled={isLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            className="rounded-xl h-11 px-6 font-black uppercase tracking-widest text-xs"
                            disabled={isLoading || !title.trim() || selectedClassIds.length === 0}
                        >
                            {isLoading ? (
                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...</>
                            ) : "Create Draft"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
