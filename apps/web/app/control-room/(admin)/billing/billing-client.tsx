"use client";

import React, { useMemo, useState } from "react";
import {
    Ban,
    CheckCircle2,
    Clock,
    CreditCard,
    DollarSign,
    FileText,
    Loader2,
    Plus,
    Receipt,
    RefreshCw,
    Save,
    Search,
    ShieldAlert,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
    approveOnboardingAction,
    declineSaaSPaymentProofAction,
    forfeitAndSuspendOnboardingAction,
    issueSaaSInvoiceAction,
    markSaaSInvoicePaidAction,
    runBillingLifecycleSweepAction,
    saveInvoiceTemplateAction,
    voidSaaSInvoiceAction,
} from "@/app/actions/control-room";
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
import {
    ConfirmActionDialog,
    type ConfirmActionState,
} from "@/components/control-room/confirm-action-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
    calculateSaaSInvoiceAmount,
    formatBillingBadgeSummary,
    formatPaymentProofStatusBadge,
    formatReceiptFileSize,
} from "@/lib/saas-billing";
import { cn } from "@/lib/utils";

export interface BillingTargetItem {
    targetType: "GROUP" | "SCHOOL";
    id: string;
    name: string;
    subdomain: string;
    email: string | null;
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
    createdAt: string;
}

export interface SaaSInvoiceItem {
    id: string;
    invoiceNumber: string;
    targetType: "GROUP" | "SCHOOL";
    targetId: string;
    targetName: string;
    targetSubdomain: string;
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
    paymentProofStatus: string;
    paymentReference: string | null;
    submittedProofNote: string | null;
    submittedAt: string | null;
    hasReceipt: boolean;
    receiptFileName: string | null;
    receiptMimeType: string | null;
    receiptFileSize: number | null;
    proofReviewedAt: string | null;
    proofRejectionReason: string | null;
    paidAt: string | null;
    notes: string | null;
    createdAt: string;
}

interface TemplateForm {
    companyName: string;
    companyEmail: string;
    companyAddress: string;
    bankName: string;
    accountName: string;
    accountNumber: string;
    defaultCurrency: string;
    defaultRatePerStudent: number;
    defaultDurationDays: number;
    defaultPaymentTermsDays: number;
    invoiceFooterNote: string;
}

export function BillingClient({
    initialTemplate,
    targets,
    invoices,
}: {
    initialTemplate: TemplateForm;
    targets: BillingTargetItem[];
    invoices: SaaSInvoiceItem[];
}) {
    const router = useRouter();
    const [template, setTemplate] = useState<TemplateForm>(initialTemplate);
    const [savingTemplate, setSavingTemplate] = useState(false);
    const [runningSweep, setRunningSweep] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [activeSection, setActiveSection] = useState<"ACCOUNTS" | "INVOICES" | "TEMPLATE">("ACCOUNTS");

    // Issue Invoice Dialog state
    const [issueOpen, setIssueOpen] = useState(false);
    const [issueTarget, setIssueTarget] = useState<BillingTargetItem | null>(null);
    const [invoiceTitle, setInvoiceTitle] = useState("Termly Platform Subscription");
    const [invoicePlanTier, setInvoicePlanTier] = useState<"STANDARD" | "MULTI_CAMPUS" | "ENTERPRISE">("STANDARD");
    const [pricingMode, setPricingMode] = useState<"PER_STUDENT" | "FLAT_FEE">("PER_STUDENT");
    const [ratePerStudent, setRatePerStudent] = useState<number>(initialTemplate.defaultRatePerStudent);
    const [customAmount, setCustomAmount] = useState<number>(0);
    const [durationDays, setDurationDays] = useState<number>(initialTemplate.defaultDurationDays);
    const [paymentTermsDays, setPaymentTermsDays] = useState<number>(initialTemplate.defaultPaymentTermsDays);
    const [invoiceNotes, setInvoiceNotes] = useState("");
    const [issuing, setIssuing] = useState(false);

    // Mark Paid & Decline Receipt modal state
    const [payDialogInvoice, setPayDialogInvoice] = useState<SaaSInvoiceItem | null>(null);
    const [payReference, setPayReference] = useState("");
    const [declineMode, setDeclineMode] = useState(false);
    const [declineReason, setDeclineReason] = useState("");
    const [invoiceFilter, setInvoiceFilter] = useState<
        "ALL" | "PENDING_REVIEW" | "UNPAID" | "REJECTED" | "PAID"
    >("ALL");

    const openIssueModal = (t: BillingTargetItem) => {
        setIssueTarget(t);
        setInvoiceTitle(
            t.billingCycleLabel ||
                `Platform Subscription — ${t.name}`
        );
        setInvoicePlanTier(t.targetType === "GROUP" ? "MULTI_CAMPUS" : "STANDARD");
        setPricingMode("PER_STUDENT");
        setRatePerStudent(
            t.billingRatePerStudent !== null
                ? t.billingRatePerStudent
                : template.defaultRatePerStudent
        );
        setCustomAmount(0);
        setDurationDays(template.defaultDurationDays);
        setPaymentTermsDays(template.defaultPaymentTermsDays);
        setInvoiceNotes("");
        setIssueOpen(true);
    };

    const previewTotal = useMemo(() => {
        if (!issueTarget) return 0;
        return calculateSaaSInvoiceAmount({
            pricingMode,
            activeStudentCount: issueTarget.activeStudents,
            ratePerStudent,
            customAmount,
        });
    }, [issueTarget, pricingMode, ratePerStudent, customAmount]);

    const pendingApprovals = useMemo(
        () => targets.filter((t) => t.approvalStatus === "PENDING"),
        [targets]
    );

    const summary = useMemo(() => {
        const activeTrials = targets.filter((t) => t.subscriptionStatus === "TRIALING").length;
        const forfeited = targets.filter((t) => t.trialForfeited).length;
        const outstandingAmount = invoices
            .filter((i) => i.status === "ISSUED" || i.status === "OVERDUE")
            .reduce((acc, i) => acc + i.totalAmount, 0);
        const collectedAmount = invoices
            .filter((i) => i.status === "PAID")
            .reduce((acc, i) => acc + i.totalAmount, 0);
        const proofSubmittedCount = invoices.filter(
            (i) =>
                (i.status === "ISSUED" || i.status === "OVERDUE") &&
                (i.paymentProofStatus === "PENDING_REVIEW" ||
                    i.hasReceipt ||
                    Boolean(i.paymentReference || i.submittedProofNote))
        ).length;
        return {
            activeTrials,
            forfeited,
            outstandingAmount,
            collectedAmount,
            proofSubmittedCount,
        };
    }, [targets, invoices]);

    const filteredInvoices = useMemo(() => {
        if (invoiceFilter === "ALL") return invoices;
        if (invoiceFilter === "PAID") return invoices.filter((i) => i.status === "PAID");
        if (invoiceFilter === "REJECTED") {
            return invoices.filter(
                (i) => i.status !== "PAID" && i.status !== "VOID" && i.paymentProofStatus === "REJECTED"
            );
        }
        if (invoiceFilter === "PENDING_REVIEW") {
            return invoices.filter(
                (i) =>
                    (i.status === "ISSUED" || i.status === "OVERDUE") &&
                    (i.paymentProofStatus === "PENDING_REVIEW" ||
                        (i.paymentProofStatus === "NONE" &&
                            (i.hasReceipt || Boolean(i.paymentReference || i.submittedProofNote))))
            );
        }
        return invoices.filter((i) => i.status === "ISSUED" || i.status === "OVERDUE");
    }, [invoices, invoiceFilter]);

    const filteredTargets = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return targets;
        return targets.filter(
            (t) =>
                t.name.toLowerCase().includes(q) ||
                t.subdomain.toLowerCase().includes(q) ||
                (t.email && t.email.toLowerCase().includes(q))
        );
    }, [targets, searchQuery]);

    const handleSaveTemplate = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingTemplate(true);
        try {
            const res = await saveInvoiceTemplateAction(template);
            if (res.success) {
                toast.success("Billing invoice template saved.");
                router.refresh();
            } else {
                toast.error(res.error || "Failed to save template.");
            }
        } finally {
            setSavingTemplate(false);
        }
    };

    const handleIssueInvoice = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!issueTarget) return;
        setIssuing(true);
        try {
            const res = await issueSaaSInvoiceAction({
                targetType: issueTarget.targetType,
                targetId: issueTarget.id,
                title: invoiceTitle,
                planTier: invoicePlanTier,
                pricingMode,
                ratePerStudent,
                customAmount,
                durationDays,
                paymentTermsDays,
                notes: invoiceNotes,
            });
            if (res.success) {
                toast.success(`Issued ${res.invoiceNumber} to ${issueTarget.name}.`);
                setIssueOpen(false);
                router.refresh();
            } else {
                toast.error(res.error || "Failed to issue invoice.");
            }
        } finally {
            setIssuing(false);
        }
    };

    const handleConfirmPaid = async () => {
        if (!payDialogInvoice) return;
        setBusyId(payDialogInvoice.id);
        try {
            const res = await markSaaSInvoicePaidAction({
                invoiceId: payDialogInvoice.id,
                paymentReference: payReference,
            });
            if (res.success) {
                toast.success(`Approved payment for ${payDialogInvoice.invoiceNumber} — school plan is now ACTIVE.`);
                setPayDialogInvoice(null);
                setPayReference("");
                setDeclineMode(false);
                setDeclineReason("");
                router.refresh();
            } else {
                toast.error(res.error || "Failed to confirm payment.");
            }
        } finally {
            setBusyId(null);
        }
    };

    const handleDeclineProof = async () => {
        if (!payDialogInvoice) return;
        const clean = declineReason.trim();
        if (!clean) {
            toast.error("Enter a brief reason so the school knows what receipt issue to fix.");
            return;
        }
        setBusyId(payDialogInvoice.id);
        try {
            const res = await declineSaaSPaymentProofAction({
                invoiceId: payDialogInvoice.id,
                reason: clean,
            });
            if (res.success) {
                toast.success(`Declined receipt for ${payDialogInvoice.invoiceNumber}. School notified to re-upload.`);
                setPayDialogInvoice(null);
                setDeclineMode(false);
                setDeclineReason("");
                router.refresh();
            } else {
                toast.error(res.error || "Failed to decline receipt.");
            }
        } finally {
            setBusyId(null);
        }
    };

    const handleRunSweep = async () => {
        setRunningSweep(true);
        try {
            const res = await runBillingLifecycleSweepAction();
            if (res.success) {
                toast.success(
                    `Sweep complete: ${res.suspendedGroups + res.suspendedSchools} 72h expired suspended, ${res.remindedTrials} trial reminder(s), ${res.overdueInvoicesMarked} overdue invoice(s).`
                );
                router.refresh();
            } else {
                toast.error(res.error || "Sweep failed.");
            }
        } finally {
            setRunningSweep(false);
        }
    };

    const handleApprove = async (t: BillingTargetItem, grantTrial: boolean) => {
        setBusyId(t.id);
        try {
            const res = await approveOnboardingAction({
                targetType: t.targetType,
                targetId: t.id,
                grantTrial,
            });
            if (res.success) {
                toast.success(
                    grantTrial
                        ? `${t.name} approved with 30-day free trial.`
                        : `${t.name} activated cleanly.`
                );
                router.refresh();
            } else {
                toast.error(res.error || "Approval failed.");
            }
        } finally {
            setBusyId(null);
        }
    };

    const handleForfeit = (t: BillingTargetItem) => {
        setConfirmDialog({
            title: "Forfeit Free Trial & Suspend?",
            targetBadge: `${t.subdomain}.schmgtportal.com`,
            description: `Forfeit the free trial period and suspend portal access for ${t.name}?`,
            consequenceNote:
                "All portal logins and remaining trial privileges for this school will cease immediately.",
            confirmLabel: "Forfeit & Suspend",
            variant: "warning",
            onConfirm: async () => {
                setBusyId(t.id);
                try {
                    const res = await forfeitAndSuspendOnboardingAction({
                        targetType: t.targetType,
                        targetId: t.id,
                    });
                    if (res.success) {
                        setConfirmDialog(null);
                        toast.warning(`${t.name} trial forfeited & suspended.`);
                        router.refresh();
                    } else {
                        toast.error(res.error || "Action failed.");
                    }
                } finally {
                    setBusyId(null);
                }
            },
        });
    };

    const [confirmDialog, setConfirmDialog] = useState<ConfirmActionState | null>(null);

    const badgeClasses = (tone: string) => {
        if (tone === "emerald") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (tone === "amber") return "bg-amber-50 text-amber-800 border-amber-200";
        if (tone === "rose") return "bg-rose-50 text-rose-700 border-rose-200";
        if (tone === "blue") return "bg-blue-50 text-blue-700 border-blue-200";
        return "bg-slate-100 text-slate-700 border-slate-200";
    };

    return (
        <div className="space-y-6 pb-12">
            {/* Issue Invoice Modal */}
            <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
                <DialogContent className="sm:max-w-[560px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="font-black text-slate-900">
                            Issue Institutional Invoice
                        </DialogTitle>
                        <DialogDescription>
                            {issueTarget
                                ? `${issueTarget.name} (${issueTarget.activeStudents.toLocaleString()} active enrolled students across ${issueTarget.campusCount} campus(es))`
                                : ""}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleIssueInvoice} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-600">Invoice Title / Term Label</Label>
                            <Input
                                required
                                value={invoiceTitle}
                                onChange={(e) => setInvoiceTitle(e.target.value)}
                                className="rounded-xl"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-600">Pricing Model</Label>
                                <Select
                                    value={pricingMode}
                                    onValueChange={(v) => setPricingMode(v as "PER_STUDENT" | "FLAT_FEE")}
                                >
                                    <SelectTrigger className="rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="PER_STUDENT">Per Active Student</SelectItem>
                                        <SelectItem value="FLAT_FEE">Custom Flat Amount</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-600">Plan Tier</Label>
                                <Select
                                    value={invoicePlanTier}
                                    onValueChange={(v) => setInvoicePlanTier(v as any)}
                                >
                                    <SelectTrigger className="rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="STANDARD">Standard Single-Campus</SelectItem>
                                        <SelectItem value="MULTI_CAMPUS">Multi-Campus Network</SelectItem>
                                        <SelectItem value="ENTERPRISE">Enterprise Custom</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            {pricingMode === "PER_STUDENT" ? (
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">
                                        Rate ({template.defaultCurrency})
                                    </Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={ratePerStudent}
                                        onChange={(e) => setRatePerStudent(Number(e.target.value) || 0)}
                                        className="rounded-xl"
                                    />
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">
                                        Flat Fee ({template.defaultCurrency})
                                    </Label>
                                    <Input
                                        type="number"
                                        min={1}
                                        step="0.01"
                                        value={customAmount}
                                        onChange={(e) => setCustomAmount(Number(e.target.value) || 0)}
                                        className="rounded-xl"
                                    />
                                </div>
                            )}
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-600">Cycle (Days)</Label>
                                <Input
                                    type="number"
                                    min={1}
                                    value={durationDays}
                                    onChange={(e) => setDurationDays(Number(e.target.value) || 90)}
                                    className="rounded-xl"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-600">Due In (Days)</Label>
                                <Input
                                    type="number"
                                    min={1}
                                    value={paymentTermsDays}
                                    onChange={(e) => setPaymentTermsDays(Number(e.target.value) || 14)}
                                    className="rounded-xl"
                                />
                            </div>
                        </div>

                        <div className="rounded-xl bg-slate-900 text-white p-4 flex items-center justify-between">
                            <div>
                                <p className="text-[11px] uppercase tracking-wider text-slate-300 font-bold">
                                    Calculated Invoice Total
                                </p>
                                <p className="text-xs text-slate-400">
                                    {pricingMode === "PER_STUDENT"
                                        ? `${issueTarget?.activeStudents.toLocaleString() || 0} active students × ${template.defaultCurrency} ${ratePerStudent.toLocaleString()}`
                                        : "Flat institutional rate"}
                                </p>
                            </div>
                            <span className="text-2xl font-black text-amber-400 tabular-nums">
                                {template.defaultCurrency} {previewTotal.toLocaleString()}
                            </span>
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-600">Notes (Optional)</Label>
                            <Textarea
                                value={invoiceNotes}
                                onChange={(e) => setInvoiceNotes(e.target.value)}
                                placeholder="Term notes or negotiated concession details..."
                                className="rounded-xl"
                                rows={2}
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIssueOpen(false)} className="rounded-xl">
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={issuing || previewTotal <= 0}
                                className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold"
                            >
                                {issuing ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Receipt className="h-4 w-4 mr-1.5" />}
                                Issue &amp; Email Invoice
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Review Payment Receipt & Approve Modal */}
            <Dialog
                open={!!payDialogInvoice}
                onOpenChange={(o) => {
                    if (!o) {
                        setPayDialogInvoice(null);
                        setDeclineMode(false);
                        setDeclineReason("");
                    }
                }}
            >
                <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="font-black text-slate-900">
                            Verify Payment Receipt · {payDialogInvoice?.invoiceNumber}
                        </DialogTitle>
                        <DialogDescription>
                            Inspect the uploaded receipt from{" "}
                            <span className="font-bold text-slate-900">{payDialogInvoice?.targetName}</span> (
                            {payDialogInvoice?.currency}{" "}
                            {payDialogInvoice?.totalAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })}).
                            Approving activates <span className="font-bold">{payDialogInvoice?.planTier}</span> through{" "}
                            {payDialogInvoice ? new Date(payDialogInvoice.periodEnd).toLocaleDateString() : ""}.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Transfer Reference
                                </p>
                                <p className="font-mono font-bold text-slate-900 mt-0.5">
                                    {payDialogInvoice?.paymentReference || "Not entered"}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Submitted At
                                </p>
                                <p className="font-semibold text-slate-700 mt-0.5">
                                    {payDialogInvoice?.submittedAt
                                        ? new Date(payDialogInvoice.submittedAt).toLocaleString()
                                        : "No timestamp"}
                                </p>
                            </div>
                        </div>

                        {payDialogInvoice?.submittedProofNote && (
                            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                                <strong>School Submitted Note:</strong> {payDialogInvoice.submittedProofNote}
                            </div>
                        )}

                        {payDialogInvoice?.paymentProofStatus === "REJECTED" && payDialogInvoice.proofRejectionReason && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                                <strong>Previous Decline Reason:</strong> {payDialogInvoice.proofRejectionReason}
                            </div>
                        )}

                        {payDialogInvoice && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div>
                                        <span className="font-bold text-slate-800">Attached Payment Receipt: </span>
                                        {payDialogInvoice.hasReceipt ? (
                                            <span className="text-slate-600">
                                                {payDialogInvoice.receiptFileName || "receipt"}
                                                {payDialogInvoice.receiptFileSize
                                                    ? ` (${formatReceiptFileSize(payDialogInvoice.receiptFileSize)})`
                                                    : ""}
                                            </span>
                                        ) : (
                                            <span className="text-amber-700 font-semibold">
                                                No file uploaded (reference/note only)
                                            </span>
                                        )}
                                    </div>
                                    {payDialogInvoice.hasReceipt && (
                                        <div className="flex items-center gap-2">
                                            <a
                                                href={`/api/portal/billing/${payDialogInvoice.id}/receipt`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs font-bold text-blue-700 hover:underline px-2.5 py-1 rounded-lg bg-white border border-blue-200"
                                            >
                                                Open Full View
                                            </a>
                                            <a
                                                href={`/api/portal/billing/${payDialogInvoice.id}/receipt?download=1`}
                                                className="text-xs font-bold text-slate-700 hover:underline px-2.5 py-1 rounded-lg bg-white border border-slate-200"
                                            >
                                                Download
                                            </a>
                                        </div>
                                    )}
                                </div>

                                {payDialogInvoice.hasReceipt &&
                                    payDialogInvoice.receiptMimeType?.startsWith("image/") && (
                                        <div className="rounded-lg border border-slate-200 bg-white p-2 flex justify-center max-h-72 overflow-auto">
                                            <img
                                                src={`/api/portal/billing/${payDialogInvoice.id}/receipt`}
                                                alt={payDialogInvoice.receiptFileName || "Payment receipt"}
                                                className="max-h-64 w-auto rounded object-contain"
                                            />
                                        </div>
                                    )}

                                {payDialogInvoice.hasReceipt &&
                                    payDialogInvoice.receiptMimeType === "application/pdf" && (
                                        <iframe
                                            src={`/api/portal/billing/${payDialogInvoice.id}/receipt`}
                                            title="Payment receipt PDF"
                                            className="w-full h-64 rounded-lg border border-slate-200 bg-white"
                                        />
                                    )}
                            </div>
                        )}

                        {!declineMode ? (
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-600">
                                    Confirmed Bank Transfer / Receipt Reference
                                </Label>
                                <Input
                                    value={payReference}
                                    onChange={(e) => setPayReference(e.target.value)}
                                    placeholder={payDialogInvoice?.paymentReference || "e.g. NIP-20261220-XYZ"}
                                    className="rounded-xl"
                                />
                            </div>
                        ) : (
                            <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                                <Label className="text-xs font-bold text-rose-800">
                                    Decline Reason (shown in school portal &amp; emailed for receipt re-upload)
                                </Label>
                                <Textarea
                                    value={declineReason}
                                    onChange={(e) => setDeclineReason(e.target.value)}
                                    rows={3}
                                    placeholder="e.g. Amount transferred is incomplete, or receipt screenshot is unreadable."
                                    className="rounded-xl bg-white"
                                />
                            </div>
                        )}
                    </div>
                    <DialogFooter className="flex-wrap gap-2 sm:justify-between">
                        {!declineMode ? (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={Boolean(busyId)}
                                    onClick={() => setDeclineMode(true)}
                                    className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 font-bold"
                                >
                                    Decline Receipt
                                </Button>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setPayDialogInvoice(null)}
                                        className="rounded-xl"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="button"
                                        disabled={Boolean(busyId)}
                                        onClick={() => void handleConfirmPaid()}
                                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
                                    >
                                        {busyId === payDialogInvoice?.id && (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        )}
                                        Approve Payment &amp; Activate Plan
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setDeclineMode(false);
                                        setDeclineReason("");
                                    }}
                                    className="rounded-xl"
                                >
                                    Back
                                </Button>
                                <Button
                                    type="button"
                                    disabled={Boolean(busyId) || !declineReason.trim()}
                                    onClick={() => void handleDeclineProof()}
                                    className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold gap-1.5"
                                >
                                    {busyId === payDialogInvoice?.id && (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    )}
                                    Confirm Decline &amp; Request Re-upload
                                </Button>
                            </>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                        Trials, Onboarding Approvals &amp; Billing
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Verify new schools within 72 hours, configure institutional invoice rates &amp; durations, and track termly payments.
                    </p>
                </div>

                <Button
                    type="button"
                    variant="outline"
                    disabled={runningSweep}
                    onClick={() => void handleRunSweep()}
                    className="h-10 rounded-xl border-slate-200 bg-white font-bold text-xs gap-2 self-start lg:self-auto"
                >
                    <RefreshCw className={cn("h-3.5 w-3.5", runningSweep && "animate-spin")} />
                    Run 72h &amp; Trial Sweep
                </Button>
            </div>

            {/* KPI Strip */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Pending 72h Approvals
                        </CardTitle>
                        <Clock className="h-4 w-4 text-amber-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">{pendingApprovals.length}</div>
                        <p className="text-xs text-slate-500 mt-1">{summary.forfeited} forfeited after 72h</p>
                    </CardContent>
                </Card>

                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Active 30-Day Trials
                        </CardTitle>
                        <CheckCircle2 className="h-4 w-4 text-blue-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">{summary.activeTrials}</div>
                        <p className="text-xs text-slate-500 mt-1">Approved institutions on trial</p>
                    </CardContent>
                </Card>

                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Open / Overdue Invoices
                        </CardTitle>
                        <FileText className="h-4 w-4 text-rose-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900 tabular-nums">
                            {template.defaultCurrency} {summary.outstandingAmount.toLocaleString()}
                        </div>
                        {summary.proofSubmittedCount > 0 ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveSection("INVOICES");
                                    setInvoiceFilter("PENDING_REVIEW");
                                }}
                                className="text-xs font-bold text-blue-700 hover:underline mt-1 text-left"
                            >
                                {summary.proofSubmittedCount} receipt(s) pending approval →
                            </button>
                        ) : (
                            <p className="text-xs text-slate-500 mt-1">
                                0 awaiting payment confirmation
                            </p>
                        )}
                    </CardContent>
                </Card>

                <Card className="border-slate-200/80 rounded-2xl bg-white">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Confirmed Revenue
                        </CardTitle>
                        <DollarSign className="h-4 w-4 text-emerald-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-emerald-700 tabular-nums">
                            {template.defaultCurrency} {summary.collectedAmount.toLocaleString()}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Verified paid term invoices</p>
                    </CardContent>
                </Card>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1">
                    {(
                        [
                            { id: "ACCOUNTS", label: `Institutions & Approvals (${targets.length})` },
                            {
                                id: "INVOICES",
                                label:
                                    summary.proofSubmittedCount > 0
                                        ? `Issued Invoices (${invoices.length}) · ${summary.proofSubmittedCount} Pending`
                                        : `Issued Invoices (${invoices.length})`,
                            },
                            { id: "TEMPLATE", label: "Invoice Rate & Bank Template" },
                        ] as const
                    ).map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveSection(tab.id)}
                            className={cn(
                                "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors",
                                activeSection === tab.id
                                    ? "bg-slate-900 text-white"
                                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {activeSection === "ACCOUNTS" && (
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Search institutions..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 h-9 bg-white rounded-xl text-sm"
                        />
                    </div>
                )}
            </div>

            {/* Section 1: Institutions & 72h Approvals */}
            {activeSection === "ACCOUNTS" && (
                <div className="grid gap-4 sm:grid-cols-2">
                    {filteredTargets.map((t) => {
                        const badge = formatBillingBadgeSummary({
                            status: t.status,
                            approvalStatus: t.approvalStatus,
                            subscriptionStatus: t.subscriptionStatus,
                            approvalDeadlineAt: t.approvalDeadlineAt,
                            trialEndsAt: t.trialEndsAt,
                            subscriptionEndsAt: t.subscriptionEndsAt,
                            trialForfeited: t.trialForfeited,
                        });
                        return (
                            <Card key={`${t.targetType}-${t.id}`} className="bg-white border-slate-200/80 rounded-2xl">
                                <CardContent className="p-5 space-y-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h3 className="font-black text-base text-slate-900 truncate">{t.name}</h3>
                                            <p className="text-xs font-mono text-slate-500">
                                                {t.subdomain}.schmgtportal.com · {t.targetType === "GROUP" ? `${t.campusCount} campuses` : "Single campus"}
                                            </p>
                                        </div>
                                        <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border shrink-0", badgeClasses(badge.tone))}>
                                            {badge.label}
                                        </span>
                                    </div>

                                    <p className="text-xs text-slate-600">{badge.detail}</p>

                                    <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Active Students</span>
                                            <strong className="text-slate-900 font-black">{t.activeStudents.toLocaleString()}</strong>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Agreed Rate</span>
                                            <strong className="text-slate-900 font-black">
                                                {t.billingCurrency} {(t.billingRatePerStudent ?? template.defaultRatePerStudent).toLocaleString()}
                                            </strong>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Controller</span>
                                            <strong className="text-slate-900 font-black">
                                                {t.targetType === "GROUP" ? "Director" : "School Admin"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        {t.approvalStatus === "PENDING" && (
                                            <>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    disabled={busyId === t.id}
                                                    onClick={() => void handleApprove(t, true)}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold h-9"
                                                >
                                                    Approve &amp; Start 30d Trial
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={busyId === t.id}
                                                    onClick={() => void handleForfeit(t)}
                                                    className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-bold h-9"
                                                >
                                                    <Ban className="h-3.5 w-3.5 mr-1" /> Forfeit
                                                </Button>
                                            </>
                                        )}
                                        {t.approvalStatus === "EXPIRED_SUSPENDED" && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={busyId === t.id}
                                                onClick={() => void handleApprove(t, false)}
                                                className="border-slate-300 text-slate-800 rounded-xl text-xs font-bold h-9"
                                            >
                                                Reinstate Without Trial
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => openIssueModal(t)}
                                            className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold h-9 ml-auto gap-1.5"
                                        >
                                            <Plus className="h-3.5 w-3.5" /> Issue Invoice
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}

            {/* Section 2: Issued Invoices Ledger */}
            {activeSection === "INVOICES" && (
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {(
                            [
                                { id: "ALL", label: `All (${invoices.length})` },
                                {
                                    id: "PENDING_REVIEW",
                                    label: `Pending Approval (${summary.proofSubmittedCount})`,
                                },
                                { id: "UNPAID", label: "Unpaid / Overdue" },
                                { id: "REJECTED", label: "Declined Proofs" },
                                { id: "PAID", label: "Paid" },
                            ] as const
                        ).map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => setInvoiceFilter(f.id)}
                                className={cn(
                                    "px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors",
                                    invoiceFilter === f.id
                                        ? "bg-slate-900 text-white border-slate-900"
                                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                                )}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>

                    <Card className="bg-white border-slate-200/80 rounded-2xl overflow-hidden">
                        <CardContent className="p-0 overflow-x-auto">
                            {filteredInvoices.length === 0 ? (
                                <div className="p-12 text-center text-sm text-slate-500">
                                    No SaaS invoices match this filter.
                                </div>
                            ) : (
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
                                            <th className="p-3.5 font-bold">Invoice</th>
                                            <th className="p-3.5 font-bold">Institution</th>
                                            <th className="p-3.5 font-bold">Calculation</th>
                                            <th className="p-3.5 font-bold">Total</th>
                                            <th className="p-3.5 font-bold">Due / Period</th>
                                            <th className="p-3.5 font-bold">Status / Receipt Proof</th>
                                            <th className="p-3.5 font-bold text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredInvoices.map((inv) => {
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
                                                    <td className="p-3.5">
                                                        <span className="font-mono font-bold text-slate-900 block">
                                                            {inv.invoiceNumber}
                                                        </span>
                                                        <span className="text-[11px] text-slate-500">{inv.title}</span>
                                                    </td>
                                                    <td className="p-3.5">
                                                        <span className="font-bold text-slate-900 block">{inv.targetName}</span>
                                                        <span className="font-mono text-[11px] text-slate-500">
                                                            {inv.targetSubdomain}
                                                        </span>
                                                    </td>
                                                    <td className="p-3.5 text-slate-600">
                                                        {inv.pricingMode === "PER_STUDENT"
                                                            ? `${inv.activeStudentCount} × ${inv.currency} ${inv.ratePerStudent.toLocaleString()}`
                                                            : "Custom Flat Fee"}
                                                    </td>
                                                    <td className="p-3.5 font-black text-slate-900 tabular-nums">
                                                        {inv.currency} {inv.totalAmount.toLocaleString()}
                                                    </td>
                                                    <td className="p-3.5 text-slate-600">
                                                        <div>Due {new Date(inv.dueDate).toLocaleDateString()}</div>
                                                        <div className="text-[11px] text-slate-400">
                                                            Ends {new Date(inv.periodEnd).toLocaleDateString()}
                                                        </div>
                                                    </td>
                                                    <td className="p-3.5 space-y-1">
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            <span
                                                                className={cn(
                                                                    "px-2 py-0.5 rounded-full text-[10px] font-black uppercase border inline-block",
                                                                    inv.status === "PAID"
                                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                        : inv.status === "OVERDUE"
                                                                          ? "bg-rose-50 text-rose-700 border-rose-200"
                                                                          : inv.status === "VOID"
                                                                            ? "bg-slate-100 text-slate-500 border-slate-200"
                                                                            : "bg-amber-50 text-amber-800 border-amber-200"
                                                                )}
                                                            >
                                                                {inv.status}
                                                            </span>
                                                            {inv.status !== "VOID" && proofBadge.status !== "NONE" && (
                                                                <span
                                                                    className={cn(
                                                                        "px-2 py-0.5 rounded-full text-[10px] font-bold border inline-block",
                                                                        badgeClasses(proofBadge.tone)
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
                                                        {inv.hasReceipt && (
                                                            <a
                                                                href={`/api/portal/billing/${inv.id}/receipt`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                                                            >
                                                                <Receipt className="h-3 w-3" />
                                                                {inv.receiptFileName || "View Receipt"}
                                                            </a>
                                                        )}
                                                    </td>
                                                    <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                                                        {(inv.status === "ISSUED" || inv.status === "OVERDUE") && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        setPayDialogInvoice(inv);
                                                                        setPayReference(inv.paymentReference || "");
                                                                        setDeclineMode(false);
                                                                        setDeclineReason("");
                                                                    }}
                                                                    className={cn(
                                                                        "h-7 rounded-lg text-white text-[11px] font-bold",
                                                                        proofBadge.status === "PENDING_REVIEW"
                                                                            ? "bg-blue-600 hover:bg-blue-700"
                                                                            : "bg-emerald-600 hover:bg-emerald-700"
                                                                    )}
                                                                >
                                                                    {proofBadge.status === "PENDING_REVIEW"
                                                                        ? "Review & Approve"
                                                                        : "Mark Paid"}
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    onClick={async () => {
                                                                        await voidSaaSInvoiceAction(inv.id);
                                                                        router.refresh();
                                                                    }}
                                                                    className="h-7 rounded-lg text-slate-500 hover:text-rose-700 text-[11px]"
                                                                >
                                                                    Void
                                                                </Button>
                                                            </>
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
            )}

            {/* Section 3: Editable Manual Invoice Template */}
            {activeSection === "TEMPLATE" && (
                <Card className="bg-white border-slate-200/80 rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-slate-700" />
                            Global Manual Billing &amp; Invoice Template
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSaveTemplate} className="space-y-4">
                            <div className="grid sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Issuer Company Name</Label>
                                    <Input
                                        required
                                        value={template.companyName}
                                        onChange={(e) => setTemplate({ ...template, companyName: e.target.value })}
                                        className="rounded-xl"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Billing Contact Email</Label>
                                    <Input
                                        required
                                        type="email"
                                        value={template.companyEmail}
                                        onChange={(e) => setTemplate({ ...template, companyEmail: e.target.value })}
                                        className="rounded-xl"
                                    />
                                </div>
                            </div>

                            <div className="grid sm:grid-cols-3 gap-4">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Settlement Bank Name</Label>
                                    <Input
                                        value={template.bankName}
                                        onChange={(e) => setTemplate({ ...template, bankName: e.target.value })}
                                        placeholder="e.g. Zenith Bank / Providus"
                                        className="rounded-xl"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Account Name</Label>
                                    <Input
                                        value={template.accountName}
                                        onChange={(e) => setTemplate({ ...template, accountName: e.target.value })}
                                        placeholder="GenAlpha EdTech Solution LTD"
                                        className="rounded-xl"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Account Number</Label>
                                    <Input
                                        value={template.accountNumber}
                                        onChange={(e) => setTemplate({ ...template, accountNumber: e.target.value })}
                                        placeholder="10-digit NUBAN"
                                        className="rounded-xl font-mono"
                                    />
                                </div>
                            </div>

                            <div className="grid sm:grid-cols-4 gap-4">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Currency</Label>
                                    <Input
                                        value={template.defaultCurrency}
                                        onChange={(e) => setTemplate({ ...template, defaultCurrency: e.target.value.toUpperCase() })}
                                        className="rounded-xl font-mono"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Default Rate / Student</Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={template.defaultRatePerStudent}
                                        onChange={(e) => setTemplate({ ...template, defaultRatePerStudent: Number(e.target.value) || 0 })}
                                        className="rounded-xl"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Default Duration (Days)</Label>
                                    <Input
                                        type="number"
                                        min={1}
                                        value={template.defaultDurationDays}
                                        onChange={(e) => setTemplate({ ...template, defaultDurationDays: Number(e.target.value) || 90 })}
                                        className="rounded-xl"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-slate-600">Payment Window (Days)</Label>
                                    <Input
                                        type="number"
                                        min={1}
                                        value={template.defaultPaymentTermsDays}
                                        onChange={(e) => setTemplate({ ...template, defaultPaymentTermsDays: Number(e.target.value) || 14 })}
                                        className="rounded-xl"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-600">Footer Payment Instructions</Label>
                                <Textarea
                                    rows={3}
                                    value={template.invoiceFooterNote}
                                    onChange={(e) => setTemplate({ ...template, invoiceFooterNote: e.target.value })}
                                    className="rounded-xl"
                                />
                            </div>

                            <Button
                                type="submit"
                                disabled={savingTemplate}
                                className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold gap-2"
                            >
                                {savingTemplate ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                Save Billing Template
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            )}

            <ConfirmActionDialog
                state={confirmDialog}
                onClose={() => setConfirmDialog(null)}
                isBusy={Boolean(busyId)}
            />
        </div>
    );
}

