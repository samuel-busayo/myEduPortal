"use client";

import React, { useState } from "react";
import {
    Building2,
    CheckCircle2,
    Clock,
    CreditCard,
    FileText,
    Landmark,
    Loader2,
    Printer,
    Send,
    ShieldAlert,
    Users,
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
import type { BillingBadgeSummary } from "@/lib/saas-billing";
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
    paymentReference: string | null;
    submittedProofNote: string | null;
    submittedAt: string | null;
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
    const [submitting, setSubmitting] = useState(false);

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
        setSubmitting(true);
        try {
            const res = await fetch("/api/portal/billing", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    invoiceId: selectedInvoice.id,
                    paymentReference,
                    submittedProofNote: proofNote,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Submission failed");
            }
            toast.success("Transfer details submitted! Platform verification will update your invoice shortly.");
            setSelectedInvoice(null);
            setPaymentReference("");
            setProofNote("");
            router.refresh();
        } catch (err: any) {
            toast.error(err.message || "Failed to submit transfer note");
        } finally {
            setSubmitting(false);
        }
    };

    const activeRate = entity.billingRatePerStudent ?? template.defaultRatePerStudent;
    const projectedTermAmount = entity.activeStudents * activeRate;

    return (
        <div className="space-y-6 pb-10">
            <Dialog open={!!selectedInvoice} onOpenChange={(o) => !o && setSelectedInvoice(null)}>
                <DialogContent className="sm:max-w-[460px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="font-black text-slate-900">
                            Submit Payment Reference ({selectedInvoice?.invoiceNumber})
                        </DialogTitle>
                        <DialogDescription>
                            Enter your bank transfer reference or narration so GenAlpha EdTech Control Room can confirm receipt.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmitPaymentProof} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-600">Bank Transfer Reference / Session ID</Label>
                            <Input
                                required
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder="e.g. NIP-20261220-883920"
                                className="rounded-xl font-mono"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-600">Transfer Note / Sender Bank (Optional)</Label>
                            <Textarea
                                rows={3}
                                value={proofNote}
                                onChange={(e) => setProofNote(e.target.value)}
                                placeholder="Paid from school corporate account on..."
                                className="rounded-xl"
                            />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setSelectedInvoice(null)} className="rounded-xl">
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submitting} className="rounded-xl bg-primary text-white font-bold gap-1.5">
                                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                Submit Confirmation
                            </Button>
                        </DialogFooter>
                    </form>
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
                                {invoices.map((inv) => (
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
                                        <td className="p-4">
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
                                            {inv.paymentReference && (
                                                <div className="text-[11px] font-mono text-blue-700 mt-1">
                                                    Ref: {inv.paymentReference}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4 text-right">
                                            {(inv.status === "ISSUED" || inv.status === "OVERDUE") && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSelectedInvoice(inv);
                                                        setPaymentReference(inv.paymentReference || "");
                                                        setProofNote(inv.submittedProofNote || "");
                                                    }}
                                                    className="h-8 rounded-lg bg-primary hover:bg-primary/90 text-white text-[11px] font-bold"
                                                >
                                                    {inv.submittedAt ? "Update Payment Ref" : "Submit Payment Ref"}
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

