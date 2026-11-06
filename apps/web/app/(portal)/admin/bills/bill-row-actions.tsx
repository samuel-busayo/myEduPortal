"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { deleteSchoolBill, duplicateSchoolBill } from "@/app/actions/billing";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface BillRowActionsProps {
    bill: {
        id: string;
        title: string;
        status: string;
    };
    classes: any[];
    classArms: any[];
}

export function BillRowActions({
    bill,
    classes,
    classArms,
}: BillRowActionsProps) {
    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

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
            toast.success("Bill schedule deleted.");
            router.refresh();
        }
    };

    const handleClassToggle = (classId: string) => {
        setDupClassIds((prev) => {
            const checked = prev.includes(classId);
            if (checked) {
                const next = prev.filter((id) => id !== classId);
                const armsToRemove = classArms
                    .filter((a) => a.classId === classId)
                    .map((a) => a.id);
                setDupClassArmIds((arms) =>
                    arms.filter((id) => !armsToRemove.includes(id))
                );
                return next;
            }
            return [...prev, classId];
        });
    };

    const handleArmToggle = (armId: string) => {
        setDupClassArmIds((prev) =>
            prev.includes(armId)
                ? prev.filter((id) => id !== armId)
                : [...prev, armId]
        );
    };

    const selectAllClasses = () => setDupClassIds(classes.map((c) => c.id));
    const clearAllClasses = () => {
        setDupClassIds([]);
        setDupClassArmIds([]);
    };

    const filteredClassArms = classArms.filter((arm) =>
        dupClassIds.includes(arm.classId)
    );

    const handleDuplicateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (dupClassIds.length === 0) {
            toast.error("Please select at least one target class.");
            return;
        }

        setIsDuplicating(true);
        const res = await duplicateSchoolBill(bill.id, {
            targetClassIds: dupClassIds,
            targetClassArmIds: dupClassArmIds,
        });
        setIsDuplicating(false);
        setIsDuplicateOpen(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success(
                `Duplicated schedule to ${res.countDuplicated} class/arm draft(s).`
            );
            setDupClassIds([]);
            setDupClassArmIds([]);
            router.refresh();
        }
    };

    return (
        <div className="inline-flex items-center justify-end gap-2 shrink-0">
            <Button
                size="sm"
                variant="outline"
                className="h-8 px-3 rounded-lg border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold"
                asChild
            >
                <Link href={`/admin/bills/${bill.id}`}>
                    {isDraft ? "Itemize & Manage" : "View Invoice"}
                </Link>
            </Button>

            {/* Duplicate Modal */}
            <Dialog open={isDuplicateOpen} onOpenChange={setIsDuplicateOpen}>
                <DialogTrigger asChild>
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 rounded-lg border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-xs font-semibold"
                    >
                        Duplicate
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[560px] max-h-[82vh] bg-white rounded-xl p-0 border border-slate-200 overflow-hidden flex flex-col">
                    <DialogHeader className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 shrink-0">
                        <DialogTitle className="text-base font-bold text-slate-900">
                            Duplicate Schedule to Other Classes
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-0.5">
                            Copy all line items from &ldquo;{bill.title}&rdquo; into new draft schedules for selected classes.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleDuplicateSubmit}
                        className="flex-1 overflow-y-auto p-6 space-y-5"
                    >
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-slate-700">
                                        Target Classes ({dupClassIds.length}{" "}
                                        selected)
                                    </label>
                                    <div className="flex items-center gap-2 text-xs">
                                        <button
                                            type="button"
                                            onClick={selectAllClasses}
                                            className="font-semibold text-slate-800 hover:underline"
                                        >
                                            Select All
                                        </button>
                                        <span className="text-slate-300">·</span>
                                        <button
                                            type="button"
                                            onClick={clearAllClasses}
                                            className="font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 max-h-[150px] overflow-y-auto">
                                    {classes.map((cls) => {
                                        const checked = dupClassIds.includes(
                                            cls.id
                                        );
                                        return (
                                            <button
                                                key={cls.id}
                                                type="button"
                                                onClick={() =>
                                                    handleClassToggle(cls.id)
                                                }
                                                className={cn(
                                                    "px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors",
                                                    checked
                                                        ? "bg-slate-900 text-white border-slate-900"
                                                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                                )}
                                            >
                                                {cls.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {dupClassIds.length > 0 &&
                                filteredClassArms.length > 0 && (
                                    <div className="space-y-2">
                                        <div>
                                            <label className="text-xs font-semibold text-slate-700 block">
                                                Restrict to Specific Arms (Optional)
                                            </label>
                                            <p className="text-[11px] text-slate-500">
                                                Leave unselected to copy to all arms of each selected class.
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 max-h-[140px] overflow-y-auto">
                                            {filteredClassArms.map((arm) => {
                                                const checked =
                                                    dupClassArmIds.includes(
                                                        arm.id
                                                    );
                                                const parentClass =
                                                    classes.find(
                                                        (c) =>
                                                            c.id === arm.classId
                                                    );
                                                return (
                                                    <button
                                                        key={arm.id}
                                                        type="button"
                                                        onClick={() =>
                                                            handleArmToggle(
                                                                arm.id
                                                            )
                                                        }
                                                        className={cn(
                                                            "px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors",
                                                            checked
                                                                ? "bg-emerald-700 text-white border-emerald-700"
                                                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                                        )}
                                                    >
                                                        {parentClass?.name}{" "}
                                                        {arm.name}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                        </div>

                        <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsDuplicateOpen(false)}
                                className="h-9 px-4 rounded-lg border-slate-200 text-xs font-semibold"
                                disabled={isDuplicating}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={
                                    isDuplicating || dupClassIds.length === 0
                                }
                                className="h-9 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                            >
                                {isDuplicating && (
                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                )}
                                Duplicate Schedule
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {isDraft && (
                <>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsDeleteModalOpen(true)}
                        className="h-8 px-2.5 rounded-lg border-slate-200 bg-white text-rose-600 hover:bg-rose-50 hover:border-rose-200 text-xs font-semibold"
                    >
                        Delete
                    </Button>
                    <ConfirmModal
                        isOpen={isDeleteModalOpen}
                        onOpenChange={setIsDeleteModalOpen}
                        onConfirm={handleDelete}
                        title="Delete Draft Bill Schedule?"
                        description={`Permanently delete "${bill.title}"? This action cannot be undone.`}
                        confirmText="Delete Schedule"
                        variant="destructive"
                        isLoading={isDeleting}
                    />
                </>
            )}
        </div>
    );
}
