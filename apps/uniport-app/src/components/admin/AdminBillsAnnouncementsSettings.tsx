import { useState } from "react";
import {
    CheckCircle2,
    Copy,
    Download,
    Eye,
    FileText,
    Loader2,
    Lock,
    Megaphone,
    Plus,
    Save,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch, portalFetchBlob, runtimeFetch } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS, resolveAbsolutePortalUrl } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";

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
    // Bills state
    const [billFilter, setBillFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");
    const [billTitle, setBillTitle] = useState("");
    const [billClassIds, setBillClassIds] = useState<string[]>(data?.classes?.[0]?.id ? [data.classes[0].id] : []);
    const [billStatus, setBillStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
    const [billItems, setBillItems] = useState<Array<{ name: string; amount: string }>>([
        { name: "Tuition Fee", amount: "" },
    ]);
    const [dupBill, setDupBill] = useState<any | null>(null);
    const [dupTargets, setDupTargets] = useState<string[]>([]);

    // Announcements state
    const [noticeTitle, setNoticeTitle] = useState("");
    const [noticeBody, setNoticeBody] = useState("");
    const [noticeTargets, setNoticeTargets] = useState<string[]>(["PARENTS", "STUDENTS", "TEACHERS"]);
    const [noticeFile, setNoticeFile] = useState<File | null>(null);
    const [sendingNotice, setSendingNotice] = useState(false);

    // Settings state
    const [schoolNameDraft, setSchoolNameDraft] = useState(data?.school?.name || "");
    const [campusNameDraft, setCampusNameDraft] = useState(data?.school?.campusName || "");
    const [themePrimaryDraft, setThemePrimaryDraft] = useState(data?.school?.themePrimary || "#141f52");
    const [themeSecondaryDraft, setThemeSecondaryDraft] = useState(data?.school?.themeSecondary || "#c8a84b");
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [savingBrand, setSavingBrand] = useState(false);

    const postAdmin = async (payload: Record<string, any>) => {
        return portalFetch<any>(PORTAL_ENDPOINTS.ADMIN_ACTIONS({ campusId }), {
            method: "POST",
            token: session.token,
            campusId,
            body: JSON.stringify({ campusId, ...payload }),
        });
    };

    const classes: any[] = data?.classes || [];

    if (section === "bills") {
        const bills: any[] = (data?.bills || []).filter(
            (b: any) => billFilter === "ALL" || b.status === billFilter
        );
        return (
            <div className="space-y-5 text-xs">
                <form
                    onSubmit={async (e) => {
                        e.preventDefault();
                        const cleanItems = billItems
                            .filter((i) => i.name.trim() && Number(i.amount) > 0)
                            .map((i) => ({ name: i.name.trim(), amount: Number(i.amount) }));
                        if (!billTitle.trim() || billClassIds.length === 0 || cleanItems.length === 0) {
                            onToast("Enter bill title, select classes, and add at least one line item.");
                            return;
                        }
                        try {
                            const r = await postAdmin({
                                action: "CREATE_BILLS_BATCH",
                                title: billTitle.trim(),
                                classIds: billClassIds,
                                classArmIds: [],
                                termId: data?.selectedTermId,
                                sessionId: data?.selectedSessionId,
                                status: billStatus,
                                items: cleanItems,
                            });
                            setBillTitle("");
                            setBillItems([{ name: "Tuition Fee", amount: "" }]);
                            onToast(`Created ${r?.countCreated || 0} class bill(s).`);
                            onReloadBootstrap();
                        } catch (err: any) {
                            onToast(err?.message || "Failed to create school bill.");
                        }
                    }}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4"
                >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                        <h4 className="text-sm font-black">Create School Bills</h4>
                        <button
                            type="button"
                            onClick={async () => {
                                try {
                                    const r = await postAdmin({ action: "PUBLISH_ALL_BILLS" });
                                    onToast(`Published ${r?.publishedCount || 0} draft bill(s).`);
                                    onReloadBootstrap();
                                } catch (e: any) {
                                    onToast(e?.message || "No draft bills with items to publish.");
                                }
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                        >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Publish All Drafts
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                            required
                            placeholder="Bill Title (e.g. First Term School Fees)"
                            value={billTitle}
                            onChange={(e) => setBillTitle(e.target.value)}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        <select
                            value={billStatus}
                            onChange={(e) => setBillStatus(e.target.value as any)}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                            <option value="DRAFT">Save as DRAFT</option>
                            <option value="PUBLISHED">Publish Immediately to Parents</option>
                        </select>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        {classes.map((c) => {
                            const checked = billClassIds.includes(c.id);
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() =>
                                        setBillClassIds((prev) =>
                                            checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                                        )
                                    }
                                    className={`px-3 py-1 rounded-lg border font-bold ${
                                        checked ? "bg-primary text-white border-primary" : "border-slate-200 dark:border-slate-700"
                                    }`}
                                >
                                    {c.name}
                                </button>
                            );
                        })}
                    </div>

                    <div className="space-y-2">
                        {billItems.map((it, idx) => (
                            <div key={idx} className="flex gap-2">
                                <input
                                    placeholder="Fee item name"
                                    value={it.name}
                                    onChange={(e) =>
                                        setBillItems((prev) =>
                                            prev.map((row, j) => (j === idx ? { ...row, name: e.target.value } : row))
                                        )
                                    }
                                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                                <input
                                    type="number"
                                    placeholder="Amount NGN"
                                    value={it.amount}
                                    onChange={(e) =>
                                        setBillItems((prev) =>
                                            prev.map((row, j) => (j === idx ? { ...row, amount: e.target.value } : row))
                                        )
                                    }
                                    className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                                {billItems.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => setBillItems((prev) => prev.filter((_, j) => j !== idx))}
                                        className="p-1.5 text-rose-600"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        ))}
                        <div className="flex justify-between">
                            <button
                                type="button"
                                onClick={() => setBillItems((prev) => [...prev, { name: "", amount: "" }])}
                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                            >
                                <Plus className="w-3.5 h-3.5" /> Add Line Item
                            </button>
                            <button type="submit" className="px-4 py-2 rounded-xl bg-primary text-white font-bold">
                                Create Bill(s)
                            </button>
                        </div>
                    </div>
                </form>

                <div className="flex gap-2">
                    {(["ALL", "PUBLISHED", "DRAFT"] as const).map((f) => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => setBillFilter(f)}
                            className={`px-3 py-1.5 rounded-xl font-bold border ${
                                billFilter === f ? "bg-primary text-white border-primary" : "border-slate-200 dark:border-slate-700"
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {bills.map((b) => (
                        <div key={b.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${b.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                                        {b.status}
                                    </span>
                                    <h4 className="text-sm font-black mt-1">{b.title}</h4>
                                    <p className="text-slate-500">
                                        {b.class?.name} {b.classArm?.name || ""} • {b.term?.name}
                                    </p>
                                </div>
                                <strong className="text-base text-emerald-600">
                                    ₦{Number(b.totalAmount || 0).toLocaleString()}
                                </strong>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <div className="flex gap-1.5 flex-wrap">
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await uniportSyncEngine.enqueueAndMaybeSync({
                                                userId: session.user.id,
                                                role: session.user.role,
                                                campusId: campusId || null,
                                                action: "BILL_UPSERT",
                                                label: "Toggle bill status",
                                                payload: {
                                                    billId: b.id,
                                                    title: b.title,
                                                    status: b.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                                                },
                                                token: session.token,
                                            });
                                            onToast("Bill status toggled.");
                                            onReloadBootstrap();
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-primary text-white font-bold"
                                    >
                                        {b.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDupBill(b);
                                            setDupTargets([]);
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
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
                                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                    >
                                        <FileText className="w-3 h-3" /> PDF
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postAdmin({ action: "DELETE_BILL", billId: b.id });
                                        onToast("Bill deleted.");
                                        onReloadBootstrap();
                                    }}
                                    className="p-1.5 text-rose-600"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                {dupBill && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs">
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">Duplicate "{dupBill.title}" to Classes</h4>
                                <button type="button" onClick={() => setDupBill(null)}><X className="w-4 h-4" /></button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {classes.map((c) => {
                                    const chk = dupTargets.includes(c.id);
                                    return (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() =>
                                                setDupTargets((p) => (chk ? p.filter((x) => x !== c.id) : [...p, c.id]))
                                            }
                                            className={`px-3 py-1 rounded-lg border font-bold ${chk ? "bg-primary text-white border-primary" : "border-slate-200 dark:border-slate-700"}`}
                                        >
                                            {c.name}
                                        </button>
                                    );
                                })}
                            </div>
                            <button
                                type="button"
                                disabled={dupTargets.length === 0}
                                onClick={async () => {
                                    const r = await postAdmin({
                                        action: "DUPLICATE_BILL",
                                        billId: dupBill.id,
                                        targetClassIds: dupTargets,
                                        targetClassArmIds: [],
                                    });
                                    setDupBill(null);
                                    onToast(`Duplicated bill across ${r?.countDuplicated || 0} class(es).`);
                                    onReloadBootstrap();
                                }}
                                className="w-full py-2.5 rounded-xl bg-primary text-white font-bold disabled:opacity-50"
                            >
                                Confirm Duplication
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (section === "announcements") {
        const announcements: any[] = data?.announcements || [];
        return (
            <div className="space-y-5 text-xs">
                <form
                    onSubmit={async (e) => {
                        e.preventDefault();
                        setSendingNotice(true);
                        try {
                            let attachmentMeta: any = null;
                            if (noticeFile) {
                                const pres = await portalFetch<any>(PORTAL_ENDPOINTS.ANNOUNCEMENT_PRESIGNED(), {
                                    method: "POST",
                                    token: session.token,
                                    campusId,
                                    body: JSON.stringify({
                                        campusId,
                                        fileName: noticeFile.name,
                                        fileSize: noticeFile.size,
                                    }),
                                });
                                const putUrl = resolveAbsolutePortalUrl(pres.signedUrl);
                                const putRes = await runtimeFetch(putUrl, {
                                    method: "PUT",
                                    headers: {
                                        "Content-Type": noticeFile.type || "application/octet-stream",
                                        ...(pres.signedUrl.startsWith("/") || putUrl.includes("/local-upload")
                                            ? { Authorization: `Bearer ${session.token}` }
                                            : {}),
                                    },
                                    body: noticeFile,
                                });
                                if (!putRes.ok) throw new Error("Failed to upload attachment");
                                let finalPath = pres.storagePath;
                                if (putRes.headers.get("content-type")?.includes("application/json")) {
                                    const j = await putRes.json().catch(() => null);
                                    if (j?.storagePath) finalPath = j.storagePath;
                                }
                                attachmentMeta = {
                                    storagePath: finalPath,
                                    fileName: noticeFile.name,
                                    fileSize: noticeFile.size,
                                    mimeType: noticeFile.type || "application/octet-stream",
                                };
                            }

                            await postAdmin({
                                action: "CREATE_ANNOUNCEMENT",
                                title: noticeTitle.trim(),
                                content: noticeBody.trim(),
                                targets: noticeTargets,
                                attachment: attachmentMeta,
                            });
                            setNoticeTitle("");
                            setNoticeBody("");
                            setNoticeFile(null);
                            onToast("Announcement published.");
                            onReloadBootstrap();
                        } catch (err: any) {
                            onToast(err?.message || "Failed to publish announcement.");
                        } finally {
                            setSendingNotice(false);
                        }
                    }}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3"
                >
                    <h4 className="text-sm font-black flex items-center gap-2">
                        <Megaphone className="w-4 h-4 text-primary" /> Broadcast Targeted Announcement
                    </h4>
                    <input required placeholder="Headline" value={noticeTitle} onChange={(e) => setNoticeTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                    <textarea rows={3} placeholder="Message body..." value={noticeBody} onChange={(e) => setNoticeBody(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />

                    <div className="flex flex-wrap gap-2">
                        {([
                            ["PARENTS", "Parents"],
                            ["STUDENTS", "Students"],
                            ["TEACHERS", "Subject Teachers"],
                            ["CLASS_TEACHERS", "Class Teachers"],
                        ] as const).map(([id, lbl]) => {
                            const active = noticeTargets.includes(id);
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() =>
                                        setNoticeTargets((p) => (active ? p.filter((x) => x !== id) : [...p, id]))
                                    }
                                    className={`px-3 py-1 rounded-lg border font-bold ${active ? "bg-primary text-white border-primary" : "border-slate-200 dark:border-slate-700"}`}
                                >
                                    {lbl}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            {noticeFile ? noticeFile.name : "Attach Document (Optional, up to 20MB)"}
                            <input type="file" className="hidden" onChange={(e) => setNoticeFile(e.target.files?.[0] || null)} />
                        </label>
                        <button type="submit" disabled={sendingNotice} className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5">
                            {sendingNotice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            Publish Announcement
                        </button>
                    </div>
                </form>

                <div className="space-y-3">
                    {announcements.map((a) => (
                        <div key={a.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2">
                            <div className="flex justify-between items-start gap-2">
                                <div>
                                    <h4 className="text-sm font-black">{a.title}</h4>
                                    <p className="text-[11px] text-slate-400">
                                        {new Date(a.createdAt).toLocaleString()} • {(a.targets || []).join(", ")}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postAdmin({ action: "DELETE_ANNOUNCEMENT", messageId: a.id });
                                        onToast("Announcement deleted.");
                                        onReloadBootstrap();
                                    }}
                                    className="p-1.5 text-rose-600"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                            {a.body && <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{a.body}</p>}
                            {a.attachment && (
                                <div className="flex items-center gap-2 pt-1">
                                    <span className="font-semibold text-primary">{a.attachment.fileName}</span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onOpenDocument(
                                                { title: a.title, filename: a.attachment.fileName, mimeType: a.attachment.mimeType },
                                                () => portalFetchBlob(PORTAL_ENDPOINTS.ANNOUNCEMENT_DOWNLOAD(a.id, true), { token: session.token })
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
                                                { title: a.title, filename: a.attachment.fileName, mimeType: a.attachment.mimeType },
                                                () => portalFetchBlob(PORTAL_ENDPOINTS.ANNOUNCEMENT_DOWNLOAD(a.id, false), { token: session.token })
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
            </div>
        );
    }

    // section === "settings"
    const isLockedMultiCampusAdmin =
        Boolean(data?.school?.groupId) && session.user.role === "ADMIN";
    const currentLogo = resolvePortalAssetUrl(data?.school?.logoUrl);

    return (
        <div className="max-w-2xl space-y-5 text-xs">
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

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4">
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl border border-slate-200 bg-white p-1.5 flex items-center justify-center overflow-hidden">
                        {currentLogo ? <img src={currentLogo} alt="Logo" className="w-full h-full object-contain" /> : <span className="font-black text-primary">LOGO</span>}
                    </div>
                    <div>
                        <h4 className="text-sm font-black">{data?.school?.name}</h4>
                        <p className="text-slate-500">Subdomain: {data?.school?.subdomain}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                        <span className="font-bold">School Name</span>
                        <input disabled={isLockedMultiCampusAdmin} value={schoolNameDraft} onChange={(e) => setSchoolNameDraft(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-60" />
                    </label>
                    <label className="space-y-1 block">
                        <span className="font-bold">Campus Name</span>
                        <input disabled={isLockedMultiCampusAdmin} value={campusNameDraft} onChange={(e) => setCampusNameDraft(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-60" />
                    </label>
                    <label className="space-y-1 block">
                        <span className="font-bold">Primary Color</span>
                        <input disabled={isLockedMultiCampusAdmin} type="color" value={themePrimaryDraft} onChange={(e) => setThemePrimaryDraft(e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer disabled:opacity-60" />
                    </label>
                    <label className="space-y-1 block">
                        <span className="font-bold">Secondary Accent Color</span>
                        <input disabled={isLockedMultiCampusAdmin} type="color" value={themeSecondaryDraft} onChange={(e) => setThemeSecondaryDraft(e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer disabled:opacity-60" />
                    </label>
                </div>

                {!isLockedMultiCampusAdmin && (
                    <>
                        <label className="block space-y-1">
                            <span className="font-bold">Upload New School Logo (PNG/JPG/WebP)</span>
                            <input type="file" accept="image/*" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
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
                                        const b64 = await new Promise<string>((resolve, reject) => {
                                            const r = new FileReader();
                                            r.onloadend = () => (typeof r.result === "string" ? resolve(r.result) : reject());
                                            r.onerror = () => reject();
                                            r.readAsDataURL(logoFile);
                                        });
                                        payload.logoBase64 = b64;
                                        payload.logoMimeType = logoFile.type || "image/png";
                                        payload.logoFileName = logoFile.name;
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
                            {savingBrand ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                            Save Branding & Identity
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

