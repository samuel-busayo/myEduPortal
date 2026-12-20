import { useCallback, useEffect, useState } from "react";
import {
    Building2,
    CheckCircle2,
    Clock,
    CreditCard,
    FileText,
    Landmark,
    Loader2,
    RefreshCw,
    Send,
    ShieldAlert,
    Users,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { SectionSkeleton } from "./SectionSkeleton";

interface InAppSubscriptionSectionProps {
    session: PortalSessionState;
    initialBillingSummary?: any | null;
    onToast?: (msg: string) => void;
    onUpdated?: (fresh: any) => void;
}

export function InAppSubscriptionSection({
    session,
    initialBillingSummary = null,
    onToast,
    onUpdated,
}: InAppSubscriptionSectionProps) {
    const scope = `billing:${session.user.id}:${session.user.groupId || session.user.schoolId || "default"}`;
    const [billing, setBilling] = useState<any | null>(initialBillingSummary);
    const [loading, setLoading] = useState(!initialBillingSummary);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
    const [paymentReference, setPaymentReference] = useState("");
    const [proofNote, setProofNote] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const loadBilling = useCallback(
        async (force = false) => {
            if (!billing) setLoading(true);
            else if (force) setRefreshing(true);
            try {
                if (force) {
                    const fresh = await portalFetch<any>(PORTAL_ENDPOINTS.BILLING(), {
                        token: session.token,
                    });
                    setBilling(fresh);
                    onUpdated?.(fresh);
                } else {
                    const res = await portalFetchWithVault<any>(
                        scope,
                        "subscription",
                        PORTAL_ENDPOINTS.BILLING(),
                        { token: session.token },
                        (fresh) => {
                            setBilling(fresh);
                            onUpdated?.(fresh);
                        }
                    );
                    if (res?.data) {
                        setBilling(res.data);
                        onUpdated?.(res.data);
                    }
                }
            } catch (err: any) {
                if (!billing) {
                    onToast?.(err?.message || "Unable to load subscription overview.");
                }
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [scope, session.token]
    );

    useEffect(() => {
        void loadBilling(false);
    }, [loadBilling]);

    const handleSubmitProof = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedInvoice) return;
        setSubmitting(true);
        try {
            await portalFetch(PORTAL_ENDPOINTS.BILLING(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    invoiceId: selectedInvoice.id,
                    paymentReference,
                    submittedProofNote: proofNote,
                }),
            });
            onToast?.("Transfer reference submitted! Control Room will confirm shortly.");
            setSelectedInvoice(null);
            setPaymentReference("");
            setProofNote("");
            void loadBilling(true);
        } catch (err: any) {
            onToast?.(err?.message || "Failed to submit transfer details.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading && !billing) {
        return <SectionSkeleton variant="overview" label="Loading Subscription & Invoices" />;
    }

    if (!billing?.entity || !billing?.badge) {
        return (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                Subscription details are managed by your institutional controller.
            </div>
        );
    }

    const { badge, entity, template, invoices = [] } = billing;
    const toneClass =
        badge.tone === "rose"
            ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
            : badge.tone === "amber"
              ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
              : badge.tone === "blue"
                ? "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200"
                : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200";

    const activeRate = Number(entity.billingRatePerStudent ?? template?.defaultRatePerStudent ?? 0);
    const estTermTotal = Number(entity.activeStudents || 0) * activeRate;

    return (
        <div className="space-y-5 pb-8 text-xs">
            {/* Proof Submission Modal */}
            {selectedInvoice && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={handleSubmitProof}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
                    >
                        <div>
                            <h3 className="text-base font-black text-slate-900 dark:text-white">
                                Submit Transfer Reference ({selectedInvoice.invoiceNumber})
                            </h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Notify GenAlpha EdTech Control Room once bank transfer is completed.
                            </p>
                        </div>
                        <div className="space-y-1">
                            <label className="font-bold text-slate-600 dark:text-slate-300">
                                Bank Transfer Reference *
                            </label>
                            <input
                                required
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder="e.g. NIP-20261220-883920"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 font-mono text-xs"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="font-bold text-slate-600 dark:text-slate-300">
                                Transfer Note (Optional)
                            </label>
                            <textarea
                                rows={3}
                                value={proofNote}
                                onChange={(e) => setProofNote(e.target.value)}
                                placeholder="Sender bank / date paid..."
                                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
                            />
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedInvoice(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                Submit
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Header */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-slate-900 dark:text-white">
                            Subscription &amp; Invoices
                        </h2>
                        <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase ${toneClass}`}>
                            {badge.label}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                        {entity.name} ({entity.subdomain}.schmgtportal.com)
                    </p>
                </div>
                <button
                    type="button"
                    disabled={refreshing}
                    onClick={() => void loadBilling(true)}
                    className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                    Refresh Status
                </button>
            </div>

            <div className={`rounded-2xl border p-4 flex items-start gap-3 ${toneClass}`}>
                {badge.tone === "rose" ? (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                ) : badge.tone === "amber" ? (
                    <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div>
                    <p className="font-bold">{badge.label}</p>
                    <p className="text-[11px] opacity-90 mt-0.5">{badge.detail}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                        <Users className="w-3 h-3" /> Active Students
                    </span>
                    <div className="text-xl font-black">{Number(entity.activeStudents || 0).toLocaleString()}</div>
                    <p className="text-[11px] text-slate-500">{entity.campusCount} campus(es)</p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                        <CreditCard className="w-3 h-3" /> Term Rate / Student
                    </span>
                    <div className="text-xl font-black">
                        {entity.billingCurrency} {activeRate.toLocaleString()}
                    </div>
                    <p className="text-[11px] text-slate-500">
                        Est: {entity.billingCurrency} {estTermTotal.toLocaleString()}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                        <Building2 className="w-3 h-3" /> Plan Tier
                    </span>
                    <div className="text-lg font-black">{String(entity.planTier || "TRIAL").replace("_", " ")}</div>
                    <p className="text-[11px] text-slate-500">
                        {entity.subscriptionEndsAt
                            ? `Paid until ${new Date(entity.subscriptionEndsAt).toLocaleDateString()}`
                            : entity.trialEndsAt
                              ? `Trial ends ${new Date(entity.trialEndsAt).toLocaleDateString()}`
                              : "Term billing cycle"}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                        <Landmark className="w-3 h-3" /> Settlement Bank
                    </span>
                    <div className="font-black truncate">{template?.bankName || "Contact Support"}</div>
                    <div className="font-mono font-bold text-primary dark:text-sky-400">
                        {template?.accountNumber || template?.companyEmail}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{template?.accountName}</div>
                </div>
            </div>

            {template?.invoiceFooterNote && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 text-[11px] text-slate-600 dark:text-slate-300">
                    <strong>Instructions:</strong> {template.invoiceFooterNote}
                </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 font-black flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    Issued Invoices ({invoices.length})
                </div>
                {invoices.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        No institutional invoices have been issued yet.
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {invoices.map((inv: any) => (
                            <div
                                key={inv.id}
                                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono font-black">{inv.invoiceNumber}</span>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                                                inv.status === "PAID"
                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                    : inv.status === "OVERDUE"
                                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                                      : "bg-amber-50 text-amber-800 border-amber-200"
                                            }`}
                                        >
                                            {inv.status}
                                        </span>
                                    </div>
                                    <p className="font-bold text-slate-800 dark:text-slate-200">{inv.title}</p>
                                    <p className="text-[11px] text-slate-500">
                                        {inv.pricingMode === "PER_STUDENT"
                                            ? `${inv.activeStudentCount} students × ${inv.currency} ${Number(inv.ratePerStudent).toLocaleString()}`
                                            : "Custom Flat Fee"}{" "}
                                        · Due {new Date(inv.dueDate).toLocaleDateString()}
                                    </p>
                                    {inv.paymentReference && (
                                        <p className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                                            Ref: {inv.paymentReference}
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-center gap-3 justify-between sm:justify-end">
                                    <span className="text-base font-black tabular-nums">
                                        {inv.currency} {Number(inv.totalAmount).toLocaleString()}
                                    </span>
                                    {(inv.status === "ISSUED" || inv.status === "OVERDUE") && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedInvoice(inv);
                                                setPaymentReference(inv.paymentReference || "");
                                                setProofNote(inv.submittedProofNote || "");
                                            }}
                                            className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground font-bold text-[11px]"
                                        >
                                            {inv.submittedAt ? "Update Ref" : "Submit Payment Ref"}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

