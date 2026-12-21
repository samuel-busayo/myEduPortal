import { useCallback, useEffect, useState } from "react";
import {
    Building2,
    CheckCircle2,
    Clock,
    Copy,
    CreditCard,
    Download,
    FileText,
    Image as ImageIcon,
    Landmark,
    Loader2,
    Paperclip,
    Receipt,
    Send,
    ShieldAlert,
    UploadCloud,
    Users,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { saveDocumentInSuite } from "../../lib/inAppBrowser";
import { portalFetch, portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    formatReceiptBytes,
    prepareUniPortReceiptForUpload,
    resolveUniPortProofBadge,
    UNIPORT_RECEIPT_ACCEPT_ATTR,
} from "../../lib/receiptUploadUtils";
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
    const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
    const [paymentReference, setPaymentReference] = useState("");
    const [proofNote, setProofNote] = useState("");
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
    const [receiptOptimizedNote, setReceiptOptimizedNote] = useState<string | null>(null);
    const [preparingReceipt, setPreparingReceipt] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
    const [viewingReceipt, setViewingReceipt] = useState<{
        invoiceNumber: string;
        fileName: string;
        mimeType: string;
        objectUrl: string;
        blob: Blob;
    } | null>(null);

    useEffect(() => {
        return () => {
            if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
        };
    }, [receiptPreviewUrl]);

    useEffect(() => {
        return () => {
            if (viewingReceipt?.objectUrl) URL.revokeObjectURL(viewingReceipt.objectUrl);
        };
    }, [viewingReceipt]);

    const clearReceiptSelection = () => {
        if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
        setReceiptFile(null);
        setReceiptPreviewUrl(null);
        setReceiptOptimizedNote(null);
    };

    const closePaymentModal = () => {
        setSelectedInvoice(null);
        setPaymentReference("");
        setProofNote("");
        clearReceiptSelection();
    };

    const copyText = async (val: string, label: string) => {
        try {
            await navigator.clipboard.writeText(val);
            onToast?.(`${label} copied`);
        } catch {
            onToast?.("Unable to copy text automatically.");
        }
    };

    const handlePickReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.files?.[0];
        e.target.value = "";
        if (!raw) return;
        setPreparingReceipt(true);
        try {
            const prepared = await prepareUniPortReceiptForUpload(raw);
            if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
            setReceiptFile(prepared.file);
            setReceiptPreviewUrl(prepared.isImage ? URL.createObjectURL(prepared.file) : null);
            setReceiptOptimizedNote(
                prepared.wasOptimized
                    ? `Optimized ${formatReceiptBytes(prepared.originalSize)} → ${formatReceiptBytes(prepared.finalSize)}`
                    : formatReceiptBytes(prepared.finalSize)
            );
        } catch (err: any) {
            onToast?.(err?.message || "Invalid payment receipt file.");
        } finally {
            setPreparingReceipt(false);
        }
    };

    const handleViewReceipt = async (inv: any) => {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            onToast?.("Connect to the internet to load the uploaded payment receipt.");
            return;
        }
        setLoadingReceiptId(inv.id);
        try {
            const blob = await portalFetchBlob(PORTAL_ENDPOINTS.BILLING_RECEIPT(inv.id), {
                token: session.token,
            });
            const mimeType = blob.type || inv.receiptMimeType || "application/octet-stream";
            const fileName = inv.receiptFileName || `${inv.invoiceNumber}-receipt`;
            const objectUrl = URL.createObjectURL(blob);
            if (viewingReceipt?.objectUrl) URL.revokeObjectURL(viewingReceipt.objectUrl);
            setViewingReceipt({
                invoiceNumber: inv.invoiceNumber,
                fileName,
                mimeType,
                objectUrl,
                blob,
            });
        } catch (err: any) {
            onToast?.(err?.message || "Unable to load uploaded payment receipt.");
        } finally {
            setLoadingReceiptId(null);
        }
    };

    const handleSaveReceiptToDevice = async () => {
        if (!viewingReceipt) return;
        try {
            const saved = await saveDocumentInSuite({
                filename: viewingReceipt.fileName,
                blob: viewingReceipt.blob,
                mimeType: viewingReceipt.mimeType,
            });
            onToast?.(
                saved.savedPath
                    ? `Receipt saved to ${saved.savedPath}`
                    : `Saved ${viewingReceipt.fileName}`
            );
        } catch (err: any) {
            onToast?.(err?.message || "Unable to save receipt to device.");
        }
    };

    const loadBilling = useCallback(
        async (force = false) => {
            if (!billing) setLoading(true);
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
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            onToast?.("Internet connection required to upload payment receipt for SuperAdmin approval.");
            return;
        }
        if (!receiptFile && !selectedInvoice.hasReceipt) {
            onToast?.("Attach a payment receipt image (PNG/JPG/WEBP) or PDF for SuperAdmin approval.");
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

            const res = await portalFetch<any>(PORTAL_ENDPOINTS.BILLING(), {
                method: "POST",
                token: session.token,
                body: fd,
            });
            onToast?.(
                res?.message ||
                    "Payment receipt uploaded! Your subscription activates once SuperAdmin approves."
            );
            closePaymentModal();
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
    const modalBank = selectedInvoice?.bankDetails || template;

    return (
        <div className="space-y-5 pb-8 text-xs">
            {/* Process Payment & Receipt Upload Modal */}
            {selectedInvoice && (
                <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={handleSubmitProof}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white">
                                    Process Payment &amp; Upload Receipt
                                </h3>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    {selectedInvoice.invoiceNumber} · Transfer total and attach receipt for SuperAdmin approval.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closePaymentModal}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {selectedInvoice.paymentProofStatus === "REJECTED" && selectedInvoice.proofRejectionReason && (
                            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3 text-[11px] text-rose-800 dark:text-rose-200">
                                <strong>Decline Reason:</strong> {selectedInvoice.proofRejectionReason}
                            </div>
                        )}

                        {/* Step 1: Settlement Details */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                                    <Landmark className="w-3.5 h-3.5 text-primary" /> 1. Settlement Account
                                </span>
                                <span className="text-sm font-black text-primary dark:text-sky-400 tabular-nums">
                                    {selectedInvoice.currency}{" "}
                                    {Number(selectedInvoice.totalAmount).toLocaleString("en-NG", {
                                        minimumFractionDigits: 2,
                                    })}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                                <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white truncate">
                                        {modalBank?.bankName || "GenAlpha Settlement Bank"} ·{" "}
                                        {modalBank?.accountName || template?.companyName}
                                    </div>
                                    <div className="font-mono font-black text-sm text-primary dark:text-sky-400 mt-0.5">
                                        {modalBank?.accountNumber || modalBank?.companyEmail || "Contact Support"}
                                    </div>
                                </div>
                                {modalBank?.accountNumber && (
                                    <button
                                        type="button"
                                        onClick={() => void copyText(modalBank.accountNumber, "Account number")}
                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-[11px] inline-flex items-center gap-1 shrink-0"
                                    >
                                        <Copy className="w-3 h-3" /> Copy
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center justify-between rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
                                <span>
                                    Narration: <strong className="font-mono">{selectedInvoice.invoiceNumber}</strong>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => void copyText(selectedInvoice.invoiceNumber, "Invoice narration")}
                                    className="font-bold underline inline-flex items-center gap-1"
                                >
                                    <Copy className="w-3 h-3" /> Copy
                                </button>
                            </div>
                        </div>

                        {/* Step 2: Reference & Receipt */}
                        <div className="space-y-1">
                            <label className="font-bold text-slate-600 dark:text-slate-300">
                                2. Bank Transfer Reference / Session ID *
                            </label>
                            <input
                                required
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder="e.g. NIP-20261220-883920"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 font-mono text-xs"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="font-bold text-slate-600 dark:text-slate-300 block">
                                Attach Payment Receipt (PNG, JPG, WEBP or PDF · Max 4 MB)
                                {selectedInvoice.hasReceipt ? " (Optional — keeps existing)" : " *"}
                            </label>
                            {!receiptFile ? (
                                <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors text-center">
                                    {preparingReceipt ? (
                                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                                    ) : (
                                        <UploadCloud className="w-5 h-5 text-primary" />
                                    )}
                                    <span className="font-bold text-slate-700 dark:text-slate-200">
                                        {preparingReceipt ? "Optimizing image receipt..." : "Tap to attach receipt screenshot or PDF"}
                                    </span>
                                    <span className="text-[10px] text-slate-500">
                                        {selectedInvoice.hasReceipt && selectedInvoice.receiptFileName
                                            ? `On file: ${selectedInvoice.receiptFileName}`
                                            : "Camera photos are auto-compressed for fast mobile upload"}
                                    </span>
                                    <input
                                        type="file"
                                        accept={UNIPORT_RECEIPT_ACCEPT_ATTR}
                                        onChange={handlePickReceipt}
                                        className="hidden"
                                    />
                                </label>
                            ) : (
                                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            {receiptPreviewUrl ? (
                                                <ImageIcon className="w-4 h-4 text-emerald-700 shrink-0" />
                                            ) : (
                                                <Paperclip className="w-4 h-4 text-emerald-700 shrink-0" />
                                            )}
                                            <div className="min-w-0">
                                                <p className="font-bold truncate">{receiptFile.name}</p>
                                                {receiptOptimizedNote && (
                                                    <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                                        {receiptOptimizedNote}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={clearReceiptSelection}
                                            className="p-1 text-slate-500 hover:text-rose-600"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                    {receiptPreviewUrl && (
                                        <img
                                            src={receiptPreviewUrl}
                                            alt="Receipt preview"
                                            className="max-h-36 rounded-lg border border-emerald-200 bg-white object-contain mx-auto"
                                        />
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="space-y-1">
                            <label className="font-bold text-slate-600 dark:text-slate-300">
                                Sender Bank / Payment Note (Optional)
                            </label>
                            <textarea
                                rows={2}
                                value={proofNote}
                                onChange={(e) => setProofNote(e.target.value)}
                                placeholder="Sender bank / transfer date..."
                                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
                            />
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={closePaymentModal}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting || preparingReceipt}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                Submit Payment Receipt
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* In-App Receipt Viewer Modal */}
            {viewingReceipt && (
                <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-5 space-y-3 shadow-2xl">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                                    Attached Receipt · {viewingReceipt.invoiceNumber}
                                </h3>
                                <p className="text-[11px] text-slate-500 truncate">{viewingReceipt.fileName}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewingReceipt(null)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        {viewingReceipt.mimeType.startsWith("image/") ? (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 flex justify-center max-h-80 overflow-auto">
                                <img
                                    src={viewingReceipt.objectUrl}
                                    alt={viewingReceipt.fileName}
                                    className="max-h-72 rounded object-contain"
                                />
                            </div>
                        ) : (
                            <iframe
                                src={viewingReceipt.objectUrl}
                                title={viewingReceipt.fileName}
                                className="w-full h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                            />
                        )}
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => void handleSaveReceiptToDevice()}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                <Download className="w-3.5 h-3.5" /> Save to Device
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewingReceipt(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Close
                            </button>
                        </div>
                    </div>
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
                        {invoices.map((inv: any) => {
                            const proof = resolveUniPortProofBadge(inv);
                            const proofBadgeColor =
                                proof.tone === "emerald"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : proof.tone === "rose"
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : proof.tone === "blue"
                                        ? "bg-blue-50 text-blue-700 border-blue-200"
                                        : "bg-slate-100 text-slate-700 border-slate-200";
                            return (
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
                                            {inv.status !== "VOID" && proof.proofStatus !== "NONE" && (
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${proofBadgeColor}`}
                                                >
                                                    {proof.label}
                                                </span>
                                            )}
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
                                        {proof.proofStatus === "REJECTED" && inv.proofRejectionReason && (
                                            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                                                Declined: {inv.proofRejectionReason}
                                            </p>
                                        )}
                                        {inv.hasReceipt && (
                                            <button
                                                type="button"
                                                disabled={loadingReceiptId === inv.id}
                                                onClick={() => void handleViewReceipt(inv)}
                                                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline pt-0.5"
                                            >
                                                {loadingReceiptId === inv.id ? (
                                                    <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : (
                                                    <Receipt className="w-3 h-3" />
                                                )}
                                                View Attached Receipt
                                            </button>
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
                                                    clearReceiptSelection();
                                                    setSelectedInvoice(inv);
                                                    setPaymentReference(inv.paymentReference || "");
                                                    setProofNote(inv.submittedProofNote || "");
                                                }}
                                                className={`px-3 py-1.5 rounded-xl font-bold text-[11px] text-white ${
                                                    proof.proofStatus === "REJECTED"
                                                        ? "bg-rose-600 hover:bg-rose-700"
                                                        : "bg-primary hover:bg-primary/90"
                                                }`}
                                            >
                                                {proof.proofStatus === "REJECTED"
                                                    ? "Re-upload Receipt"
                                                    : proof.proofStatus === "PENDING_REVIEW"
                                                      ? "Update Receipt / Ref"
                                                      : "Pay & Attach Receipt"}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}

