"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import {
    updateSchoolBill,
    publishSchoolBill,
    deleteSchoolBill,
    duplicateSchoolBill,
    unpublishSchoolBill,
} from "@/app/actions/billing";
import { toast } from "sonner";
import { ExportBillPdf } from "./export-bill-pdf";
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

const DEFAULT_FEE_SUGGESTIONS = [
    "Tuition Fee",
    "Development Levy",
    "ICT / CBT Fee",
    "Laboratory & Practical Fee",
    "Examination & Assessment Fee",
    "PTA Levy",
    "Sports & Co-Curricular Fee",
    "Medical / First Aid Fee",
];

interface BillEditorProps {
    bill: {
        id: string;
        title: string;
        description: string | null;
        status: string;
        class: { name: string };
        classArm: { name: string } | null;
        term: { name: string };
        session: { name: string };
        items: { id: string; name: string; amount: number }[];
        school: {
            name: string;
            themePrimary: string | null;
            themeSecondary: string | null;
            logoUrl: string | null;
            email: string | null;
            reportSettings?: {
                address: string | null;
                telephone: string | null;
                email: string | null;
            } | null;
        };
    };
    previousItemSuggestions: string[];
    classes: any[];
    classArms: any[];
}

export function BillEditor({
    bill,
    previousItemSuggestions = [],
    classes,
    classArms,
}: BillEditorProps) {
    const router = useRouter();
    const [title, setTitle] = useState(bill.title);
    const [description, setDescription] = useState(bill.description || "");
    const [items, setItems] = useState<
        { id?: string; name: string; amount: number }[]
    >(
        bill.items.map((item) => ({
            id: item.id,
            name: item.name,
            amount: item.amount,
        }))
    );

    const [isSaving, setIsSaving] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [isUnpublishing, setIsUnpublishing] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
    const [isUnpublishModalOpen, setIsUnpublishModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
    const [isDuplicating, setIsDuplicating] = useState(false);
    const [dupClassIds, setDupClassIds] = useState<string[]>([]);
    const [dupClassArmIds, setDupClassArmIds] = useState<string[]>([]);

    const isPublished = bill.status === "PUBLISHED";

    const quickAddSuggestions = useMemo(() => {
        const combined = Array.from(
            new Set([...previousItemSuggestions, ...DEFAULT_FEE_SUGGESTIONS])
        );
        const existingLower = new Set(
            items.map((i) => i.name.trim().toLowerCase())
        );
        return combined
            .filter((name) => !existingLower.has(name.trim().toLowerCase()))
            .slice(0, 8);
    }, [previousItemSuggestions, items]);

    const isDirty = useMemo(() => {
        if (title !== bill.title) return true;
        if (description !== (bill.description || "")) return true;
        if (items.length !== bill.items.length) return true;
        return items.some(
            (item, idx) =>
                item.name !== bill.items[idx]?.name ||
                item.amount !== bill.items[idx]?.amount
        );
    }, [title, description, items, bill]);

    const handleAddItem = (prefillName = "") => {
        setItems((prev) => [...prev, { name: prefillName, amount: 0 }]);
    };

    const handleRemoveItem = (index: number) => {
        setItems((prev) => prev.filter((_, i) => i !== index));
    };

    const handleItemChange = (
        index: number,
        field: "name" | "amount",
        value: string | number
    ) => {
        setItems((prev) =>
            prev.map((item, i) => {
                if (i === index) {
                    return {
                        ...item,
                        [field]:
                            field === "amount"
                                ? value === ""
                                    ? 0
                                    : Number(value)
                                : value,
                    };
                }
                return item;
            })
        );
    };

    const validateForm = (): boolean => {
        if (!title.trim()) {
            toast.error("Bill schedule title cannot be empty.");
            return false;
        }
        const invalidItem = items.some(
            (item) => !item.name.trim() || item.amount <= 0
        );
        if (invalidItem) {
            toast.error(
                "Every fee line item must have a description and an amount greater than ₦0."
            );
            return false;
        }
        return true;
    };

    const handleSave = async () => {
        if (!validateForm()) return;

        setIsSaving(true);
        const res = await updateSchoolBill(bill.id, {
            title: title.trim(),
            description: description.trim(),
            items: items.map((i) => ({
                name: i.name.trim(),
                amount: i.amount,
            })),
        });

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Draft fee schedule saved.");
            router.refresh();
        }
        setIsSaving(false);
    };

    const handleConfirmPublish = async () => {
        if (items.length === 0) {
            toast.error(
                "Cannot publish an empty bill. Add at least one fee line item first."
            );
            setIsPublishModalOpen(false);
            return;
        }
        if (!validateForm()) {
            setIsPublishModalOpen(false);
            return;
        }

        setIsPublishing(true);

        // Save any unsaved line-item changes automatically before publishing
        const saveRes = await updateSchoolBill(bill.id, {
            title: title.trim(),
            description: description.trim(),
            items: items.map((i) => ({
                name: i.name.trim(),
                amount: i.amount,
            })),
        });

        if (saveRes.error) {
            toast.error(saveRes.error);
            setIsPublishing(false);
            setIsPublishModalOpen(false);
            return;
        }

        const res = await publishSchoolBill(bill.id);
        setIsPublishModalOpen(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Bill schedule published to Parent Portal.");
            router.refresh();
        }
        setIsPublishing(false);
    };

    const handleConfirmUnpublish = async () => {
        setIsUnpublishing(true);
        const res = await unpublishSchoolBill(bill.id);
        setIsUnpublishModalOpen(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success(
                "Invoice unpublished and returned to Draft status for editing."
            );
            router.refresh();
        }
        setIsUnpublishing(false);
    };

    const handleConfirmDelete = async () => {
        setIsDeleting(true);
        const res = await deleteSchoolBill(bill.id);
        setIsDeleteModalOpen(false);

        if (res.error) {
            toast.error(res.error);
            setIsDeleting(false);
        } else {
            toast.success("Bill schedule deleted.");
            router.push("/admin/bills");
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
        if (!isPublished && isDirty && validateForm()) {
            await updateSchoolBill(bill.id, {
                title: title.trim(),
                description: description.trim(),
                items: items.map((i) => ({
                    name: i.name.trim(),
                    amount: i.amount,
                })),
            });
        }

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
            router.push("/admin/bills?status=DRAFT");
        }
    };

    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

    return (
        <div className="space-y-6">
            <datalist id="suggested-bill-items">
                {Array.from(
                    new Set([
                        ...previousItemSuggestions,
                        ...DEFAULT_FEE_SUGGESTIONS,
                    ])
                ).map((item, idx) => (
                    <option key={idx} value={item} />
                ))}
            </datalist>

            <ConfirmModal
                isOpen={isPublishModalOpen}
                onOpenChange={setIsPublishModalOpen}
                onConfirm={handleConfirmPublish}
                title="Publish Fee Schedule to Parents?"
                description="Publishing saves your current line items, locks modifications, and makes this official fee invoice visible and downloadable on Parent Portal dashboards."
                confirmText="Save & Publish Invoice"
                variant="success"
                isLoading={isPublishing}
            />

            <ConfirmModal
                isOpen={isUnpublishModalOpen}
                onOpenChange={setIsUnpublishModalOpen}
                onConfirm={handleConfirmUnpublish}
                title="Unpublish Invoice & Revert to Draft?"
                description="Reverting to Draft hides this invoice from Parent Portal dashboards so you can modify line items and amounts before publishing again."
                confirmText="Revert to Draft"
                variant="default"
                isLoading={isUnpublishing}
            />

            <ConfirmModal
                isOpen={isDeleteModalOpen}
                onOpenChange={setIsDeleteModalOpen}
                onConfirm={handleConfirmDelete}
                title="Delete Fee Schedule?"
                description="Permanently delete this fee schedule and all of its line items? This action cannot be undone."
                confirmText="Delete Schedule"
                variant="destructive"
                isLoading={isDeleting}
            />

            {/* Status Notice Banner */}
            <div
                className={cn(
                    "p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs",
                    isPublished
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-amber-50 border-amber-200 text-amber-900"
                )}
            >
                <div>
                    <p className="font-bold">
                        {isPublished
                            ? "Published Invoice — Locked for Editing"
                            : "Draft Mode — Editable Fee Schedule"}
                    </p>
                    <p className="mt-0.5 opacity-90">
                        {isPublished
                            ? "Parents of students in this cohort can view and export this invoice. Click Unpublish if you need to revise fee items."
                            : "Add and verify all fee line items below. Unsaved edits are automatically saved when you click Publish Invoice."}
                    </p>
                </div>
                {!isPublished && isDirty && (
                    <span className="px-2.5 py-1 rounded bg-white border border-amber-300 text-[11px] font-bold text-amber-900 self-start sm:self-center shrink-0">
                        Unsaved Changes
                    </span>
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Schedule Details & Actions */}
                <div className="lg:col-span-4 space-y-5">
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                Invoice Details &amp; Notes
                            </h3>
                        </div>

                        <div className="p-5 space-y-4">
                            <div>
                                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                                    Schedule Title
                                </label>
                                <Input
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    disabled={isPublished || isSaving}
                                    className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                                    Payment Instructions / Bank Details
                                </label>
                                <textarea
                                    value={description}
                                    onChange={(e) =>
                                        setDescription(e.target.value)
                                    }
                                    disabled={isPublished || isSaving}
                                    rows={4}
                                    className="w-full p-3 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 disabled:bg-slate-50 disabled:text-slate-500 resize-y"
                                    placeholder="Enter bank account details, due dates, or payment instructions printed on the PDF invoice..."
                                />
                            </div>
                        </div>
                    </div>

                    {/* Actions Card */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                            Schedule Actions
                        </p>

                        {!isPublished ? (
                            <>
                                <Button
                                    onClick={handleSave}
                                    disabled={isSaving || isPublishing}
                                    className="w-full h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                                >
                                    {isSaving && (
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                    )}
                                    Save Draft Changes
                                </Button>

                                <Button
                                    onClick={() => setIsPublishModalOpen(true)}
                                    disabled={
                                        isSaving ||
                                        isPublishing ||
                                        items.length === 0
                                    }
                                    className="w-full h-9 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                                >
                                    {isPublishing && (
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                    )}
                                    Publish Invoice to Parents
                                </Button>
                            </>
                        ) : (
                            <Button
                                onClick={() => setIsUnpublishModalOpen(true)}
                                disabled={isUnpublishing}
                                className="w-full h-9 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                            >
                                {isUnpublishing && (
                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                )}
                                Unpublish &amp; Revert to Draft
                            </Button>
                        )}

                        <div className="pt-1 flex flex-col gap-2">
                            <div className="[&>button]:w-full">
                                <ExportBillPdf
                                    bill={{ ...bill, title, description, items }}
                                />
                            </div>

                            {/* Duplicate Schedule Dialog */}
                            <Dialog
                                open={isDuplicateOpen}
                                onOpenChange={setIsDuplicateOpen}
                            >
                                <DialogTrigger asChild>
                                    <Button
                                        variant="outline"
                                        className="w-full h-9 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                                    >
                                        Duplicate to Other Classes
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="sm:max-w-[560px] max-h-[82vh] bg-white rounded-xl p-0 border border-slate-200 overflow-hidden flex flex-col">
                                    <DialogHeader className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 shrink-0">
                                        <DialogTitle className="text-base font-bold text-slate-900">
                                            Duplicate Breakdown to Other Classes
                                        </DialogTitle>
                                        <DialogDescription className="text-xs text-slate-500 pt-0.5">
                                            Copy these {items.length} fee line item(s) into new draft schedules for selected classes.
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
                                                        Target Classes (
                                                        {dupClassIds.length}{" "}
                                                        selected)
                                                    </label>
                                                    <div className="flex items-center gap-2 text-xs">
                                                        <button
                                                            type="button"
                                                            onClick={
                                                                selectAllClasses
                                                            }
                                                            className="font-semibold text-slate-800 hover:underline"
                                                        >
                                                            Select All
                                                        </button>
                                                        <span className="text-slate-300">
                                                            ·
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={
                                                                clearAllClasses
                                                            }
                                                            className="font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                                                        >
                                                            Clear
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 max-h-[150px] overflow-y-auto">
                                                    {classes.map((cls) => {
                                                        const checked =
                                                            dupClassIds.includes(
                                                                cls.id
                                                            );
                                                        return (
                                                            <button
                                                                key={cls.id}
                                                                type="button"
                                                                onClick={() =>
                                                                    handleClassToggle(
                                                                        cls.id
                                                                    )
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
                                                filteredClassArms.length >
                                                    0 && (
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
                                                            {filteredClassArms.map(
                                                                (arm) => {
                                                                    const checked =
                                                                        dupClassArmIds.includes(
                                                                            arm.id
                                                                        );
                                                                    const parentClass =
                                                                        classes.find(
                                                                            (
                                                                                c
                                                                            ) =>
                                                                                c.id ===
                                                                                arm.classId
                                                                        );
                                                                    return (
                                                                        <button
                                                                            key={
                                                                                arm.id
                                                                            }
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
                                                                            {
                                                                                parentClass?.name
                                                                            }{" "}
                                                                            {
                                                                                arm.name
                                                                            }
                                                                        </button>
                                                                    );
                                                                }
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                        </div>

                                        <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    setIsDuplicateOpen(false)
                                                }
                                                className="h-9 px-4 rounded-lg border-slate-200 text-xs font-semibold"
                                                disabled={isDuplicating}
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                type="submit"
                                                size="sm"
                                                className="h-9 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                                                disabled={
                                                    isDuplicating ||
                                                    dupClassIds.length === 0
                                                }
                                            >
                                                {isDuplicating && (
                                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                                )}
                                                Duplicate Now
                                            </Button>
                                        </div>
                                    </form>
                                </DialogContent>
                            </Dialog>

                            <Button
                                onClick={() => setIsDeleteModalOpen(true)}
                                disabled={isDeleting}
                                variant="outline"
                                className="w-full h-9 rounded-lg border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 text-xs font-semibold"
                            >
                                Delete Bill Schedule
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Right Column: Line Items Breakdown */}
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                    <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">
                                Itemized Fee Breakdown ({items.length})
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                List every tuition, levy, or material charge included in this cohort&apos;s bill.
                            </p>
                        </div>
                        {!isPublished && (
                            <Button
                                type="button"
                                onClick={() => handleAddItem()}
                                variant="outline"
                                size="sm"
                                className="h-8 px-3.5 rounded-lg border-slate-200 text-xs font-semibold text-slate-800 shrink-0"
                            >
                                + Add Fee Line
                            </Button>
                        )}
                    </div>

                    {/* 1-Click Quick-Add Fee Chips */}
                    {!isPublished && quickAddSuggestions.length > 0 && (
                        <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-400 mr-1">
                                Quick add:
                            </span>
                            {quickAddSuggestions.map((label) => (
                                <button
                                    key={label}
                                    type="button"
                                    onClick={() => handleAddItem(label)}
                                    className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 transition-colors"
                                >
                                    + {label}
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="p-6 flex-1 space-y-3">
                        {items.length > 0 ? (
                            <div className="border border-slate-200 rounded-lg overflow-hidden">
                                <div
                                    className={cn(
                                        "grid gap-3 px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500",
                                        isPublished
                                            ? "grid-cols-[32px_1fr_80px_140px]"
                                            : "grid-cols-[32px_1fr_72px_140px_64px]"
                                    )}
                                >
                                    <span>#</span>
                                    <span>Fee Item Description</span>
                                    <span className="text-right">Share</span>
                                    <span className="text-right">
                                        Amount (₦)
                                    </span>
                                    {!isPublished && (
                                        <span className="text-right">
                                            Action
                                        </span>
                                    )}
                                </div>

                                <div className="divide-y divide-slate-100">
                                    {items.map((item, index) => {
                                        const sharePct =
                                            totalAmount > 0 && item.amount > 0
                                                ? Math.round(
                                                      (item.amount /
                                                          totalAmount) *
                                                          100
                                                  )
                                                : 0;

                                        return (
                                            <div
                                                key={index}
                                                className={cn(
                                                    "grid gap-3 px-4 py-2.5 items-center",
                                                    isPublished
                                                        ? "grid-cols-[32px_1fr_80px_140px]"
                                                        : "grid-cols-[32px_1fr_72px_140px_64px]"
                                                )}
                                            >
                                                <span className="text-xs font-semibold text-slate-400 tabular-nums">
                                                    {index + 1}
                                                </span>

                                                <Input
                                                    value={item.name}
                                                    onChange={(e) =>
                                                        handleItemChange(
                                                            index,
                                                            "name",
                                                            e.target.value
                                                        )
                                                    }
                                                    disabled={
                                                        isPublished || isSaving
                                                    }
                                                    placeholder="e.g. Tuition Fee"
                                                    list="suggested-bill-items"
                                                    required
                                                    className="h-9 rounded-md border-slate-200 text-xs font-semibold"
                                                />

                                                <span className="text-right text-xs font-medium text-slate-400 tabular-nums">
                                                    {sharePct}%
                                                </span>

                                                <div className="relative">
                                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                                                        ₦
                                                    </span>
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        step="any"
                                                        value={
                                                            item.amount || ""
                                                        }
                                                        onChange={(e) =>
                                                            handleItemChange(
                                                                index,
                                                                "amount",
                                                                e.target.value
                                                            )
                                                        }
                                                        disabled={
                                                            isPublished ||
                                                            isSaving
                                                        }
                                                        placeholder="0"
                                                        required
                                                        className="h-9 pl-6 rounded-md border-slate-200 text-xs font-bold text-right tabular-nums"
                                                    />
                                                </div>

                                                {!isPublished && (
                                                    <div className="text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleRemoveItem(
                                                                    index
                                                                )
                                                            }
                                                            className="text-xs font-semibold text-slate-400 hover:text-rose-600 px-1.5 py-1"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="border border-dashed border-slate-200 rounded-xl py-12 px-6 text-center space-y-3 bg-slate-50/40">
                                <div>
                                    <p className="text-sm font-bold text-slate-800">
                                        No Fee Line Items Added Yet
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Click{" "}
                                        <strong>+ Add Fee Line</strong> or use one of the quick-add chips above to itemize this schedule.
                                    </p>
                                </div>
                                {!isPublished && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleAddItem()}
                                        className="rounded-lg border-slate-200 text-xs font-semibold"
                                    >
                                        + Add First Fee Item
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Total Summary Footer */}
                    <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Total Payable Amount
                            </span>
                            <p className="text-[11px] text-slate-400">
                                Sum of {items.length} itemized fee line
                                {items.length === 1 ? "" : "s"}
                            </p>
                        </div>
                        <span className="text-2xl font-bold text-slate-900 tabular-nums">
                            ₦
                            {totalAmount.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                            })}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
