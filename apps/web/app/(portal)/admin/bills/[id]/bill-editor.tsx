"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Plus, Save, Send, AlertCircle, FileText, CheckCircle2, Loader2 } from "lucide-react";
import { updateSchoolBill, publishSchoolBill, deleteSchoolBill } from "@/app/actions/billing";
import { toast } from "sonner";
import { ExportBillPdf } from "./export-bill-pdf";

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
        school: { name: string; themePrimary: string | null; themeSecondary: string | null; logoUrl: string | null };
    };
}

export function BillEditor({ bill }: BillEditorProps) {
    const router = useRouter();
    const [title, setTitle] = useState(bill.title);
    const [description, setDescription] = useState(bill.description || "");
    const [items, setItems] = useState<{ id?: string; name: string; amount: number }[]>(
        bill.items.map(item => ({ id: item.id, name: item.name, amount: item.amount }))
    );
    const [isSaving, setIsSaving] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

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

    const handlePublish = async () => {
        if (items.length === 0) {
            toast.error("Cannot publish a bill with no line items. Please add at least one item.");
            return;
        }

        if (confirm("Are you sure you want to publish this bill? Parents will instantly see it and you will no longer be able to edit items.")) {
            setIsPublishing(true);
            const res = await publishSchoolBill(bill.id);
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success("Bill published successfully!");
                router.refresh();
            }
            setIsPublishing(false);
        }
    };

    const handleDelete = async () => {
        if (confirm("Are you sure you want to delete this bill? This cannot be undone.")) {
            setIsDeleting(true);
            const res = await deleteSchoolBill(bill.id);
            if (res.error) {
                toast.error(res.error);
                setIsDeleting(false);
            } else {
                toast.success("Bill deleted successfully.");
                router.push("/admin/bills");
            }
        }
    };

    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

    return (
        <div className="space-y-6">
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

                        {!isPublished && (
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
                                    onClick={handlePublish}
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
                            onClick={handleDelete}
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
                                            <Input
                                                value={item.name}
                                                onChange={(e) => handleItemChange(index, "name", e.target.value)}
                                                disabled={isPublished || isSaving}
                                                placeholder="e.g. Tuition Fee"
                                                className="flex-1 rounded-xl"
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
