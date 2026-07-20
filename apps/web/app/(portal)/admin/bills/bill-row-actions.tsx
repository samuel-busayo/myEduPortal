"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Trash2, Eye, Loader2, CheckSquare, Square } from "lucide-react";
import { deleteSchoolBill, duplicateSchoolBill } from "@/app/actions/billing";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface BillRowActionsProps {
    bill: {
        id: string;
        title: string;
        status: string;
    };
    classes: any[];
    classArms: any[];
}

export function BillRowActions({ bill, classes, classArms }: BillRowActionsProps) {
    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    // Duplication States
    const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
    const [isDuplicating, setIsDuplicating] = useState(false);
    const [dupClassIds, setDupClassIds] = useState<string[]>([]);
    const [dupClassArmIds, setDupClassArmIds] = useState<string[]>([]);

    const isDraft = bill.status === "DRAFT";

    const handleDelete = async () => {
        setIsDeleting(true);
        const res = await deleteSchoolBill(bill.id);
        setIsDeleteModalOpen(false);
        setIsDeleting(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Bill deleted successfully.");
            router.refresh();
        }
    };

    const handleClassToggle = (classId: string) => {
        setDupClassIds(prev => {
            const checked = prev.includes(classId);
            if (checked) {
                const next = prev.filter(id => id !== classId);
                const armsToRemove = classArms.filter(a => a.classId === classId).map(a => a.id);
                setDupClassArmIds(arms => arms.filter(id => !armsToRemove.includes(id)));
                return next;
            } else {
                return [...prev, classId];
            }
        });
    };

    const handleArmToggle = (armId: string) => {
        setDupClassArmIds(prev =>
            prev.includes(armId) ? prev.filter(id => id !== armId) : [...prev, armId]
        );
    };

    const selectAllClasses = () => setDupClassIds(classes.map(c => c.id));
    const clearAllClasses = () => {
        setDupClassIds([]);
        setDupClassArmIds([]);
    };

    const filteredClassArms = classArms.filter(arm => dupClassIds.includes(arm.classId));

    const handleDuplicateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (dupClassIds.length === 0) {
            toast.error("Please select at least one class to copy this bill to.");
            return;
        }

        setIsDuplicating(true);
        const res = await duplicateSchoolBill(bill.id, {
            targetClassIds: dupClassIds,
            targetClassArmIds: dupClassArmIds
        });
        setIsDuplicating(false);
        setIsDuplicateOpen(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success(`Successfully duplicated template to ${res.countDuplicated} classes/arms!`);
            setDupClassIds([]);
            setDupClassArmIds([]);
            router.refresh();
        }
    };

    return (
        <div className="flex items-center justify-end gap-2 shrink-0">
            {/* Manage/Edit Button */}
            <Button 
                size="sm" 
                variant="outline" 
                className="h-9 px-3 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 transition-all font-bold gap-1.5" 
                asChild
            >
                <Link href={`/admin/bills/${bill.id}`}>
                    <Eye className="h-4 w-4" /> Manage
                </Link>
            </Button>

            {isDraft && (
                <>
                    {/* Duplicate Modal Button */}
                    <Dialog open={isDuplicateOpen} onOpenChange={setIsDuplicateOpen}>
                        <DialogTrigger asChild>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-9 w-9 p-0 rounded-xl border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-all"
                                title="Duplicate Template"
                            >
                                <Copy className="h-4 w-4" />
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[600px] max-h-[70vh] bg-white rounded-3xl p-0 border-none shadow-2xl overflow-hidden flex flex-col">
                            <DialogHeader className="p-6 bg-primary text-white shrink-0">
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="h-7 w-7 bg-white/20 rounded-lg flex items-center justify-center">
                                        <Copy className="h-4 w-4 text-white" />
                                    </div>
                                    <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Duplicate Template</span>
                                </div>
                                <DialogTitle className="text-xl font-black capitalize tracking-tight text-white leading-none">Duplicate to Other Classes</DialogTitle>
                                <DialogDescription className="text-primary-foreground/60 font-semibold text-xs mt-1">
                                    Copy this draft bill breakdown ("{bill.title}") to other target classes.
                                </DialogDescription>
                            </DialogHeader>

                            <form onSubmit={handleDuplicateSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
                                <div className="space-y-4">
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
                                        <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100 max-h-[140px] overflow-y-auto custom-scrollbar">
                                            {classes.map((cls) => {
                                                const checked = dupClassIds.includes(cls.id);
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
                                    {dupClassIds.length > 0 && filteredClassArms.length > 0 && (
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Class Arms (Optional)</Label>
                                            <p className="text-[10px] text-slate-400 font-medium italic mb-1">If no arms are selected for a class, the bill applies to all arms of that class.</p>
                                            <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100 max-h-[140px] overflow-y-auto custom-scrollbar">
                                                {filteredClassArms.map((arm) => {
                                                    const checked = dupClassArmIds.includes(arm.id);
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
                                        onClick={() => setIsDuplicateOpen(false)}
                                        className="rounded-xl h-11 px-6 font-bold"
                                        disabled={isDuplicating}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={isDuplicating}
                                        className="bg-primary hover:bg-primary/95 text-white rounded-xl font-bold h-11 px-6 gap-2"
                                    >
                                        {isDuplicating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                                        Duplicate Template
                                    </Button>
                                </div>
                            </form>
                        </DialogContent>
                    </Dialog>

                    {/* Delete Confirm Modal Button */}
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsDeleteModalOpen(true)}
                        className="h-9 w-9 p-0 rounded-xl border-slate-200 text-rose-500 hover:text-rose-600 hover:bg-rose-50/50 transition-all"
                        title="Delete Template"
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                    <ConfirmModal
                        isOpen={isDeleteModalOpen}
                        onOpenChange={setIsDeleteModalOpen}
                        onConfirm={handleDelete}
                        title="Delete Bill Template"
                        description={`Are you sure you want to delete "${bill.title}"? This action is permanent and cannot be undone.`}
                        confirmText="Delete Template"
                        variant="destructive"
                        isLoading={isDeleting}
                    />
                </>
            )}
        </div>
    );
}
