"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Plus, Save, Send, AlertCircle, FileText, CheckCircle2, Loader2, Copy, CheckSquare, Square, Undo } from "lucide-react";
import { updateSchoolBill, publishSchoolBill, deleteSchoolBill, duplicateSchoolBill, unpublishSchoolBill } from "@/app/actions/billing";
import { toast } from "sonner";
import { ExportBillPdf } from "./export-bill-pdf";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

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

export function BillEditor({ bill, previousItemSuggestions = [], classes, classArms }: BillEditorProps) {
    const router = useRouter();
    const [title, setTitle] = useState(bill.title);
    const [description, setDescription] = useState(bill.description || "");
    const [items, setItems] = useState<{ id?: string; name: string; amount: number }[]>(
        bill.items.map(item => ({ id: item.id, name: item.name, amount: item.amount }))
    );
    const [isSaving, setIsSaving] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [isUnpublishing, setIsUnpublishing] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Confirmation Modals State
    const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
    const [isUnpublishModalOpen, setIsUnpublishModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    // Duplication Dialog State
    const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
    const [isDuplicating, setIsDuplicating] = useState(false);
    const [dupClassIds, setDupClassIds] = useState<string[]>([]);
    const [dupClassArmIds, setDupClassArmIds] = useState<string[]>([]);

    const isPublished = bill.status === "PUBLISHED";

    const handleAddItem = () => {
        setItems(prev => [...prev, { name: "", amount: 0 }]);
    };

    const handleRemoveItem = (index: number) => {
        setItems(prev => prev.filter((_, i) => i !== index));
    };

    const handleItemChange = (index: number, field: "name" | "amount", value: string | number) => {
        setItems(prev => prev.map((item, i) => {
            if (i === index) {
                return {
                    ...item,
                    [field]: field === "amount" ? (value === "" ? 0 : Number(value)) : value
                };
            }
            return item;
        }));
    };

    const handleSave = async () => {
        if (!title.trim()) {
            toast.error("Bill title cannot be empty.");
            return;
        }

        const invalidItem = items.some(item => !item.name.trim() || item.amount <= 0);
        if (invalidItem) {
            toast.error("All line items must have a valid description and an amount greater than 0.");
            return;
        }

        setIsSaving(true);
        const res = await updateSchoolBill(bill.id, {
            title,
            description,
            items: items.map(i => ({ name: i.name, amount: i.amount }))
        });

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Bill draft saved successfully!");
            router.refresh();
        }
        setIsSaving(false);
    };

    const handleConfirmPublish = async () => {
        if (items.length === 0) {
            toast.error("Cannot publish a bill with no line items. Please add at least one item.");
            setIsPublishModalOpen(false);
            return;
        }

        setIsPublishing(true);
        const res = await publishSchoolBill(bill.id);
        setIsPublishModalOpen(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Bill published successfully!");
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
            toast.success("Bill unpublished successfully and reverted to draft.");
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
            toast.success("Bill deleted successfully.");
            router.push("/admin/bills");
        }
    };

    // Duplication helper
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
            router.push("/admin/bills?status=DRAFT");
        }
    };

    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

    return (
        <div className="space-y-6">
            {/* Native Datalist for autocomplete suggestions */}
            <datalist id="suggested-bill-items">
                {previousItemSuggestions.map((item, idx) => (
                    <option key={idx} value={item} />
                ))}
            </datalist>

            {/* Custom Confirm Modal for Publishing */}
            <ConfirmModal
                isOpen={isPublishModalOpen}
                onOpenChange={setIsPublishModalOpen}
                onConfirm={handleConfirmPublish}
                title="Publish Fee Bill Template"
                description="Are you sure you want to publish this bill? Once published, parents will instantly see this invoice statement on their portal dashboards and you will no longer be able to edit items."
                confirmText="Publish Invoice"
                variant="success"
                isLoading={isPublishing}
            />

            {/* Custom Confirm Modal for Unpublishing */}
            <ConfirmModal
                isOpen={isUnpublishModalOpen}
                onOpenChange={setIsUnpublishModalOpen}
                onConfirm={handleConfirmUnpublish}
                title="Unpublish Fee Bill Template"
                description="Are you sure you want to unpublish this bill? This will revert the template status to a DRAFT, letting you edit/delete line items. Parents will not be able to see this invoice on their dashboards until you publish again."
                confirmText="Unpublish Bill"
                variant="default"
                isLoading={isUnpublishing}
            />

            {/* Custom Confirm Modal for Deletion */}
            <ConfirmModal
                isOpen={isDeleteModalOpen}
                onOpenChange={setIsDeleteModalOpen}
                onConfirm={handleConfirmDelete}
                title="Delete Fee Bill Template"
                description="Are you sure you want to delete this bill schedule template? This action is permanent and cannot be undone."
                confirmText="Delete Template"
                variant="destructive"
                isLoading={isDeleting}
            />

            {/* Status Banner */}
            {isPublished ? (
                <div className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                    <div className="text-xs font-semibold">
                        This bill is **PUBLISHED**. Parents can now see it in their portal and download the PDF. Modifications are locked.
                    </div>
                </div>
            ) : (
                <div className="p-4 bg-amber-50 text-amber-800 border border-amber-200 rounded-2xl flex items-center gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 shrink-0" />
                    <div className="text-xs font-semibold">
                        This bill is a **DRAFT**. Configure the invoice details and line items below, then click **Publish Bill** to make it active.
                    </div>
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
                {/* Meta details form */}
                <div className="lg:col-span-1 space-y-6">
                    <Card className="shadow-sm border-slate-200">
                        <CardHeader className="bg-slate-50/50 border-b px-6 py-4">
                            <CardTitle className="text-base font-bold">General Details</CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Bill Title</Label>
                                <Input
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    disabled={isPublished || isSaving}
                                    className="rounded-xl"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Instructions / Notes</Label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    disabled={isPublished || isSaving}
                                    className="w-full min-h-[100px] p-3 text-sm bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50 disabled:text-slate-500"
                                    placeholder="Enter additional instructions or payment details..."
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Actions block */}
                    <div className="flex flex-col gap-3">
                        <ExportBillPdf bill={{ ...bill, title, description, items }} />

                        {/* Duplication Dialog Button */}
                        <Dialog open={isDuplicateOpen} onOpenChange={setIsDuplicateOpen}>
                            <DialogTrigger asChild>
                                <Button
                                    variant="outline"
                                    className="w-full h-11 font-bold rounded-2xl gap-2 border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm"
                                >
                                    <Copy className="h-4 w-4" />
                                    Duplicate Bill Draft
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
                                        Copy the current item list breakdown into new draft bills for other classes.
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
                                            className="rounded-xl h-11 px-6 font-black uppercase tracking-widest text-xs"
                                            disabled={isDuplicating || dupClassIds.length === 0}
                                        >
                                            {isDuplicating ? (
                                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Duplicating...</>
                                            ) : "Duplicate Now"}
                                        </Button>
                                    </div>
                                </form>
                            </DialogContent>
                        </Dialog>

                        {isPublished ? (
                            <Button
                                onClick={() => setIsUnpublishModalOpen(true)}
                                disabled={isUnpublishing}
                                variant="secondary"
                                className="w-full h-11 font-bold rounded-2xl gap-2 shadow-sm bg-amber-600 hover:bg-amber-700 text-white"
                            >
                                {isUnpublishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo className="h-4 w-4" />}
                                Unpublish Bill Schedule
                            </Button>
                        ) : (
                            <>
                                <Button
                                    onClick={handleSave}
                                    disabled={isSaving || isPublishing}
                                    className="w-full h-11 font-bold rounded-2xl gap-2 shadow-sm"
                                >
                                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                    Save Draft Changes
                                </Button>

                                <Button
                                    onClick={() => setIsPublishModalOpen(true)}
                                    disabled={isSaving || isPublishing}
                                    variant="secondary"
                                    className="w-full h-11 font-bold rounded-2xl gap-2 shadow-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                    {isPublishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                    Publish Bill Schedule
                                </Button>
                            </>
                        )}

                        <Button
                            onClick={() => setIsDeleteModalOpen(true)}
                            disabled={isDeleting}
                            variant="ghost"
                            className="w-full h-11 font-bold rounded-2xl gap-2 text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                            <Trash2 className="h-4 w-4" />
                            Delete Bill Schedule
                        </Button>
                    </div>
                </div>

                {/* Line Items Matrix */}
                <div className="lg:col-span-2">
                    <Card className="shadow-sm border-slate-200 h-full flex flex-col">
                        <CardHeader className="bg-white border-b px-6 py-5 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-lg font-bold">Line Items breakdown</CardTitle>
                                <CardDescription>Itemize all fees making up this class bill.</CardDescription>
                            </div>
                            {!isPublished && (
                                <Button onClick={handleAddItem} variant="outline" size="sm" className="rounded-xl font-bold gap-1 border-slate-200">
                                    <Plus className="h-4 w-4" /> Add Item
                                </Button>
                            )}
                        </CardHeader>
                        <CardContent className="p-6 flex-1 flex flex-col justify-between">
                            <div className="space-y-3">
                                {items.length > 0 ? (
                                    items.map((item, index) => (
                                        <div key={index} className="flex items-center gap-3 animate-in fade-in duration-200">
                                            <span className="text-xs font-bold text-slate-400 w-6 text-center">{index + 1}</span>
                                            {/* Integrated autocomplete list parameter to input */}
                                            <Input
                                                value={item.name}
                                                onChange={(e) => handleItemChange(index, "name", e.target.value)}
                                                disabled={isPublished || isSaving}
                                                placeholder="e.g. Tuition Fee"
                                                className="flex-1 rounded-xl"
                                                list="suggested-bill-items"
                                                required
                                            />
                                            <div className="relative w-40">
                                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-bold">₦</span>
                                                <Input
                                                    type="number"
                                                    value={item.amount || ""}
                                                    onChange={(e) => handleItemChange(index, "amount", e.target.value)}
                                                    disabled={isPublished || isSaving}
                                                    placeholder="0.00"
                                                    className="pl-7 rounded-xl font-bold"
                                                    required
                                                />
                                            </div>
                                            {!isPublished && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleRemoveItem(index)}
                                                    className="h-10 w-10 text-slate-400 hover:text-rose-500 rounded-xl"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            )}
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-12 text-slate-400 italic">
                                        No items added. Click "Add Item" to configure fee schedules.
                                    </div>
                                )}
                            </div>

                            {/* Total summary row */}
                            <div className="pt-6 border-t mt-8 flex justify-between items-center bg-slate-50/50 p-4 rounded-2xl">
                                <span className="text-sm font-extrabold text-slate-500 uppercase tracking-wider">Total Amount</span>
                                <span className="text-2xl font-black text-slate-900">
                                    ₦{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
