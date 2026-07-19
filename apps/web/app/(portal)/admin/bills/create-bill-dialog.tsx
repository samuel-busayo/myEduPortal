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
import { Plus, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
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

    const [formData, setFormData] = useState({
        title: "",
        description: "",
        classId: "",
        classArmId: "NONE",
        termId: "",
        sessionId: "",
    });

    // Automatically set default active session/term if any are marked active
    React.useEffect(() => {
        const activeSession = sessions.find(s => s.isActive);
        const activeTerm = terms.find(t => t.isActive);

        setFormData(prev => ({
            ...prev,
            sessionId: activeSession ? activeSession.id : (sessions[0]?.id || ""),
            termId: activeTerm ? activeTerm.id : (terms[0]?.id || ""),
            classId: classes[0]?.id || ""
        }));
    }, [sessions, terms, classes]);

    const filteredClassArms = classArms.filter(arm => arm.classId === formData.classId);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const res = await createSchoolBill(formData);

        if (res.error) {
            setError(res.error);
            toast.error(res.error);
            setIsLoading(false);
        } else if (res.success && res.billId) {
            toast.success("School bill draft created successfully!");
            setOpen(false);
            // Reset form details
            setFormData(prev => ({
                ...prev,
                title: "",
                description: "",
                classArmId: "NONE"
            }));
            setIsLoading(false);
            router.push(`/admin/bills/${res.billId}`);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="shadow-md border-none font-bold transition-all hover:-translate-y-0.5 px-6 rounded-2xl h-11">
                    <Plus className="mr-2 h-5 w-5" /> Create Bill Template
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[550px] bg-white rounded-3xl p-0 border-none shadow-2xl overflow-hidden">
                <DialogHeader className="p-8 bg-primary text-white">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="h-8 w-8 bg-white/20 rounded-lg flex items-center justify-center">
                            <Plus className="h-4 w-4 text-white" />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest opacity-70">New Schedule</span>
                    </div>
                    <DialogTitle className="text-2xl font-black capitalize tracking-tight text-white leading-none">Create Fee Bill Draft</DialogTitle>
                    <DialogDescription className="text-primary-foreground/60 font-semibold text-xs mt-1">
                        Initiate a school fee invoice draft. You will configure the fee items in the next step.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="p-8 space-y-6">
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
                                value={formData.title}
                                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                                placeholder="e.g. 1st Term School Fees"
                                className="h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium"
                                required
                                disabled={isLoading}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Description / Instructions</Label>
                            <Input
                                value={formData.description}
                                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                                placeholder="e.g. Mandatory fees breakdown, please pay by mid-term."
                                className="h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium"
                                disabled={isLoading}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Target Class</Label>
                                <select
                                    value={formData.classId}
                                    onChange={(e) => setFormData(prev => ({ ...prev, classId: e.target.value, classArmId: "NONE" }))}
                                    className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white outline-none focus:ring-2 focus:ring-primary/20"
                                    required
                                    disabled={isLoading}
                                >
                                    {classes.map((cls) => (
                                        <option key={cls.id} value={cls.id}>{cls.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Class Arm (Optional)</Label>
                                <select
                                    value={formData.classArmId}
                                    onChange={(e) => setFormData(prev => ({ ...prev, classArmId: e.target.value }))}
                                    className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white outline-none focus:ring-2 focus:ring-primary/20"
                                    disabled={isLoading}
                                >
                                    <option value="NONE">All Arms</option>
                                    {filteredClassArms.map((arm) => (
                                        <option key={arm.id} value={arm.id}>{arm.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Academic Session</Label>
                                <select
                                    value={formData.sessionId}
                                    onChange={(e) => setFormData(prev => ({ ...prev, sessionId: e.target.value }))}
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
                                    value={formData.termId}
                                    onChange={(e) => setFormData(prev => ({ ...prev, termId: e.target.value }))}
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
                    </div>

                    <div className="pt-4 border-t flex justify-end gap-3">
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
                            disabled={isLoading || !formData.title.trim()}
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
