import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
    CheckCircle2,
    Copy,
    Download,
    Eye,
    FileText,
    Loader2,
    Lock,
    Megaphone,
    Pencil,
    Plus,
    Save,
    Search,
    ShieldCheck,
    Sparkles,
    Trash2,
    Upload,
    Wallet,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { executeAdminMutationWithOffline } from "../../lib/adminOfflineSync";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { stageFileInOfflineBlobs } from "../../lib/offlineFiles";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch, portalFetchBlob } from "../../lib/portalApi";
import { mutateVaultSnapshot } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    sanitizeClientUploadError,
    uploadFileWithPresignedSlot,
} from "../../lib/portalUpload";
import { optimizeUniPortImageFile } from "../../lib/imageOptimizer";
import { getInitials } from "../../lib/staffUtils";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { AdminConfirmRemoveModal } from "./personnel/AdminTeacherBulkModal";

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

const QUICK_CIRCULAR_TEMPLATES = [
    {
        label: "Staff Briefing",
        title: "Notice of Academic Staff Briefing",
        targets: ["CLASS_TEACHERS", "TEACHERS"],
        body: "Dear Teachers,\n\nPlease be informed that a mandatory academic staff briefing will hold in the Staff Conference Room.\n\nDate: \nTime: \nAgenda: Termly Assessment & Report Sheet Review\n\nKindly be punctual.",
    },
    {
        label: "Exam Timetable",
        title: "Termly Examination Schedule & Guidelines",
        targets: ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"],
        body: "Dear Staff, Students, and Parents,\n\nPlease find the official timetable and guidelines for upcoming assessments. Students should verify CBT credentials ahead of time.",
    },
    {
        label: "PTA Meeting",
        title: "Notice of General PTA Meeting",
        targets: ["CLASS_TEACHERS", "TEACHERS", "PARENTS"],
        body: "Dear Parents, Guardians, and Staff,\n\nYou are cordially invited to our upcoming Parent-Teacher Association (PTA) meeting.\n\nDate: \nTime: \nVenue: School Hall",
    },
    {
        label: "Mid-Term Break",
        title: "Mid-Term Break & Resumption Notice",
        targets: ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"],
        body: "Please be informed that the school will observe its Mid-Term Break from [Start Date], and resume on [Resumption Date].\n\nWarm regards,\nSchool Management",
    },
    {
        label: "Fee Reminder",
        title: "Termly School Fees Reminder",
        targets: ["PARENTS"],
        body: "Dear Parents/Guardians,\n\nKindly review your ward's termly bill on the Parent Portal and ensure outstanding balances are settled promptly.\n\nThank you for your cooperation.",
    },
];

const PRIMARY_COLOR_SWATCHES = [
    { name: "Navy", value: "#141f52" },
    { name: "Slate", value: "#0f172a" },
    { name: "Ocean", value: "#0369a1" },
    { name: "Indigo", value: "#3730a3" },
    { name: "Violet", value: "#5b21b6" },
    { name: "Crimson", value: "#881337" },
    { name: "Emerald", value: "#064e3b" },
    { name: "Forest", value: "#14532d" },
    { name: "Teal", value: "#0f766e" },
    { name: "Cyan", value: "#0e7490" },
    { name: "Blue", value: "#1d4ed8" },
    { name: "Fuchsia", value: "#86198f" },
    { name: "Rose", value: "#9f1239" },
    { name: "Ruby", value: "#7f1d1d" },
    { name: "Brown", value: "#78350f" },
    { name: "Bronze", value: "#713f12" },
    { name: "Olive", value: "#3f6212" },
    { name: "Pine", value: "#1e3a8a" },
    { name: "Charcoal", value: "#1f2937" },
    { name: "Midnight", value: "#020617" },
];

const SECONDARY_COLOR_SWATCHES = [
    { name: "Gold", value: "#c8a84b" },
    { name: "Orange", value: "#FF6D1F" },
    { name: "Amber", value: "#f59e0b" },
    { name: "Yellow", value: "#eab308" },
    { name: "Emerald", value: "#10b981" },
    { name: "Blue", value: "#3b82f6" },
    { name: "Violet", value: "#8b5cf6" },
    { name: "Pink", value: "#ec4899" },
    { name: "Rose", value: "#f43f5e" },
    { name: "Crimson", value: "#dc2626" },
    { name: "Rust", value: "#b45309" },
    { name: "Deep Red", value: "#991b1b" },
    { name: "Dark Purple", value: "#4c1d95" },
    { name: "Mahogany", value: "#701a75" },
    { name: "Forest", value: "#065f46" },
    { name: "Midnight Blue", value: "#1e3a8a" },
    { name: "Dark Bronze", value: "#854d0e" },
    { name: "Plum", value: "#7e22ce" },
    { name: "Slate", value: "#0f172a" },
    { name: "Navy Blue", value: "#141f52" },
];

function formatFileBytes(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface AdminBillsAnnouncementsSettingsProps {
    section: "bills" | "announcements" | "settings";
    session: PortalSessionState;
    data: any;
    campusId?: string;
    onSchoolBrandingUpdated?: (school: any) => void;
    onReloadBootstrap: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

export function AdminBillsAnnouncementsSettings({
    section,
    session,
    data,
    campusId,
    onSchoolBrandingUpdated,
    onReloadBootstrap,
    onOpenDocument,
    onToast,
}: AdminBillsAnnouncementsSettingsProps) {
    const classes: any[] = data?.classes || [];
    const sessions: any[] = data?.sessions || [];
    const allBills: any[] = data?.bills || [];
    const allAnnouncements: any[] = data?.announcements || [];

    // ── Bills state ──
    const [billTab, setBillTab] = useState<"DRAFT" | "PUBLISHED" | "ALL">("DRAFT");
    const [billSearch, setBillSearch] = useState("");
    const [billSessionFilter, setBillSessionFilter] = useState("all");
    const [billClassFilter, setBillClassFilter] = useState("all");

    const [createBillOpen, setCreateBillOpen] = useState(false);
    const [billTitle, setBillTitle] = useState("");
    const [billDesc, setBillDesc] = useState("");
    const [billClassIds, setBillClassIds] = useState<string[]>([]);
    const [billStatus, setBillStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
    const [billItems, setBillItems] = useState<Array<{ name: string; amount: string }>>([
        { name: "Tuition Fee", amount: "" },
    ]);
    const [creatingBill, setCreatingBill] = useState(false);

    // Edit Bill Line Items Modal
    const [editBillModal, setEditBillModal] = useState<{
        id: string;
        title: string;
        description: string;
        status: "DRAFT" | "PUBLISHED";
        className: string;
        termName: string;
        items: Array<{ name: string; amount: string }>;
    } | null>(null);
    const [savingBillEdit, setSavingBillEdit] = useState(false);

    // Duplicate & Delete Confirm state
    const [dupBill, setDupBill] = useState<any | null>(null);
    const [dupTargets, setDupTargets] = useState<string[]>([]);
    const [duplicating, setDuplicating] = useState(false);
    const [deleteBillTarget, setDeleteBillTarget] = useState<any | null>(null);
    const [deletingBill, setDeletingBill] = useState(false);

    // ── Announcements state ──
    const [noticeTitle, setNoticeTitle] = useState("");
    const [noticeBody, setNoticeBody] = useState("");
    const [noticeTargets, setNoticeTargets] = useState<string[]>([
        "PARENTS",
        "STUDENTS",
        "TEACHERS",
        "CLASS_TEACHERS",
    ]);
    const [noticeFile, setNoticeFile] = useState<File | null>(null);
    const [sendingNotice, setSendingNotice] = useState(false);
    const [noticeSearch, setNoticeSearch] = useState("");
    const [noticeTargetFilter, setNoticeTargetFilter] = useState("ALL");
    const [deleteNoticeTarget, setDeleteNoticeTarget] = useState<any | null>(null);
    const [deletingNotice, setDeletingNotice] = useState(false);

    // ── Settings state ──
    const [schoolNameDraft, setSchoolNameDraft] = useState(data?.school?.name || "");
    const [campusNameDraft, setCampusNameDraft] = useState(data?.school?.campusName || "");
    const [themePrimaryDraft, setThemePrimaryDraft] = useState(
        data?.school?.themePrimary || "#141f52"
    );
    const [themeSecondaryDraft, setThemeSecondaryDraft] = useState(
        data?.school?.themeSecondary || "#c8a84b"
    );
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [savingBrand, setSavingBrand] = useState(false);
    const [offlineAuthDays, setOfflineAuthDays] = useState<number>(
        Number(data?.school?.offlineAuthMaxDays || 0)
    );
    const [savingOfflinePolicy, setSavingOfflinePolicy] = useState(false);

    useEffect(() => {
        if (billClassIds.length === 0 && classes[0]?.id) {
            setBillClassIds([classes[0].id]);
        }
    }, [classes, billClassIds.length]);

    useEffect(() => {
        if (data?.school) {
            setSchoolNameDraft(data.school.name || "");
            setCampusNameDraft(data.school.campusName || "");
            setThemePrimaryDraft(data.school.themePrimary || "#141f52");
            setThemeSecondaryDraft(data.school.themeSecondary || "#c8a84b");
            if (data.school.offlineAuthMaxDays !== undefined) {
                setOfflineAuthDays(Number(data.school.offlineAuthMaxDays || 0));
            }
        }
    }, [data?.school]);

    const postAdmin = (payload: Record<string, any>, attachmentBlobIds?: string[]) =>
        executeAdminMutationWithOffline({
            session,
            campusId,
            payload,
            attachmentBlobIds,
        });

    const previousItemSuggestions = useMemo(() => {
        const names = new Set<string>();
        for (const b of allBills) {
            for (const it of b.items || []) {
                if (it?.name) names.add(String(it.name).trim());
            }
        }
        for (const def of DEFAULT_FEE_SUGGESTIONS) names.add(def);
        return Array.from(names).slice(0, 10);
    }, [allBills]);

    // ═══════════════════════════════════════════════════════════════════════════
    // 1. SCHOOL BILLS & FEE SCHEDULES
    // ═══════════════════════════════════════════════════════════════════════════
    if (section === "bills") {
        const draftBills = allBills.filter((b) => b.status === "DRAFT");
        const publishedBills = allBills.filter((b) => b.status === "PUBLISHED");
        const readyDraftsCount = draftBills.filter((b) => (b.items?.length || 0) > 0).length;
        const coveredClasses = new Set(publishedBills.map((b) => b.classId)).size;
        const avgPublishedFee =
            publishedBills.length > 0
                ? Math.round(
                    publishedBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0) /
                    publishedBills.length
                )
                : 0;

        const filteredBills = allBills.filter((b) => {
            if (billTab !== "ALL" && b.status !== billTab) return false;
            if (billSessionFilter !== "all" && b.sessionId !== billSessionFilter) return false;
            if (billClassFilter !== "all" && b.classId !== billClassFilter) return false;
            if (billSearch.trim()) {
                const q = billSearch.trim().toLowerCase();
                const hay = [
                    b.title,
                    b.description,
                    b.class?.name,
                    b.classArm?.name,
                    b.term?.name,
                    b.session?.name,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const handleCreateBills = async (e: FormEvent) => {
            e.preventDefault();
            const cleanItems = billItems
                .filter((i) => i.name.trim() && Number(i.amount) > 0)
                .map((i) => ({ name: i.name.trim(), amount: Number(i.amount) }));
            if (!billTitle.trim() || billClassIds.length === 0 || cleanItems.length === 0) {
                onToast("Enter bill title, select classes, and add at least one line item.");
                return;
            }
            setCreatingBill(true);
            try {
                const r = await postAdmin({
                    action: "CREATE_BILLS_BATCH",
                    title: billTitle.trim(),
                    description: billDesc.trim() || null,
                    classIds: billClassIds,
                    classArmIds: [],
                    termId: data?.selectedTermId,
                    sessionId: data?.selectedSessionId,
                    status: billStatus,
                    items: cleanItems,
                });
                setBillTitle("");
                setBillDesc("");
                setBillItems([{ name: "Tuition Fee", amount: "" }]);
                setCreateBillOpen(false);
                onToast(`Created ${r?.countCreated || billClassIds.length} class bill(s).`);
                onReloadBootstrap();
            } catch (err: any) {
                onToast(err?.message || "Failed to create school bill.");
            } finally {
                setCreatingBill(false);
            }
        };

        const handleSaveBillEdit = async (targetStatus?: "DRAFT" | "PUBLISHED") => {
            if (!editBillModal) return;
            const cleanItems = editBillModal.items
                .filter((i) => i.name.trim() && Number(i.amount) >= 0)
                .map((i) => ({ name: i.name.trim(), amount: Number(i.amount || 0) }));
            if (!editBillModal.title.trim() || cleanItems.length === 0) {
                onToast("Bill title and at least one fee item are required.");
                return;
            }
            setSavingBillEdit(true);
            try {
                const nextStatus = targetStatus || editBillModal.status;
                const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
                const nextTitle = editBillModal.title.trim();
                const nextDesc = editBillModal.description.trim() || null;

                await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              bills: (prev.bills || []).map((b: any) =>
                                  b.id === editBillModal.id
                                      ? {
                                            ...b,
                                            title: nextTitle,
                                            description: nextDesc,
                                            status: nextStatus,
                                            items: cleanItems,
                                        }
                                      : b
                              ),
                          }
                        : prev
                );

                const res = await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || null,
                    action: "BILL_UPSERT",
                    label: `Update bill "${nextTitle}"`,
                    payload: {
                        billId: editBillModal.id,
                        title: nextTitle,
                        description: nextDesc,
                        status: nextStatus,
                        items: cleanItems,
                    },
                    token: session.token,
                    snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                });
                setEditBillModal(null);
                onToast(
                    res.syncedImmediately
                        ? nextStatus === "PUBLISHED"
                            ? "Fee schedule saved & published to parents."
                            : "Fee schedule draft updated."
                        : "Bill changes saved offline & queued for sync."
                );
                if (res.syncedImmediately) onReloadBootstrap();
            } catch (err: any) {
                onToast(err?.message || "Failed to save bill updates.");
            } finally {
                setSavingBillEdit(false);
            }
        };

        return (
            <div className="space-y-5 text-xs">
                {/* Hero Banner */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold uppercase">
                                <Wallet className="w-3 h-3" /> Bursary &amp; Fee Schedules
                            </span>
                            {data?.activeSession?.name && (
                                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                    {data.activeSession.name}
                                </span>
                            )}
                            {data?.activeTerm?.name && (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                    {data.activeTerm.name}
                                </span>
                            )}
                        </div>
                        <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
                            School Bills &amp; Fee Schedules
                        </h2>
                        <p className="text-slate-500 max-w-2xl">
                            Create class fee schedules, edit itemized tuition &amp; levies, duplicate breakdowns across classes, and publish PDF invoices to parent portals.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {readyDraftsCount > 0 && (
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        const r = await postAdmin({ action: "PUBLISH_ALL_BILLS" });
                                        onToast(`Published ${r?.publishedCount || 0} draft bill(s).`);
                                        onReloadBootstrap();
                                    } catch (e: any) {
                                        onToast(e?.message || "Failed to publish drafts.");
                                    }
                                }}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Publish {readyDraftsCount} Drafts
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setCreateBillOpen(true)}
                            className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-3.5 h-3.5" /> Create School Bill
                        </button>
                    </div>
                </div>

                {/* 4 KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                        <span className="text-[10px] font-bold uppercase text-amber-600">
                            Draft Schedules
                        </span>
                        <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                            {draftBills.length}
                        </p>
                        <p className="text-[11px] text-slate-500">{readyDraftsCount} itemized &amp; ready</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                        <span className="text-[10px] font-bold uppercase text-emerald-600">
                            Published Invoices
                        </span>
                        <p className="text-2xl font-black text-emerald-700">
                            {publishedBills.length}
                        </p>
                        <p className="text-[11px] text-slate-500">Live on Parent Portal</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                        <span className="text-[10px] font-bold uppercase text-indigo-600">
                            Class Coverage
                        </span>
                        <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                            {coveredClasses} / {classes.length}
                        </p>
                        <p className="text-[11px] text-slate-500">Active classes with published bill</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                        <span className="text-[10px] font-bold uppercase text-primary">
                            Avg Published Fee
                        </span>
                        <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                            ₦{avgPublishedFee.toLocaleString()}
                        </p>
                        <p className="text-[11px] text-slate-500">Across published fee schedules</p>
                    </div>
                </div>

                {/* Status Tabs & Search Filters */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                        {(
                            [
                                { id: "DRAFT", label: `Drafts (${draftBills.length})` },
                                { id: "PUBLISHED", label: `Published (${publishedBills.length})` },
                                { id: "ALL", label: `All (${allBills.length})` },
                            ] as const
                        ).map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setBillTab(t.id)}
                                className={`px-3 py-1.5 rounded-lg font-bold ${billTab === t.id
                                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                        : "text-slate-500"
                                    }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                                value={billSearch}
                                onChange={(e) => setBillSearch(e.target.value)}
                                placeholder="Search title, class, term..."
                                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            />
                        </div>
                        <select
                            value={billSessionFilter}
                            onChange={(e) => setBillSessionFilter(e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            <option value="all">All Sessions</option>
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                </option>
                            ))}
                        </select>
                        <select
                            value={billClassFilter}
                            onChange={(e) => setBillClassFilter(e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            <option value="all">All Classes</option>
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Bills Grid */}
                {filteredBills.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-slate-500">
                        No school bills match this view. Click &ldquo;Create School Bill&rdquo; to add a schedule.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredBills.map((b) => (
                            <div
                                key={b.id}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 shadow-sm"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="space-y-0.5">
                                        <span
                                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${b.status === "PUBLISHED"
                                                    ? "bg-emerald-100 text-emerald-700"
                                                    : "bg-amber-100 text-amber-800"
                                                }`}
                                        >
                                            {b.status}
                                        </span>
                                        <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 pt-0.5">
                                            {b.title}
                                        </h4>
                                        <p className="text-[11px] text-slate-500">
                                            {b.class?.name} {b.classArm?.name || ""} · {b.term?.name} (
                                            {b.session?.name})
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <strong className="text-base text-emerald-600 block">
                                            ₦{Number(b.totalAmount || 0).toLocaleString()}
                                        </strong>
                                        <span className="text-[10px] text-slate-400">
                                            {(b.items || []).length} item(s)
                                        </span>
                                    </div>
                                </div>

                                {(b.items || []).length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {b.items.slice(0, 4).map((it: any, idx: number) => (
                                            <span
                                                key={it.id || idx}
                                                className="px-2 py-0.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[10px] font-semibold"
                                            >
                                                {it.name}: ₦{Number(it.amount || 0).toLocaleString()}
                                            </span>
                                        ))}
                                        {b.items.length > 4 && (
                                            <span className="text-[10px] text-slate-400 self-center">
                                                +{b.items.length - 4} more
                                            </span>
                                        )}
                                    </div>
                                )}

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <div className="flex gap-1.5 flex-wrap">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setEditBillModal({
                                                    id: b.id,
                                                    title: b.title || "",
                                                    description: b.description || "",
                                                    status: b.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
                                                    className: b.class?.name || "",
                                                    termName: b.term?.name || "",
                                                    items: (b.items || []).map((it: any) => ({
                                                        name: it.name || "",
                                                        amount: String(it.amount ?? 0),
                                                    })),
                                                })
                                            }
                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-50"
                                        >
                                            <Pencil className="w-3 h-3" /> Edit Items
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const nextStatus =
                                                    b.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
                                                const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
                                                await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                                                    prev
                                                        ? {
                                                              ...prev,
                                                              bills: (prev.bills || []).map((bill: any) =>
                                                                  bill.id === b.id
                                                                      ? { ...bill, status: nextStatus }
                                                                      : bill
                                                              ),
                                                          }
                                                        : prev
                                                );
                                                const res = await uniportSyncEngine.enqueueAndMaybeSync({
                                                    userId: session.user.id,
                                                    role: session.user.role,
                                                    campusId: campusId || null,
                                                    action: "BILL_UPSERT",
                                                    label: "Toggle bill status",
                                                    payload: {
                                                        billId: b.id,
                                                        title: b.title,
                                                        status: nextStatus,
                                                    },
                                                    token: session.token,
                                                    snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                                                });
                                                onToast(
                                                    res.syncedImmediately
                                                        ? nextStatus === "PUBLISHED"
                                                            ? "Bill published to parents."
                                                            : "Bill unpublished to draft."
                                                        : "Bill status updated offline & queued for sync."
                                                );
                                                if (res.syncedImmediately) onReloadBootstrap();
                                            }}
                                            className="px-2.5 py-1.5 rounded-lg bg-primary text-white font-bold"
                                        >
                                            {b.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDupBill(b);
                                                setDupTargets([]);
                                            }}
                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                        >
                                            <Copy className="w-3 h-3" /> Duplicate
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                armNextPreviewAutoSave();
                                                onOpenDocument(
                                                    {
                                                        title: b.title,
                                                        filename: `${b.title.replace(/\s+/g, "_")}.pdf`,
                                                        mimeType: "application/pdf",
                                                    },
                                                    () =>
                                                        portalFetchBlob(PORTAL_ENDPOINTS.EXPORT_BILL_PDF(), {
                                                            method: "POST",
                                                            token: session.token,
                                                            body: JSON.stringify({ billId: b.id }),
                                                        })
                                                );
                                            }}
                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                        >
                                            <FileText className="w-3 h-3" /> PDF
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDeleteBillTarget(b)}
                                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                                        title="Delete Bill"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Create Bill Modal */}
                {createBillOpen && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                        <form
                            onSubmit={(e) => void handleCreateBills(e)}
                            className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl"
                        >
                            <div className="flex items-center justify-between">
                                <h4 className="text-base font-black">Create Class School Bill</h4>
                                <button type="button" onClick={() => setCreateBillOpen(false)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="grid sm:grid-cols-2 gap-3">
                                <input
                                    required
                                    placeholder="Bill Title (e.g. First Term School Fees)"
                                    value={billTitle}
                                    onChange={(e) => setBillTitle(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                />
                                <select
                                    value={billStatus}
                                    onChange={(e) => setBillStatus(e.target.value as any)}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                >
                                    <option value="DRAFT">Save as DRAFT</option>
                                    <option value="PUBLISHED">Publish Immediately to Parents</option>
                                </select>
                            </div>

                            <input
                                placeholder="Optional note or payment bank instructions..."
                                value={billDesc}
                                onChange={(e) => setBillDesc(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />

                            <div className="space-y-1.5">
                                <span className="text-[10px] font-bold uppercase text-slate-400">
                                    Target Classes
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {classes.map((c) => {
                                        const chk = billClassIds.includes(c.id);
                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() =>
                                                    setBillClassIds((p) =>
                                                        chk ? p.filter((x) => x !== c.id) : [...p, c.id]
                                                    )
                                                }
                                                className={`px-3 py-1 rounded-lg border font-bold ${chk
                                                        ? "bg-primary text-white border-primary"
                                                        : "border-slate-200 dark:border-slate-700"
                                                    }`}
                                            >
                                                {c.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex flex-wrap gap-1.5">
                                    {previousItemSuggestions.map((s) => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() =>
                                                setBillItems((p) => [...p, { name: s, amount: "" }])
                                            }
                                            className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:text-primary font-semibold text-[10px]"
                                        >
                                            + {s}
                                        </button>
                                    ))}
                                </div>
                                {billItems.map((it, idx) => (
                                    <div key={idx} className="flex gap-2">
                                        <input
                                            placeholder="Fee line item"
                                            value={it.name}
                                            onChange={(e) =>
                                                setBillItems((p) =>
                                                    p.map((r, j) =>
                                                        j === idx ? { ...r, name: e.target.value } : r
                                                    )
                                                )
                                            }
                                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        />
                                        <input
                                            type="number"
                                            placeholder="Amount ₦"
                                            value={it.amount}
                                            onChange={(e) =>
                                                setBillItems((p) =>
                                                    p.map((r, j) =>
                                                        j === idx ? { ...r, amount: e.target.value } : r
                                                    )
                                                )
                                            }
                                            className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                        />
                                        {billItems.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setBillItems((p) => p.filter((_, j) => j !== idx))
                                                }
                                                className="p-1.5 text-rose-600"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setBillItems((p) => [...p, { name: "", amount: "" }])
                                    }
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Add Line Item
                                </button>
                                <button
                                    type="submit"
                                    disabled={creatingBill}
                                    className="px-5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                                >
                                    {creatingBill && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                    Create Bill(s)
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Edit Bill Line Items Modal */}
                {editBillModal && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl">
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                                <div>
                                    <h4 className="text-base font-black">
                                        Edit Fee Schedule — {editBillModal.className}
                                    </h4>
                                    <p className="text-slate-500">
                                        {editBillModal.termName} · Live Total: ₦
                                        {editBillModal.items
                                            .reduce((s, it) => s + Number(it.amount || 0), 0)
                                            .toLocaleString()}
                                    </p>
                                </div>
                                <button type="button" onClick={() => setEditBillModal(null)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="space-y-3">
                                <input
                                    value={editBillModal.title}
                                    onChange={(e) =>
                                        setEditBillModal((p) => (p ? { ...p, title: e.target.value } : p))
                                    }
                                    placeholder="Schedule Title"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                />
                                <input
                                    value={editBillModal.description}
                                    onChange={(e) =>
                                        setEditBillModal((p) =>
                                            p ? { ...p, description: e.target.value } : p
                                        )
                                    }
                                    placeholder="Payment note or instructions..."
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                                <div className="flex flex-wrap gap-1.5">
                                    {previousItemSuggestions.map((s) => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() =>
                                                setEditBillModal((p) =>
                                                    p
                                                        ? {
                                                            ...p,
                                                            items: [...p.items, { name: s, amount: "0" }],
                                                        }
                                                        : p
                                                )
                                            }
                                            className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:text-primary font-semibold text-[10px]"
                                        >
                                            + {s}
                                        </button>
                                    ))}
                                </div>
                                <div className="space-y-2">
                                    {editBillModal.items.map((it, idx) => (
                                        <div key={idx} className="flex gap-2">
                                            <input
                                                value={it.name}
                                                onChange={(e) =>
                                                    setEditBillModal((p) =>
                                                        p
                                                            ? {
                                                                ...p,
                                                                items: p.items.map((r, j) =>
                                                                    j === idx
                                                                        ? { ...r, name: e.target.value }
                                                                        : r
                                                                ),
                                                            }
                                                            : p
                                                    )
                                                }
                                                placeholder="Item name"
                                                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                            />
                                            <input
                                                type="number"
                                                min={0}
                                                value={it.amount}
                                                onChange={(e) =>
                                                    setEditBillModal((p) =>
                                                        p
                                                            ? {
                                                                ...p,
                                                                items: p.items.map((r, j) =>
                                                                    j === idx
                                                                        ? { ...r, amount: e.target.value }
                                                                        : r
                                                                ),
                                                            }
                                                            : p
                                                    )
                                                }
                                                className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEditBillModal((p) =>
                                                        p
                                                            ? {
                                                                ...p,
                                                                items: p.items.filter((_, j) => j !== idx),
                                                            }
                                                            : p
                                                    )
                                                }
                                                className="p-1.5 text-rose-600"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setEditBillModal((p) =>
                                            p ? { ...p, items: [...p.items, { name: "", amount: "" }] } : p
                                        )
                                    }
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Add Item
                                </button>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        disabled={savingBillEdit}
                                        onClick={() => void handleSaveBillEdit("DRAFT")}
                                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                                    >
                                        Save as Draft
                                    </button>
                                    <button
                                        type="button"
                                        disabled={savingBillEdit}
                                        onClick={() => void handleSaveBillEdit("PUBLISHED")}
                                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5"
                                    >
                                        {savingBillEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                        Save &amp; Publish
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Duplicate Bill Modal */}
                {dupBill && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs">
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">
                                    Duplicate &ldquo;{dupBill.title}&rdquo; to Classes
                                </h4>
                                <button type="button" onClick={() => setDupBill(null)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {classes.map((c) => {
                                    const chk = dupTargets.includes(c.id);
                                    return (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() =>
                                                setDupTargets((p) =>
                                                    chk ? p.filter((x) => x !== c.id) : [...p, c.id]
                                                )
                                            }
                                            className={`px-3 py-1 rounded-lg border font-bold ${chk
                                                    ? "bg-primary text-white border-primary"
                                                    : "border-slate-200 dark:border-slate-700"
                                                }`}
                                        >
                                            {c.name}
                                        </button>
                                    );
                                })}
                            </div>
                            <button
                                type="button"
                                disabled={dupTargets.length === 0 || duplicating}
                                onClick={async () => {
                                    setDuplicating(true);
                                    try {
                                        const r = await postAdmin({
                                            action: "DUPLICATE_BILL",
                                            billId: dupBill.id,
                                            targetClassIds: dupTargets,
                                            targetClassArmIds: [],
                                        });
                                        setDupBill(null);
                                        onToast(`Duplicated bill across ${r?.countDuplicated || 0} class(es).`);
                                        onReloadBootstrap();
                                    } finally {
                                        setDuplicating(false);
                                    }
                                }}
                                className="w-full py-2.5 rounded-xl bg-primary text-white font-bold disabled:opacity-50"
                            >
                                Confirm Duplication
                            </button>
                        </div>
                    </div>
                )}

                <AdminConfirmRemoveModal
                    open={Boolean(deleteBillTarget)}
                    title="Delete School Bill"
                    description={`Delete "${deleteBillTarget?.title || ""}" (${deleteBillTarget?.class?.name || ""})?`}
                    confirmLabel="Delete Bill"
                    loading={deletingBill}
                    onCancel={() => setDeleteBillTarget(null)}
                    onConfirm={async () => {
                        if (!deleteBillTarget) return;
                        setDeletingBill(true);
                        try {
                            await postAdmin({ action: "DELETE_BILL", billId: deleteBillTarget.id });
                            setDeleteBillTarget(null);
                            onToast("Bill deleted.");
                            onReloadBootstrap();
                        } finally {
                            setDeletingBill(false);
                        }
                    }}
                />
            </div>
        );
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 2. ANNOUNCEMENTS
    // ═══════════════════════════════════════════════════════════════════════════
    if (section === "announcements") {
        const filteredNotices = allAnnouncements.filter((a) => {
            if (
                noticeTargetFilter !== "ALL" &&
                !(a.targets || []).includes(noticeTargetFilter)
            ) {
                return false;
            }
            if (noticeSearch.trim()) {
                const q = noticeSearch.trim().toLowerCase();
                if (!`${a.title} ${a.body || ""}`.toLowerCase().includes(q)) return false;
            }
            return true;
        });

        return (
            <div className="space-y-5 text-xs">
                {/* Hero + Reach Stats */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                    <div className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold uppercase">
                            <Megaphone className="w-3 h-3" /> Official Circulars &amp; Broadcasts
                        </span>
                        <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
                            School Announcements
                        </h2>
                        <p className="text-slate-500">
                            Publish official memos and attached PDFs/spreadsheets instantaneously to selected portal audiences.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-center">
                        {[
                            { lbl: "Students", val: data?.stats?.activeStudentsCount ?? 0 },
                            { lbl: "Parents", val: data?.stats?.parentsCount ?? 0 },
                            { lbl: "Teachers", val: data?.stats?.teachersCount ?? 0 },
                            { lbl: "Circulars", val: allAnnouncements.length },
                        ].map((s) => (
                            <div
                                key={s.lbl}
                                className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                            >
                                <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                    {s.lbl}
                                </span>
                                <strong className="text-sm font-black">{s.val}</strong>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Broadcast Composer */}
                <form
                    onSubmit={async (e) => {
                        e.preventDefault();
                        if (!noticeTitle.trim() || noticeTargets.length === 0) {
                            onToast("Enter a headline and select at least one recipient group.");
                            return;
                        }
                        setSendingNotice(true);
                        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
                        try {
                            let attachmentMeta: any = null;
                            let stagedBlobIds: string[] | undefined;
                            let extraPayload: Record<string, any> = {};
                            if (noticeFile) {
                                if (offlineNow) {
                                    const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
                                    const staged = await stageFileInOfflineBlobs({
                                        scope: adminScope,
                                        file: noticeFile,
                                        kind: "OUTBOX_UPLOAD",
                                    });
                                    stagedBlobIds = [staged.blobId];
                                    extraPayload = { stagedBlobId: staged.blobId };
                                } else {
                                    const pres = await portalFetch<any>(PORTAL_ENDPOINTS.ANNOUNCEMENT_PRESIGNED(), {
                                        method: "POST",
                                        token: session.token,
                                        campusId,
                                        body: JSON.stringify({
                                            campusId,
                                            fileName: noticeFile.name,
                                            fileSize: noticeFile.size,
                                            supportsBlobFailover: true,
                                        }),
                                    });
                                    const finalPath = await uploadFileWithPresignedSlot({
                                        provider: pres.provider,
                                        slot: pres,
                                        file: noticeFile,
                                        token: session.token,
                                        campusId,
                                        context: "announcement",
                                        route: "/api/announcements/presigned",
                                    });
                                    attachmentMeta = {
                                        storagePath: finalPath,
                                        fileName: noticeFile.name,
                                        fileSize: noticeFile.size,
                                        mimeType: noticeFile.type || "application/octet-stream",
                                    };
                                }
                            }

                            const res = await postAdmin(
                                {
                                    action: "CREATE_ANNOUNCEMENT",
                                    title: noticeTitle.trim(),
                                    content: noticeBody.trim(),
                                    targets: noticeTargets,
                                    attachment: attachmentMeta,
                                    ...extraPayload,
                                },
                                stagedBlobIds
                            );
                            setNoticeTitle("");
                            setNoticeBody("");
                            setNoticeFile(null);
                            onToast(
                                res?.queuedOffline
                                    ? "Announcement saved offline & queued to publish automatically."
                                    : "Announcement published."
                            );
                            if (!res?.queuedOffline) onReloadBootstrap();
                        } catch (err: any) {
                            onToast(
                                sanitizeClientUploadError({
                                    error: err,
                                    fileSizeBytes: noticeFile?.size ?? null,
                                    context: "announcement",
                                })
                            );
                        } finally {
                            setSendingNotice(false);
                        }
                    }}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-black flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-primary" /> Compose Announcement
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                            {QUICK_CIRCULAR_TEMPLATES.map((tpl) => (
                                <button
                                    key={tpl.label}
                                    type="button"
                                    onClick={() => {
                                        setNoticeTitle(tpl.title);
                                        setNoticeBody(tpl.body);
                                        setNoticeTargets([...tpl.targets]);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:text-primary font-bold text-[10px]"
                                >
                                    {tpl.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <input
                        required
                        placeholder="Announcement Headline"
                        value={noticeTitle}
                        onChange={(e) => setNoticeTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    />
                    <textarea
                        rows={4}
                        placeholder="Write announcement body..."
                        value={noticeBody}
                        onChange={(e) => setNoticeBody(e.target.value)}
                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />

                    <div className="flex flex-wrap gap-2">
                        {(
                            [
                                ["PARENTS", "Parents"],
                                ["STUDENTS", "Students"],
                                ["TEACHERS", "Subject Teachers"],
                                ["CLASS_TEACHERS", "Class Teachers"],
                            ] as const
                        ).map(([id, lbl]) => {
                            const active = noticeTargets.includes(id);
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() =>
                                        setNoticeTargets((p) =>
                                            active ? p.filter((x) => x !== id) : [...p, id]
                                        )
                                    }
                                    className={`px-3 py-1 rounded-lg border font-bold ${active
                                            ? "bg-primary text-white border-primary"
                                            : "border-slate-200 dark:border-slate-700"
                                        }`}
                                >
                                    {lbl}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                        <label className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            {noticeFile
                                ? `${noticeFile.name} (${formatFileBytes(noticeFile.size)})`
                                : "Attach Document (Optional, up to 20MB)"}
                            <input
                                type="file"
                                className="hidden"
                                onChange={(e) => setNoticeFile(e.target.files?.[0] || null)}
                            />
                        </label>
                        <button
                            type="submit"
                            disabled={sendingNotice}
                            className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                        >
                            {sendingNotice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            Publish Announcement
                        </button>
                    </div>
                </form>

                {/* Filter + Sent Archive */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[200px] max-w-xs">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                            value={noticeSearch}
                            onChange={(e) => setNoticeSearch(e.target.value)}
                            placeholder="Search circulars..."
                            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                        />
                    </div>
                    <select
                        value={noticeTargetFilter}
                        onChange={(e) => setNoticeTargetFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="ALL">All Audiences</option>
                        <option value="PARENTS">Parents</option>
                        <option value="STUDENTS">Students</option>
                        <option value="TEACHERS">Subject Teachers</option>
                        <option value="CLASS_TEACHERS">Class Teachers</option>
                    </select>
                </div>

                <div className="space-y-3">
                    {filteredNotices.map((a) => (
                        <div
                            key={a.id}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2"
                        >
                            <div className="flex justify-between items-start gap-2">
                                <div>
                                    <h4 className="text-sm font-black">{a.title}</h4>
                                    <p className="text-[11px] text-slate-400">
                                        {new Date(a.createdAt).toLocaleString()} ·{" "}
                                        {(a.targets || []).join(", ")}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDeleteNoticeTarget(a)}
                                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                            {a.body && (
                                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                                    {a.body}
                                </p>
                            )}
                            {a.attachment && (
                                <div className="flex items-center gap-2 pt-1 flex-wrap">
                                    <span className="font-semibold text-primary">
                                        {a.attachment.fileName}{" "}
                                        {a.attachment.fileSize
                                            ? `(${formatFileBytes(a.attachment.fileSize)})`
                                            : ""}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onOpenDocument(
                                                {
                                                    title: a.title,
                                                    filename: a.attachment.fileName,
                                                    mimeType: a.attachment.mimeType,
                                                },
                                                () =>
                                                    portalFetchBlob(
                                                        PORTAL_ENDPOINTS.ANNOUNCEMENT_DOWNLOAD(a.id, true),
                                                        { token: session.token }
                                                    )
                                            )
                                        }
                                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-bold"
                                    >
                                        <Eye className="w-3 h-3 inline mr-1" /> Preview
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            armNextPreviewAutoSave();
                                            onOpenDocument(
                                                {
                                                    title: a.title,
                                                    filename: a.attachment.fileName,
                                                    mimeType: a.attachment.mimeType,
                                                },
                                                () =>
                                                    portalFetchBlob(
                                                        PORTAL_ENDPOINTS.ANNOUNCEMENT_DOWNLOAD(a.id, false),
                                                        { token: session.token }
                                                    )
                                            );
                                        }}
                                        className="px-2.5 py-1 rounded bg-primary text-white font-bold"
                                    >
                                        <Download className="w-3 h-3 inline mr-1" /> Save
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <AdminConfirmRemoveModal
                    open={Boolean(deleteNoticeTarget)}
                    title="Delete Announcement"
                    description={`Remove "${deleteNoticeTarget?.title || ""}" from the portal noticeboard?`}
                    confirmLabel="Delete Circular"
                    loading={deletingNotice}
                    onCancel={() => setDeleteNoticeTarget(null)}
                    onConfirm={async () => {
                        if (!deleteNoticeTarget) return;
                        setDeletingNotice(true);
                        try {
                            await postAdmin({
                                action: "DELETE_ANNOUNCEMENT",
                                messageId: deleteNoticeTarget.id,
                            });
                            setDeleteNoticeTarget(null);
                            onToast("Announcement deleted.");
                            onReloadBootstrap();
                        } finally {
                            setDeletingNotice(false);
                        }
                    }}
                />
            </div>
        );
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 3. PORTAL SETTINGS & SCHOOL BRANDING
    // ═══════════════════════════════════════════════════════════════════════════
    const isLockedMultiCampusAdmin =
        Boolean(data?.school?.groupId) && session.user.role === "ADMIN";
    const currentLogo = resolvePortalAssetUrl(data?.school?.logoUrl);

    return (
        <div className="max-w-3xl space-y-5 text-xs">
            {isLockedMultiCampusAdmin && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-amber-900 dark:text-amber-200">
                    <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                        <p className="font-black">Multi-Campus Brand Governance Active</p>
                        <p className="mt-0.5">
                            Institutional name, colors, and emblem are managed centrally by your School Director.
                        </p>
                    </div>
                </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl border border-slate-200 bg-white p-1.5 flex items-center justify-center overflow-hidden shrink-0">
                            {currentLogo ? (
                                <img src={currentLogo} alt="Logo" className="w-full h-full object-contain" />
                            ) : (
                                <span
                                    className="w-full h-full rounded-xl text-white font-black flex items-center justify-center"
                                    style={{ backgroundColor: themePrimaryDraft }}
                                >
                                    {getInitials(schoolNameDraft || "SCH")}
                                </span>
                            )}
                        </div>
                        <div>
                            <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                {schoolNameDraft || data?.school?.name}
                            </h4>
                            <p className="text-slate-500">Subdomain: {data?.school?.subdomain}</p>
                        </div>
                    </div>
                    <div
                        className="px-4 py-2 rounded-xl text-white font-bold shadow-xs"
                        style={{
                            background: `linear-gradient(135deg, ${themePrimaryDraft}, ${themeSecondaryDraft})`,
                        }}
                    >
                        Theme Preview
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                        <span className="font-bold">School Name</span>
                        <input
                            disabled={isLockedMultiCampusAdmin}
                            value={schoolNameDraft}
                            onChange={(e) => setSchoolNameDraft(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold disabled:opacity-60"
                        />
                    </label>
                    <label className="space-y-1 block">
                        <span className="font-bold">Campus Name</span>
                        <input
                            disabled={isLockedMultiCampusAdmin}
                            value={campusNameDraft}
                            onChange={(e) => setCampusNameDraft(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold disabled:opacity-60"
                        />
                    </label>
                </div>

                {/* 20 Primary Color Swatches + Custom */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="font-bold">Primary Institutional Color</span>
                        <input
                            disabled={isLockedMultiCampusAdmin}
                            type="color"
                            value={themePrimaryDraft}
                            onChange={(e) => setThemePrimaryDraft(e.target.value)}
                            className="w-10 h-7 rounded cursor-pointer border border-slate-200 disabled:opacity-50"
                        />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {PRIMARY_COLOR_SWATCHES.map((sw) => (
                            <button
                                key={sw.value}
                                type="button"
                                disabled={isLockedMultiCampusAdmin}
                                title={sw.name}
                                onClick={() => setThemePrimaryDraft(sw.value)}
                                className={`w-7 h-7 rounded-lg border-2 transition disabled:opacity-50 ${themePrimaryDraft.toLowerCase() === sw.value.toLowerCase()
                                        ? "border-slate-900 dark:border-white scale-110 shadow"
                                        : "border-transparent"
                                    }`}
                                style={{ backgroundColor: sw.value }}
                            />
                        ))}
                    </div>
                </div>

                {/* 20 Secondary Color Swatches + Custom */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="font-bold">Secondary Accent Color</span>
                        <input
                            disabled={isLockedMultiCampusAdmin}
                            type="color"
                            value={themeSecondaryDraft}
                            onChange={(e) => setThemeSecondaryDraft(e.target.value)}
                            className="w-10 h-7 rounded cursor-pointer border border-slate-200 disabled:opacity-50"
                        />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {SECONDARY_COLOR_SWATCHES.map((sw) => (
                            <button
                                key={sw.value}
                                type="button"
                                disabled={isLockedMultiCampusAdmin}
                                title={sw.name}
                                onClick={() => setThemeSecondaryDraft(sw.value)}
                                className={`w-7 h-7 rounded-lg border-2 transition disabled:opacity-50 ${themeSecondaryDraft.toLowerCase() === sw.value.toLowerCase()
                                        ? "border-slate-900 dark:border-white scale-110 shadow"
                                        : "border-transparent"
                                    }`}
                                style={{ backgroundColor: sw.value }}
                            />
                        ))}
                    </div>
                </div>

                {!isLockedMultiCampusAdmin && (
                    <>
                        <label className="block space-y-1">
                            <span className="font-bold">Upload New School Logo (PNG/JPG/WebP, max 2MB)</span>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                        <button
                            type="button"
                            disabled={savingBrand}
                            onClick={async () => {
                                setSavingBrand(true);
                                try {
                                    const payload: any = {
                                        campusId,
                                        name: schoolNameDraft,
                                        campusName: campusNameDraft,
                                        themePrimary: themePrimaryDraft,
                                        themeSecondary: themeSecondaryDraft,
                                    };
                                    if (logoFile) {
                                        const opt = await optimizeUniPortImageFile(logoFile, "logo");
                                        payload.logoBase64 = opt.dataUrl;
                                        payload.logoMimeType = opt.mimeType;
                                        payload.logoFileName = opt.fileName;
                                    }
                                    if (typeof navigator !== "undefined" && navigator.onLine === false) {
                                        const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
                                        const optimisticSchool = {
                                            ...(data?.school || {}),
                                            name: schoolNameDraft,
                                            campusName: campusNameDraft,
                                            themePrimary: themePrimaryDraft,
                                            themeSecondary: themeSecondaryDraft,
                                            ...(payload.logoBase64 ? { logoUrl: payload.logoBase64 } : {}),
                                        };
                                        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                                            prev ? { ...prev, school: optimisticSchool } : prev
                                        );
                                        await uniportSyncEngine.enqueueAndMaybeSync({
                                            userId: session.user.id,
                                            role: session.user.role,
                                            campusId: campusId || null,
                                            action: "SCHOOL_SETTINGS_UPDATE",
                                            label: "Update school branding & identity",
                                            payload,
                                            token: session.token,
                                            snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                                        });
                                        onSchoolBrandingUpdated?.(optimisticSchool);
                                        setLogoFile(null);
                                        onToast("School branding saved offline & queued for sync.");
                                        return;
                                    }
                                    const res = await portalFetch<any>(ENDPOINTS.ADMIN_SCHOOL(), {
                                        method: "PATCH",
                                        token: session.token,
                                        campusId,
                                        body: JSON.stringify(payload),
                                    });
                                    if (res?.school) {
                                        onSchoolBrandingUpdated?.(res.school);
                                        setLogoFile(null);
                                        onToast("School branding updated.");
                                        onReloadBootstrap();
                                    }
                                } catch (err: any) {
                                    onToast(err?.message || "Branding update failed.");
                                } finally {
                                    setSavingBrand(false);
                                }
                            }}
                            className="px-5 py-2.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-2"
                        >
                            {savingBrand ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Save className="w-3.5 h-3.5" />
                            )}
                            Save Branding &amp; Identity
                        </button>
                    </>
                )}
            </div>

            {/* UniPort Offline Verification & Heartbeat Policy */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4 shadow-sm">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-start gap-2.5">
                        <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <div>
                            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                UniPort Offline Verification &amp; Heartbeat Policy
                            </h4>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {isLockedMultiCampusAdmin
                                    ? "Configured centrally by your School Director. Defines how long UniPort devices stay signed in without internet check-in."
                                    : "Terminated staff wipe instantly on their next online packet. Set how long offline devices can operate before requiring an online session check-in."}
                            </p>
                        </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-[10px] font-black whitespace-nowrap">
                        {offlineAuthDays === 0 ? "Unlimited (Default)" : `${offlineAuthDays} Days`}
                    </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                        { days: 0, title: "Unlimited", sub: "Instant online wipe only" },
                        { days: 7, title: "7 Days", sub: "Weekly check-in" },
                        { days: 14, title: "14 Days", sub: "Bi-weekly check-in" },
                        { days: 30, title: "30 Days", sub: "Monthly check-in" },
                    ].map((opt) => (
                        <button
                            key={opt.days}
                            type="button"
                            disabled={isLockedMultiCampusAdmin || savingOfflinePolicy}
                            onClick={async () => {
                                if (typeof navigator !== "undefined" && navigator.onLine === false) {
                                    onToast("Updating offline verification policy requires an internet connection.");
                                    return;
                                }
                                setSavingOfflinePolicy(true);
                                try {
                                    await postAdmin({
                                        action: "UPDATE_OFFLINE_POLICY",
                                        offlineAuthMaxDays: opt.days,
                                    });
                                    setOfflineAuthDays(opt.days);
                                    onSchoolBrandingUpdated?.({
                                        ...(data?.school || {}),
                                        offlineAuthMaxDays: opt.days,
                                    });
                                    onToast(
                                        opt.days === 0
                                            ? "UniPort offline verification set to Unlimited."
                                            : `UniPort offline limit updated to ${opt.days} day(s).`
                                    );
                                    onReloadBootstrap();
                                } catch (err: any) {
                                    onToast(err?.message || "Failed to update offline policy.");
                                } finally {
                                    setSavingOfflinePolicy(false);
                                }
                            }}
                            className={`p-3 rounded-xl border text-left transition disabled:opacity-60 ${
                                offlineAuthDays === opt.days
                                    ? "border-primary bg-primary/10 text-primary dark:text-sky-300 ring-1 ring-primary"
                                    : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-primary/40"
                            }`}
                        >
                            <p className="font-black text-xs">{opt.title}</p>
                            <p className="text-[10px] opacity-80 mt-0.5">{opt.sub}</p>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
