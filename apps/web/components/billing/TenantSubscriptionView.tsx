"use client";

import React, { useEffect, useState } from "react";
import {
    Building2,
    CheckCircle2,
    Clock,
    Copy,
    CreditCard,
    ExternalLink,
    FileText,
    Image as ImageIcon,
    Landmark,
    Loader2,
    Paperclip,
    Printer,
    Receipt,
    Send,
    ShieldAlert,
    UploadCloud,
    Users,
    X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    type BillingBadgeSummary,
    formatPaymentProofStatusBadge,
    formatReceiptFileSize,
    SAAS_RECEIPT_ACCEPT_ATTR,
} from "@/lib/saas-billing";
import { prepareReceiptFileForUpload } from "@/lib/saas-receipt-client";
import { cn } from "@/lib/utils";

interface SubscriptionInvoiceRow {
    id: string;
    invoiceNumber: string;
    title: string;
    planTier: string;
    pricingMode: string;
    activeStudentCount: number;
    ratePerStudent: number;
    customAmount: number | null;
    totalAmount: number;
    currency: string;
    periodStart: string;
    periodEnd: string;
    dueDate: string;
    status: string;
    paymentProofStatus?: string | null;
    paymentReference: string | null;
    submittedProofNote: string | null;
    submittedAt: string | null;
    hasReceipt?: boolean;
    receiptFileName?: string | null;
    receiptMimeType?: string | null;
    receiptFileSize?: number | null;
    proofReviewedAt?: string | null;
    proofRejectionReason?: string | null;
    paidAt: string | null;
    bankDetails: any;
    notes: string | null;
}

export function TenantSubscriptionView({
    badge,
    entity,
    template,
    invoices,
}: {
    badge: BillingBadgeSummary;
    entity: {
        targetType: "GROUP" | "SCHOOL";
        id: string;
        name: string;
        subdomain: string;
        campusCount: number;
        activeStudents: number;
        status: string;
        approvalStatus: string;
        approvalDeadlineAt: string | null;
        approvedAt: string | null;
        trialForfeited: boolean;
        planTier: string;
        subscriptionStatus: string;
        trialEndsAt: string | null;
        subscriptionEndsAt: string | null;
        billingCycleLabel: string | null;
        billingRatePerStudent: number | null;
        billingCurrency: string;
    };
    template: {
        companyName: string;
        companyEmail: string;
        companyAddress?: string | null;
        bankName?: string | null;
        accountName?: string | null;
        accountNumber?: string | null;
        defaultCurrency: string;
        defaultRatePerStudent: number;
        defaultDurationDays: number;
        invoiceFooterNote?: string | null;
    };
    invoices: SubscriptionInvoiceRow[];
}) {
    const router = useRouter();
    const [selectedInvoice, setSelectedInvoice] = useState<SubscriptionInvoiceRow | null>(null);
    const [paymentReference, setPaymentReference] = useState("");
    const [proofNote, setProofNote] = useState("");
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
    const [receiptOptimizedInfo, setReceiptOptimizedInfo] = useState<string | null>(null);
    const [preparingReceipt, setPreparingReceipt] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [viewingReceiptInvoice, setViewingReceiptInvoice] = useState<SubscriptionInvoiceRow | null>(null);

    useEffect(() => {
        return () => {
            if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
        };
    }, [receiptPreviewUrl]);

    const clearReceiptSelection = () => {
        if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
        setReceiptFile(null);
        setReceiptPreviewUrl(null);
        setReceiptOptimizedInfo(null);
    };

    const closePaymentModal = () => {
        setSelectedInvoice(null);
        setPaymentReference("");
        setProofNote("");
        clearReceiptSelection();
    };

    const copyText = async (value: string, label: string) => {
        try {
            await navigator.clipboard.writeText(value);
            toast.success(`${label} copied`);
        } catch {
            toast.error("Unable to copy automatically");
        }
    };

    const handlePickReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.files?.[0];
        e.target.value = "";
        if (!raw) return;
        setPreparingReceipt(true);
        try {
            const prepared = await prepareReceiptFileForUpload(raw);
            if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
            setReceiptFile(prepared.file);
            setReceiptPreviewUrl(prepared.isImage ? URL.createObjectURL(prepared.file) : null);
            setReceiptOptimizedInfo(
                prepared.wasOptimized
                    ? `Optimized ${formatReceiptFileSize(prepared.originalSize)} → ${formatReceiptFileSize(prepared.finalSize)}`
                    : formatReceiptFileSize(prepared.finalSize)
            );
        } catch (err: any) {
            toast.error(err?.message || "Invalid receipt file");
        } finally {
            setPreparingReceipt(false);
        }
    };

    const toneClass = (tone: BillingBadgeSummary["tone"]) => {
        if (tone === "emerald") return "bg-emerald-50 border-emerald-200 text-emerald-800";
        if (tone === "amber") return "bg-amber-50 border-amber-200 text-amber-900";
        if (tone === "rose") return "bg-rose-50 border-rose-200 text-rose-800";
        if (tone === "blue") return "bg-blue-50 border-blue-200 text-blue-800";
        return "bg-slate-100 border-slate-200 text-slate-700";
    };

    const handleSubmitPaymentProof = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedInvoice) return;
        if (!receiptFile && !selectedInvoice.hasReceipt) {
            toast.error("Please attach a payment receipt image (PNG/JPG/WEBP) or PDF for SuperAdmin approval.");
            return;
        }
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append("invoiceId", selectedInvoice.id);
            fd.append("paymentReference", paymentReference.trim());
            fd.append("submittedProofNote", proofNote.trim());
            if (receiptFile) {
                fd.append("receipt", receiptFile);
            }

            const res = await fetch("/api/portal/billing", {
                method: "POST",
                body: fd,
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Submission failed");
            }
            toast.success(
                data.message ||
                    "Payment confirmation and receipt uploaded. Your plan activates once SuperAdmin approves."
            );
            closePaymentModal();
            router.refresh();
        } catch (err: any) {
            toast.error(err.message || "Failed to submit payment confirmation");
        } finally {
            setSubmitting(false);
        }
    };

    const activeRate = entity.billingRatePerStudent ?? template.defaultRatePerStudent;
    const projectedTermAmount = entity.activeStudents * activeRate;
    const modalBank = selectedInvoice?.bankDetails || template;

    return (
        <div className="space-y-6 pb-10">
            {/* Process Payment & Upload Receipt Modal */}
            <Dialog open={!!selectedInvoice} onOpenChange={(o) => !o && closePaymentModal()}>
                <DialogContent className="sm:max-w-[560px] max-h-[92vh] overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="font-black text-slate-900">
                            Process Payment &amp; Attach Receipt · {selectedInvoice?.invoiceNumber}
                        </DialogTitle>
                        <DialogDescription>
                            Transfer the exact invoice total to the settlement account below, enter your reference, and attach your payment receipt for SuperAdmin approval.
                        </DialogDescription>
                    </DialogHeader>

                    {selectedInvoice && (
                        <form onSubmit={handleSubmitPaymentProof} className="space-y-4">
                            {selectedInvoice.paymentProofStatus === "REJECTED" && selectedInvoice.proofRejectionReason && (
                                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                                    <strong>Previous Receipt Declined:</strong> {selectedInvoice.proofRejectionReason}
                                </div>
                            )}

                            {/* Step 1: Bank Settlement Card */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-black text-slate-800 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                                        <Landmark className="h-3.5 w-3.5 text-primary" />
                                        1. Transfer Settlement Details
                                    </span>
                                    <span className="font-black text-sm text-primary tabular-nums">
                                        {selectedInvoice.currency}{" "}
                                        {selectedInvoice.totalAmount.toLocaleString("en-NG", {
                                            minimumFractionDigits: 2,
                                        })}
                                    </span>
                                </div>
                                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                                    <div className="rounded-lg bg-white border border-slate-200 p-2.5">
                                        <p className="text-[10px] text-slate-400 font-bold uppercase">Bank &amp; Account Name</p>
                                        <p className="font-bold text-slate-900 mt-0.5">
                                            {modalBank?.bankName || "GenAlpha Settlement Bank"}
                                        </p>
                                        <p className="text-slate-600">
                                            {modalBank?.accountName || template.companyName}
                                        </p>
                                    </div>
                                    <div className="rounded-lg bg-white border border-slate-200 p-2.5 flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-[10px] text-slate-400 font-bold uppercase">Account Number</p>
                                            <p className="font-mono font-black text-slate-900 text-sm mt-0.5 truncate">
                                                {modalBank?.accountNumber || modalBank?.companyEmail || "Contact Support"}
                                            </p>
                                        </div>
                                        {modalBank?.accountNumber && (
                                            <button
                                                type="button"
                                                onClick={() => void copyText(modalBank.accountNumber, "Account number")}
                                                className="shrink-0 p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                                title="Copy account number"
                                            >
                                                <Copy className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                                    <span>
                                        Use Narration: <strong className="font-mono">{selectedInvoice.invoiceNumber}</strong>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => void copyText(selectedInvoice.invoiceNumber, "Invoice narration")}
                                        className="font-bold underline inline-flex items-center gap-1"
                                    >
                                        <Copy className="h-3 w-3" /> Copy
                                    </button>
                                </div>
                            </div>

                            {/* Step 2: Reference, Note & Receipt Upload */}
                            <div className="space-y-3">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">
                                        2. Bank Transfer Reference / Session ID *
                                    </Label>
                                    <Input
                                        required
                                        value={paymentReference}
                                        onChange={(e) => setPaymentReference(e.target.value)}
                                        placeholder="e.g. NIP-20261220-883920"
                                        className="rounded-xl font-mono"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">
                                        Attach Payment Receipt (PNG, JPG, WEBP, or PDF · Max 4 MB){selectedInvoice.hasReceipt ? " (Optional — leave empty to keep existing receipt)" : " *"}
                                    </Label>
                                    {!receiptFile ? (
                                        <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 px-4 py-5 cursor-pointer transition-colors">
                                            {preparingReceipt ? (
                                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                                            ) : (
                                                <UploadCloud className="h-6 w-6 text-primary" />
                                            )}
                                            <span className="text-xs font-bold text-slate-700">
                                                {preparingReceipt ? "Optimizing receipt image..." : "Click to select transfer receipt screenshot or PDF"}
                                            </span>
                                            <span className="text-[11px] text-slate-500">
                                                {selectedInvoice.hasReceipt && selectedInvoice.receiptFileName
                                                    ? `Current receipt on file: ${selectedInvoice.receiptFileName}`
                                                    : "Large photos are automatically compressed for fast upload"}
                                            </span>
                                            <input
                                                type="file"
                                                accept={SAAS_RECEIPT_ACCEPT_ATTR}
                                                onChange={handlePickReceipt}
                                                className="hidden"
                                            />
                                        </label>
                                    ) : (
                                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0 text-xs">
                                                    {receiptPreviewUrl ? (
                                                        <ImageIcon className="h-4 w-4 text-emerald-700 shrink-0" />
                                                    ) : (
                                                        <Paperclip className="h-4 w-4 text-emerald-700 shrink-0" />
                                                    )}
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-900 truncate">{receiptFile.name}</p>
                                                        {receiptOptimizedInfo && (
                                                            <p className="text-[11px] text-emerald-700 font-semibold">
                                                                {receiptOptimizedInfo}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={clearReceiptSelection}
                                                    className="h-7 px-2 text-slate-500 hover:text-rose-700"
                                                >
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            </div>
                                            {receiptPreviewUrl && (
                                                <img
                                                    src={receiptPreviewUrl}
                                                    alt="Receipt preview"
                                                    className="max-h-40 rounded-lg border border-emerald-200 bg-white object-contain mx-auto"
                                                />
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">
                                        Sender Account / Transfer Note (Optional)
                                    </Label>
                                    <Textarea
                                        rows={2}
                                        value={proofNote}
                                        onChange={(e) => setProofNote(e.target.value)}
                                        placeholder="e.g. Paid from School Zenith Corporate account on 21 Dec..."
                                        className="rounded-xl"
                                    />
                                </div>
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={closePaymentModal} className="rounded-xl">
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={submitting || preparingReceipt}
                                    className="rounded-xl bg-primary text-white font-bold gap-1.5"
                                >
                                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                    Confirm Payment &amp; Submit Receipt
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Attached Receipt Preview Modal */}
            <Dialog open={!!viewingReceiptInvoice} onOpenChange={(o) => !o && setViewingReceiptInvoice(null)}>
                <DialogContent className="sm:max-w-[560px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="font-black text-slate-900">
                            Uploaded Receipt · {viewingReceiptInvoice?.invoiceNumber}
                        </DialogTitle>
                        <DialogDescription>
                            {viewingReceiptInvoice?.receiptFileName || "Payment receipt"}{" "}
                            {viewingReceiptInvoice?.receiptFileSize
                                ? `(${formatReceiptFileSize(viewingReceiptInvoice.receiptFileSize)})`
                                : ""}
                        </DialogDescription>
                    </DialogHeader>
                    {viewingReceiptInvoice && (
                        <div className="space-y-3">
                            {viewingReceiptInvoice.receiptMimeType?.startsWith("image/") ? (
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 flex justify-center max-h-80 overflow-auto">
                                    <img
                                        src={`/api/portal/billing/${viewingReceiptInvoice.id}/receipt`}
                                        alt={viewingReceiptInvoice.receiptFileName || "Payment receipt"}
                                        className="max-h-72 w-auto rounded object-contain"
                                    />
                                </div>
                            ) : (
                                <iframe
                                    src={`/api/portal/billing/${viewingReceiptInvoice.id}/receipt`}
                                    title="Uploaded receipt PDF"
                                    className="w-full h-72 rounded-xl border border-slate-200"
                                />
                            )}
                            <div className="flex justify-end gap-2">
                                <a
                                    href={`/api/portal/billing/${viewingReceiptInvoice.id}/receipt`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" /> Open Full View
                                </a>
                                <a
                                    href={`/api/portal/billing/${viewingReceiptInvoice.id}/receipt?download=1`}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90"
                                >
                                    Download Receipt
                                </a>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-black tracking-tight text-slate-900">
                            Subscription &amp; Invoices
                        </h1>
                        <span className={cn("px-3 py-1 rounded-full text-xs font-extrabold uppercase border", toneClass(badge.tone))}>
                            {badge.label}
                        </span>
                    </div>
                    <p className="text-sm text-slate-500">
                        {entity.name} ({entity.subdomain}.schmgtportal.com) · Managed by{" "}
                        {entity.targetType === "GROUP" ? "School Director" : "School Administrator"}
                    </p>
                </div>

                <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.print()}
                    className="rounded-xl font-bold text-xs gap-1.5 self-start sm:self-auto"
                >
                    <Printer className="h-4 w-4" />
                    Print Summary
                </Button>
            </div>

            {/* Lifecycle Status Notice */}
            <div className={cn("rounded-2xl border p-4 flex items-start gap-3", toneClass(badge.tone))}>
                {badge.tone === "rose" ? (
                    <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                ) : badge.tone === "amber" ? (
                    <Clock className="h-5 w-5 shrink-0 mt-0.5" />
                ) : (
                    <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                )}
                <div className="text-sm space-y-1">
                    <p className="font-bold">{badge.label}</p>
                    <p className="text-xs opacity-90">{badge.detail}</p>
                </div>
            </div>

            {/* Summary Metrics */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Active Enrolled Students
                        </CardTitle>
                        <Users className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900 tabular-nums">
                            {entity.activeStudents.toLocaleString()}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Across {entity.campusCount} campus(es)</p>
                    </CardContent>
                </Card>

                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Term Rate / Student
                        </CardTitle>
                        <CreditCard className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900 tabular-nums">
                            {entity.billingCurrency} {activeRate.toLocaleString()}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Est. term: {entity.billingCurrency} {projectedTermAmount.toLocaleString()}</p>
                    </CardContent>
                </Card>

                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Current Plan Tier
                        </CardTitle>
                        <Building2 className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-xl font-black text-slate-900">{entity.planTier.replace("_", " ")}</div>
                        <p className="text-xs text-slate-500 mt-1">
                            {entity.subscriptionEndsAt
                                ? `Paid through ${new Date(entity.subscriptionEndsAt).toLocaleDateString()}`
                                : entity.trialEndsAt
                                  ? `Trial ends ${new Date(entity.trialEndsAt).toLocaleDateString()}`
                                  : "Standard term cycle"}
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Settlement Bank
                        </CardTitle>
                        <Landmark className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent className="space-y-0.5 text-xs">
                        <div className="font-black text-slate-900 truncate">
                            {template.bankName || "Direct Invoice Support"}
                        </div>
                        <div className="font-mono font-bold text-primary">
                            {template.accountNumber || template.companyEmail}
                        </div>
                        <div className="text-slate-500 truncate">
                            {template.accountName || template.companyName}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {template.invoiceFooterNote && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                    <strong>Payment Instructions:</strong> {template.invoiceFooterNote}
                </div>
            )}

            {/* Invoices Table */}
            <Card className="border-slate-200/80 rounded-2xl bg-white overflow-hidden">
                <CardHeader className="border-b border-slate-100">
                    <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary" />
                        Institutional Invoices ({invoices.length})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                    {invoices.length === 0 ? (
                        <div className="p-12 text-center text-sm text-slate-500">
                            No subscription invoices have been issued yet.
                        </div>
                    ) : (
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                                    <th className="p-4 font-bold">Invoice #</th>
                                    <th className="p-4 font-bold">Term / Description</th>
                                    <th className="p-4 font-bold">Calculation</th>
                                    <th className="p-4 font-bold">Amount Due</th>
                                    <th className="p-4 font-bold">Coverage Period</th>
                                    <th className="p-4 font-bold">Status</th>
                                    <th className="p-4 font-bold text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {invoices.map((inv) => {
                                    const proofBadge = formatPaymentProofStatusBadge({
                                        status: inv.status,
                                        paymentProofStatus: inv.paymentProofStatus,
                                        paymentReference: inv.paymentReference,
                                        submittedProofNote: inv.submittedProofNote,
                                        receiptStoragePath: inv.hasReceipt ? "attached" : null,
                                        submittedAt: inv.submittedAt,
                                        proofRejectionReason: inv.proofRejectionReason,
                                    });
                                    return (
                                        <tr key={inv.id} className="hover:bg-slate-50/70">
                                            <td className="p-4 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                                            <td className="p-4">
                                                <span className="font-bold text-slate-900 block">{inv.title}</span>
                                                {inv.notes && <span className="text-slate-500">{inv.notes}</span>}
                                            </td>
                                            <td className="p-4 text-slate-600">
                                                {inv.pricingMode === "PER_STUDENT"
                                                    ? `${inv.activeStudentCount} students × ${inv.currency} ${inv.ratePerStudent.toLocaleString()}`
                                                    : "Custom institutional flat fee"}
                                            </td>
                                            <td className="p-4 font-black text-slate-900 tabular-nums">
                                                {inv.currency} {inv.totalAmount.toLocaleString()}
                                            </td>
                                            <td className="p-4 text-slate-600">
                                                <div>
                                                    {new Date(inv.periodStart).toLocaleDateString()} → {new Date(inv.periodEnd).toLocaleDateString()}
                                                </div>
                                                <div className="text-[11px] text-slate-400">
                                                    Due {new Date(inv.dueDate).toLocaleDateString()}
                                                </div>
                                            </td>
                                            <td className="p-4 space-y-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span
                                                        className={cn(
                                                            "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border",
                                                            inv.status === "PAID"
                                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                : inv.status === "OVERDUE"
                                                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                                                  : "bg-amber-50 text-amber-800 border-amber-200"
                                                        )}
                                                    >
                                                        {inv.status}
                                                    </span>
                                                    {inv.status !== "VOID" && proofBadge.status !== "NONE" && (
                                                        <span
                                                            className={cn(
                                                                "px-2.5 py-0.5 rounded-full text-[10px] font-bold border",
                                                                toneClass(proofBadge.tone === "slate" ? "blue" : proofBadge.tone)
                                                            )}
                                                        >
                                                            {proofBadge.label}
                                                        </span>
                                                    )}
                                                </div>
                                                {inv.paymentReference && (
                                                    <div className="text-[11px] font-mono text-blue-700">
                                                        Ref: {inv.paymentReference}
                                                    </div>
                                                )}
                                                {proofBadge.status === "REJECTED" && inv.proofRejectionReason && (
                                                    <div className="text-[11px] text-rose-700 font-semibold max-w-xs">
                                                        {inv.proofRejectionReason}
                                                    </div>
                                                )}
                                                {inv.hasReceipt && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setViewingReceiptInvoice(inv)}
                                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                                                    >
                                                        <Receipt className="h-3 w-3" />
                                                        View Attached Receipt
                                                    </button>
                                                )}
                                            </td>
                                            <td className="p-4 text-right whitespace-nowrap">
                                                {(inv.status === "ISSUED" || inv.status === "OVERDUE") && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() => {
                                                            clearReceiptSelection();
                                                            setSelectedInvoice(inv);
                                                            setPaymentReference(inv.paymentReference || "");
                                                            setProofNote(inv.submittedProofNote || "");
                                                        }}
                                                        className={cn(
                                                            "h-8 rounded-lg text-white text-[11px] font-bold",
                                                            proofBadge.status === "REJECTED"
                                                                ? "bg-rose-600 hover:bg-rose-700"
                                                                : "bg-primary hover:bg-primary/90"
                                                        )}
                                                    >
                                                        {proofBadge.status === "REJECTED"
                                                            ? "Re-upload Receipt"
                                                            : proofBadge.status === "PENDING_REVIEW"
                                                              ? "Update Receipt / Ref"
                                                              : "Pay & Upload Receipt"}
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

