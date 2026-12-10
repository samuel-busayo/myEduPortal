import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BarChart3,
    Building2,
    CheckCircle2,
    Copy,
    Download,
    Eye,
    EyeOff,
    KeyRound,
    Loader2,
    Palette,
    RefreshCw,
    Save,
    Search,
    ShieldCheck,
    X,
    XCircle,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { buildCsvBlob, prepareBlobDownload } from "../../lib/csvExport";
import { portalFetch, portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { InAppBroadsheetView } from "../shared/InAppBroadsheetView";
import { InAppENotesManager } from "../shared/InAppENotesManager";

export type DirectorOversightSection =
    | "admins"
    | "teachers"
    | "approvals"
    | "exams"
    | "enotes"
    | "broadsheet"
    | "report_cards"
    | "analytics"
    | "settings";

interface DirectorOversightWorkspaceProps {
    section: DirectorOversightSection;
    initialAnalyticsTab?: "students" | "academics" | "cbt" | "reports" | "staff";
    session: PortalSessionState;
    data: any;
    onReloadBootstrap: () => void;
    onSchoolBrandingUpdated?: (school: any) => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
    onInspectCampus?: (campus: { id: string; name: string }) => void;
}

export function DirectorOversightWorkspace({
    section,
    initialAnalyticsTab,
    session,
    data,
    onReloadBootstrap,
    onSchoolBrandingUpdated,
    onOpenDocument,
    onToast,
    onInspectCampus,
}: DirectorOversightWorkspaceProps) {
    const campuses: Array<{ id: string; campusName: string }> = useMemo(
        () =>
            (data?.campuses || []).map((c: any) => ({
                id: c.id,
                campusName: c.campusName || c.name || "Campus",
            })),
        [data?.campuses]
    );

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Staff vault (admins, teachers, approvals)
    const [vaultData, setVaultData] = useState<{
        campuses: any[];
        admins: any[];
        teachers: any[];
    } | null>(null);
    const [staffSearch, setStaffSearch] = useState("");
    const [campusFilter, setCampusFilter] = useState("ALL");
    const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
    const [resetTarget, setResetTarget] = useState<{ userId: string; name: string; email: string } | null>(null);
    const [resetPasswordInput, setResetPasswordInput] = useState("");
    const [resetting, setResetting] = useState(false);

    // Exams oversight (matching Web /director/exams)
    const [examsData, setExamsData] = useState<any[]>([]);
    const [examsKpis, setExamsKpis] = useState<any>(null);
    const [campusExamSummaries, setCampusExamSummaries] = useState<any[]>([]);
    const [examStatusFilter, setExamStatusFilter] = useState("ALL");
    const [examCategoryFilter, setExamCategoryFilter] = useState("ALL");
    const [examSearch, setExamSearch] = useState("");
    const [inspectExamDetail, setInspectExamDetail] = useState<any | null>(null);
    const [inspectExamTab, setInspectExamTab] = useState<"QUESTIONS" | "SUBMISSIONS">("QUESTIONS");
    const [loadingExamDetail, setLoadingExamDetail] = useState(false);

    // Report cards oversight
    const [reportCardsData, setReportCardsData] = useState<any[]>([]);

    // Analytics oversight
    const [analyticsTab, setAnalyticsTab] = useState<"students" | "academics" | "cbt" | "reports" | "staff">(
        initialAnalyticsTab || "students"
    );
    const [analyticsPayload, setAnalyticsPayload] = useState<any>(null);

    useEffect(() => {
        if (initialAnalyticsTab) {
            setAnalyticsTab(initialAnalyticsTab);
        }
    }, [initialAnalyticsTab]);

    // Group Branding Settings
    const [groupNameDraft, setGroupNameDraft] = useState(data?.group?.name || "");
    const [groupEmailDraft, setGroupEmailDraft] = useState(data?.group?.email || "");
    const [primaryDraft, setPrimaryDraft] = useState(data?.group?.themePrimary || "#141f52");
    const [secondaryDraft, setSecondaryDraft] = useState(data?.group?.themeSecondary || "#c8a84b");
    const [cascadeCampuses, setCascadeCampuses] = useState(true);
    const [logoBase64, setLogoBase64] = useState<string | null>(null);
    const [logoMeta, setLogoMeta] = useState<{ fileName: string; mimeType: string } | null>(null);
    const [savingBranding, setSavingBranding] = useState(false);

    useEffect(() => {
        if (data?.group) {
            setGroupNameDraft(data.group.name || "");
            setGroupEmailDraft(data.group.email || "");
            if (data.group.themePrimary) setPrimaryDraft(data.group.themePrimary);
            if (data.group.themeSecondary) setSecondaryDraft(data.group.themeSecondary);
        }
    }, [data?.group]);

    const loadSectionData = useCallback(async () => {
        if (section === "enotes" || section === "broadsheet" || section === "settings") {
            return;
        }
        setLoading(true);
        setError(null);
        try {
            if (section === "admins" || section === "teachers" || section === "approvals") {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "staff_vault" }),
                    { token: session.token }
                );
                setVaultData(res);
            } else if (section === "exams") {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({
                        view: "exams",
                        campusId: campusFilter === "ALL" ? undefined : campusFilter,
                        status: examStatusFilter,
                    }),
                    { token: session.token }
                );
                setExamsData(res?.exams || []);
                setExamsKpis(res?.kpis || null);
                setCampusExamSummaries(res?.campusSummaries || []);
            } else if (section === "report_cards") {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "report_cards" }),
                    { token: session.token }
                );
                setReportCardsData(res?.campuses || []);
            } else if (section === "analytics") {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "analytics", tab: analyticsTab }),
                    { token: session.token }
                );
                setAnalyticsPayload(res);
            }
        } catch (err: any) {
            setError(err?.message || "Failed to load executive oversight data.");
        } finally {
            setLoading(false);
        }
    }, [analyticsTab, campusFilter, examStatusFilter, section, session.token]);

    useEffect(() => {
        void loadSectionData();
    }, [loadSectionData]);

    const handleCopy = async (text: string, label: string) => {
        try {
            await navigator.clipboard.writeText(text);
            onToast(`${label} copied to clipboard.`);
        } catch {
            onToast(`${label}: ${text}`);
        }
    };

    const handleApproveAdmin = async (adminProfileId: string, approve: boolean) => {
        try {
            await portalFetch(ENDPOINTS.DIRECTOR_CAMPUSES(), {
                method: "PATCH",
                token: session.token,
                body: JSON.stringify({
                    action: approve ? "APPROVE_ADMIN" : "REJECT_ADMIN",
                    adminProfileId,
                }),
            });
            onToast(approve ? "Administrator approved." : "Administrator access suspended.");
            onReloadBootstrap();
            void loadSectionData();
        } catch (err: any) {
            onToast(err?.message || "Failed to update administrator approval.");
        }
    };

    const handleInspectExamReadOnly = async (examId: string) => {
        setLoadingExamDetail(true);
        try {
            const res = await portalFetch<any>(
                PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "exam_detail", examId }),
                { token: session.token }
            );
            setInspectExamDetail(res);
            setInspectExamTab("QUESTIONS");
        } catch (err: any) {
            onToast(err?.message || "Failed to load exam details.");
        } finally {
            setLoadingExamDetail(false);
        }
    };

    const handleDownloadExamPaperPdf = (ex: any) => {
        armNextPreviewAutoSave();
        onOpenDocument(
            {
                title: `${ex.title} — Paper`,
                subtitle: `${ex.campusName} • ${ex.subject?.name || ""}`,
                filename: `${(ex.title || "Exam_Paper").replace(/\s+/g, "_")}.pdf`,
                mimeType: "application/pdf",
            },
            () => portalFetchBlob(PORTAL_ENDPOINTS.CBT_PAPER(ex.id, ex.schoolId), { token: session.token })
        );
    };

    const handleExportDirectorExamsCsv = (rowsToExport: any[]) => {
        const headers = [
            "Campus",
            "Exam Title",
            "Category",
            "Status",
            "Subject",
            "Class",
            "Examiner",
            "Questions",
            "Submissions",
            "Mean %",
            "Pass Rate %",
        ];
        const rows = rowsToExport.map((ex) => [
            ex.campusName,
            ex.title,
            ex.category || "CBT",
            ex.status,
            ex.subject?.name || "",
            ex.class?.name || "",
            ex.creatorName || "",
            ex.questionCount ?? ex._count?.questions ?? 0,
            ex.submissionsCount ?? ex._count?.submissions ?? 0,
            `${ex.avgPercentage ?? 0}%`,
            `${ex.passRate ?? 0}%`,
        ]);
        const dl = prepareBlobDownload({
            blob: buildCsvBlob(headers, rows),
            title: "Cross-Campus Exams Summary",
            filename: "Director_Cross_Campus_Exams_Summary.csv",
            mimeType: "text/csv;charset=utf-8",
        });
        onOpenDocument(dl.doc, dl.fetchFn);
    };

    const handleResetPasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!resetTarget || resetPasswordInput.trim().length < 8) {
            onToast("Password must be at least 8 characters.");
            return;
        }
        setResetting(true);
        try {
            await portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    action: "RESET_STAFF_PASSWORD",
                    userId: resetTarget.userId,
                    password: resetPasswordInput.trim(),
                }),
            });
            onToast(`Password reset for ${resetTarget.name}. New password saved to vault.`);
            setResetTarget(null);
            setResetPasswordInput("");
            void loadSectionData();
        } catch (err: any) {
            onToast(err?.message || "Password reset failed.");
        } finally {
            setResetting(false);
        }
    };

    const renderPasswordVaultCell = (userId: string, name: string, email: string, password: string | null) => {
        const revealed = Boolean(revealedPasswords[userId]);
        return (
            <div className="flex flex-wrap items-center gap-1.5">
                {password ? (
                    <>
                        <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px]">
                            {revealed ? password : "••••••••"}
                        </span>
                        <button
                            type="button"
                            title={revealed ? "Hide password" : "Reveal password"}
                            onClick={() =>
                                setRevealedPasswords((prev) => ({ ...prev, [userId]: !prev[userId] }))
                            }
                            className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            {revealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                        <button
                            type="button"
                            title="Copy password"
                            onClick={() => void handleCopy(password, `${name} password`)}
                            className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            <Copy className="w-3 h-3" />
                        </button>
                    </>
                ) : (
                    <span className="text-[11px] text-slate-400">Encrypted (legacy)</span>
                )}
                <button
                    type="button"
                    onClick={() => {
                        setResetTarget({ userId, name, email });
                        setResetPasswordInput("");
                    }}
                    className="px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1"
                >
                    <KeyRound className="w-3 h-3" /> Reset
                </button>
            </div>
        );
    };

    const filterStaffRows = (rows: any[]) => {
        const q = staffSearch.trim().toLowerCase();
        return rows.filter((r) => {
            if (campusFilter !== "ALL" && r.campusId !== campusFilter) return false;
            if (!q) return true;
            return (
                String(r.name || "").toLowerCase().includes(q) ||
                String(r.email || "").toLowerCase().includes(q) ||
                String(r.campusName || "").toLowerCase().includes(q) ||
                String(r.roleTitle || "").toLowerCase().includes(q)
            );
        });
    };

    if (section === "enotes") {
        return (
            <InAppENotesManager
                session={session}
                mode="library"
                directorCampuses={campuses}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (section === "broadsheet") {
        return (
            <InAppBroadsheetView
                session={session}
                classes={[]}
                sessions={[]}
                directorCampuses={campuses}
                onOpenDocument={onOpenDocument}
            />
        );
    }

    if (section === "settings") {
        const previewLogo =
            logoBase64 ||
            resolvePortalAssetUrl(data?.group?.logoUrl || session.school?.cachedLogoDataUrl || session.school?.logoUrl);

        return (
            <form
                onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingBranding(true);
                    try {
                        const res = await portalFetch<any>(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                            method: "POST",
                            token: session.token,
                            body: JSON.stringify({
                                action: "UPDATE_GROUP_BRANDING",
                                name: groupNameDraft.trim(),
                                email: groupEmailDraft.trim(),
                                themePrimary: primaryDraft,
                                themeSecondary: secondaryDraft,
                                cascadeToCampuses: cascadeCampuses,
                                ...(logoBase64 && logoMeta
                                    ? {
                                        logoBase64,
                                        logoMimeType: logoMeta.mimeType,
                                        logoFileName: logoMeta.fileName,
                                    }
                                    : {}),
                            }),
                        });
                        if (res?.group && onSchoolBrandingUpdated) {
                            onSchoolBrandingUpdated({
                                ...session.school,
                                groupName: res.group.name,
                                schoolName: res.group.name,
                                themePrimary: res.group.themePrimary,
                                themeSecondary: res.group.themeSecondary,
                                logoUrl: res.group.logoUrl,
                            });
                        }
                        setLogoBase64(null);
                        setLogoMeta(null);
                        onToast(
                            cascadeCampuses
                                ? "Group branding saved and cascaded across all campuses."
                                : "Group branding saved."
                        );
                        onReloadBootstrap();
                    } catch (err: any) {
                        onToast(err?.message || "Failed to save group branding.");
                    } finally {
                        setSavingBranding(false);
                    }
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 max-w-2xl space-y-4 text-xs"
            >
                <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-black">Group Branding & Campus Cascade</h3>
                </div>

                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2 flex items-center justify-center overflow-hidden shrink-0">
                        {previewLogo ? (
                            <img src={previewLogo} alt="Group Logo" className="w-full h-full object-contain" />
                        ) : (
                            <Building2 className="w-6 h-6 text-slate-400" />
                        )}
                    </div>
                    <div className="space-y-1.5">
                        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                            Upload Group Logo
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                        if (typeof reader.result === "string") {
                                            setLogoBase64(reader.result);
                                            setLogoMeta({
                                                fileName: f.name,
                                                mimeType: f.type || "image/png",
                                            });
                                        }
                                    };
                                    reader.readAsDataURL(f);
                                }}
                            />
                        </label>
                        <p className="text-[11px] text-slate-400">
                            PNG, JPG, or SVG crest displayed across Web Portal and UniPort apps.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label className="block font-bold mb-1">Institution / Group Name</label>
                        <input
                            required
                            value={groupNameDraft}
                            onChange={(e) => setGroupNameDraft(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </div>
                    <div>
                        <label className="block font-bold mb-1">Official Contact Email</label>
                        <input
                            type="email"
                            value={groupEmailDraft}
                            onChange={(e) => setGroupEmailDraft(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block font-bold mb-1">Primary Theme Color</label>
                        <div className="flex items-center gap-2">
                            <input
                                type="color"
                                value={primaryDraft}
                                onChange={(e) => setPrimaryDraft(e.target.value)}
                                className="w-10 h-9 rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                            />
                            <input
                                value={primaryDraft}
                                onChange={(e) => setPrimaryDraft(e.target.value)}
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block font-bold mb-1">Secondary Accent Color</label>
                        <div className="flex items-center gap-2">
                            <input
                                type="color"
                                value={secondaryDraft}
                                onChange={(e) => setSecondaryDraft(e.target.value)}
                                className="w-10 h-9 rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                            />
                            <input
                                value={secondaryDraft}
                                onChange={(e) => setSecondaryDraft(e.target.value)}
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                            />
                        </div>
                    </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                        type="checkbox"
                        checked={cascadeCampuses}
                        onChange={(e) => setCascadeCampuses(e.target.checked)}
                    />
                    <span className="font-semibold">
                        Cascade institution name, colors, and logo to all active campuses immediately
                    </span>
                </label>

                <button
                    type="submit"
                    disabled={savingBranding}
                    className="px-5 py-2.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-2 disabled:opacity-50"
                >
                    {savingBranding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Save Group Branding
                </button>
            </form>
        );
    }

    if (loading) {
        return (
            <div className="py-16 flex items-center justify-center text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading executive data...
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-5 text-xs space-y-3">
                <p className="font-bold text-rose-700 dark:text-rose-200">{error}</p>
                <button
                    type="button"
                    onClick={() => void loadSectionData()}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-bold inline-flex items-center gap-1.5"
                >
                    <RefreshCw className="w-3.5 h-3.5" /> Retry
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-4 text-xs">
            {/* Staff Vault: Admins / Teachers / Approvals */}
            {(section === "admins" || section === "teachers" || section === "approvals") && (
                <div className="space-y-4">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                    placeholder="Search by name, email, role, or campus..."
                                    value={staffSearch}
                                    onChange={(e) => setStaffSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </div>
                            <select
                                value={campusFilter}
                                onChange={(e) => setCampusFilter(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                <option value="ALL">All Campuses</option>
                                {(vaultData?.campuses || campuses).map((c: any) => (
                                    <option key={c.id} value={c.id}>
                                        {c.campusName}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const rows =
                                    section === "teachers"
                                        ? filterStaffRows(vaultData?.teachers || [])
                                        : filterStaffRows(vaultData?.admins || []);
                                const headers =
                                    section === "teachers"
                                        ? ["Name", "Email", "Phone", "Campus", "Password", "Subjects Count"]
                                        : ["Name", "Email", "Role Title", "Campus", "Approved", "Password"];
                                const bodyRows = rows.map((r) =>
                                    section === "teachers"
                                        ? [r.name, r.email, r.phone || "", r.campusName, r.password || "", r.subjectsCount]
                                        : [r.name, r.email, r.roleTitle, r.campusName, r.isApproved ? "YES" : "PENDING", r.password || ""]
                                );
                                const blob = buildCsvBlob(headers, bodyRows);
                                const dl = prepareBlobDownload({
                                    blob,
                                    title: `${section === "teachers" ? "Teachers" : "Campus Admins"} Credential Vault`,
                                    subtitle: "CSV Export",
                                    filename: `${section}-credentials.csv`,
                                    mimeType: "text/csv;charset=utf-8",
                                });
                                onOpenDocument(dl.doc, dl.fetchFn);
                                onToast(`Prepared ${rows.length} credential record(s) for download.`);
                            }}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            <Download className="w-3.5 h-3.5" /> Export Credentials CSV
                        </button>
                    </div>

                    {section === "approvals" && (
                        <div className="space-y-3">
                            {(() => {
                                const pending = filterStaffRows(
                                    (vaultData?.admins || []).filter((a) => !a.isApproved)
                                );
                                if (pending.length === 0) {
                                    return (
                                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-slate-400">
                                            All campus administrator requests are approved. No pending approvals right now.
                                        </div>
                                    );
                                }
                                return pending.map((a) => (
                                    <div
                                        key={a.adminProfileId}
                                        className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-4 flex flex-wrap items-center justify-between gap-3"
                                    >
                                        <div>
                                            <p className="font-black text-sm">{a.name}</p>
                                            <p className="text-slate-600 dark:text-slate-300">
                                                {a.email} • {a.roleTitle} • {a.campusName}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => void handleApproveAdmin(a.adminProfileId, true)}
                                                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Approve Co-Admin
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleApproveAdmin(a.adminProfileId, false)}
                                                className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                                            >
                                                <XCircle className="w-3.5 h-3.5" /> Reject
                                            </button>
                                        </div>
                                    </div>
                                ));
                            })()}
                        </div>
                    )}

                    {section === "admins" && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-3 gap-3">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Admins</p>
                                    <p className="text-xl font-black mt-0.5">{(vaultData?.admins || []).length}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-emerald-600">Approved</p>
                                    <p className="text-xl font-black text-emerald-600 mt-0.5">
                                        {(vaultData?.admins || []).filter((a) => a.isApproved).length}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-amber-600">Pending Approval</p>
                                    <p className="text-xl font-black text-amber-600 mt-0.5">
                                        {(vaultData?.admins || []).filter((a) => !a.isApproved).length}
                                    </p>
                                </div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 dark:bg-slate-900 uppercase text-[11px] text-slate-500">
                                        <tr>
                                            <th className="p-3">Administrator</th>
                                            <th className="p-3">Campus</th>
                                            <th className="p-3">Status</th>
                                            <th className="p-3">Credential Vault</th>
                                            <th className="p-3 text-right">Control</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {filterStaffRows(vaultData?.admins || []).map((a) => (
                                            <tr key={a.userId}>
                                                <td className="p-3">
                                                    <p className="font-bold">{a.name}</p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {a.email} • {a.roleTitle}
                                                    </p>
                                                </td>
                                                <td className="p-3 font-semibold">{a.campusName}</td>
                                                <td className="p-3">
                                                    <span
                                                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${a.isApproved
                                                            ? "bg-emerald-100 text-emerald-700"
                                                            : "bg-amber-100 text-amber-800"
                                                            }`}
                                                    >
                                                        {a.isApproved ? "Approved" : "Pending"}
                                                    </span>
                                                </td>
                                                <td className="p-3">
                                                    {renderPasswordVaultCell(a.userId, a.name, a.email, a.password)}
                                                </td>
                                                <td className="p-3 text-right space-x-2 whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleApproveAdmin(a.adminProfileId, !a.isApproved)}
                                                        className={`px-2.5 py-1 rounded-lg font-bold text-white ${a.isApproved ? "bg-rose-600" : "bg-emerald-600"
                                                            }`}
                                                    >
                                                        {a.isApproved ? "Suspend" : "Approve"}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {section === "teachers" && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-3 gap-3">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Teachers</p>
                                    <p className="text-xl font-black mt-0.5">{(vaultData?.teachers || []).length}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-primary">Class Teachers</p>
                                    <p className="text-xl font-black text-primary mt-0.5">
                                        {(vaultData?.teachers || []).filter((t) => (t.classTeacherOf || []).length > 0).length}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-indigo-600">Subject Allocations</p>
                                    <p className="text-xl font-black text-indigo-600 mt-0.5">
                                        {(vaultData?.teachers || []).reduce((sum, t) => sum + Number(t.subjectsCount || 0), 0)}
                                    </p>
                                </div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 dark:bg-slate-900 uppercase text-[11px] text-slate-500">
                                        <tr>
                                            <th className="p-3">Teacher</th>
                                            <th className="p-3">Campus</th>
                                            <th className="p-3">Allocations</th>
                                            <th className="p-3">Credential Vault</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {filterStaffRows(vaultData?.teachers || []).map((t) => (
                                            <tr key={t.userId}>
                                                <td className="p-3">
                                                    <p className="font-bold">{t.name}</p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {t.email} {t.phone ? `• ${t.phone}` : ""}
                                                    </p>
                                                </td>
                                                <td className="p-3 font-semibold">{t.campusName}</td>
                                                <td className="p-3 max-w-xs">
                                                    <p className="font-semibold">{t.subjectsCount} subject(s)</p>
                                                    {t.classTeacherOf?.length > 0 && (
                                                        <p className="text-[11px] text-primary dark:text-cyan-300">
                                                            Class Teacher: {t.classTeacherOf.join(", ")}
                                                        </p>
                                                    )}
                                                    {t.subjectsSummary?.length > 0 && (
                                                        <p className="text-[11px] text-slate-400 truncate">
                                                            {t.subjectsSummary.join(" • ")}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="p-3">
                                                    {renderPasswordVaultCell(t.userId, t.name, t.email, t.password)}
                                                </td>
                                            </tr>
                                        ))}
                                        {filterStaffRows(vaultData?.teachers || []).length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="p-8 text-center text-slate-400">
                                                    No teachers matched your search.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Cross-Campus CBT / Exams Oversight (Web /director/exams Parity) */}
            {section === "exams" && (() => {
                const q = examSearch.trim().toLowerCase();
                const filteredExams = examsData.filter((ex) => {
                    if (examCategoryFilter !== "ALL" && ex.category !== examCategoryFilter) return false;
                    if (!q) return true;
                    const hay = `${ex.title || ""} ${ex.subject?.name || ""} ${ex.class?.name || ""} ${ex.creatorName || ""} ${ex.campusName || ""}`.toLowerCase();
                    return hay.includes(q);
                });

                return (
                    <div className="space-y-4">
                        {/* Executive Audit Header + 6-KPI Strip */}
                        <div className="rounded-2xl bg-slate-900 text-white p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-300">
                                        Executive Academic Oversight • Strict Read-Only Audit
                                    </span>
                                    <h3 className="text-lg font-black mt-0.5">
                                        Cross-Campus Exams &amp; CBT Analytics
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleExportDirectorExamsCsv(filteredExams)}
                                    className="px-3.5 py-2 rounded-xl bg-white text-slate-900 font-bold inline-flex items-center gap-1.5"
                                >
                                    <Download className="w-3.5 h-3.5" /> Export Summary CSV
                                </button>
                            </div>

                            {examsKpis && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-white/10">
                                    {[
                                        ["Total Exams", examsKpis.totalExams],
                                        ["Live / Published", examsKpis.activeOrPublished],
                                        ["Question Bank", examsKpis.totalQuestions],
                                        ["Scripts Submitted", examsKpis.totalSubmissions],
                                        ["Group Mean Score", `${examsKpis.overallMeanPct}%`],
                                        ["Overall Pass Rate", `${examsKpis.overallPassRate}%`],
                                    ].map(([lbl, val]) => (
                                        <div key={String(lbl)} className="rounded-xl bg-white/5 border border-white/10 p-3">
                                            <p className="text-[10px] font-bold uppercase text-slate-400">{lbl}</p>
                                            <p className="text-lg font-black mt-0.5">{val}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Campus Statistical Comparison Cards */}
                        {campusExamSummaries.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {campusExamSummaries.map((c) => {
                                    const active = campusFilter === c.campusId;
                                    return (
                                        <button
                                            key={c.campusId}
                                            type="button"
                                            onClick={() => setCampusFilter(active ? "ALL" : c.campusId)}
                                            className={`text-left rounded-2xl border p-4 bg-white dark:bg-[#090f24] transition ${
                                                active
                                                    ? "border-primary ring-2 ring-primary/20"
                                                    : "border-slate-200 dark:border-slate-800 hover:border-primary/40"
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-black text-sm">{c.campusName}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                                                    {c.totalExams} Exams
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-4 gap-2 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-center">
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase">Items</p>
                                                    <p className="font-black">{c.totalQuestions}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase">Scripts</p>
                                                    <p className="font-black">{c.totalSubmissions}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase">Mean</p>
                                                    <p className="font-black text-primary">{c.meanPercentage}%</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase">Pass</p>
                                                    <p className="font-black text-emerald-600">{c.passRate}%</p>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* Filter Toolbar */}
                        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                    value={examSearch}
                                    onChange={(e) => setExamSearch(e.target.value)}
                                    placeholder="Search exam title, subject, class, examiner..."
                                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </div>
                            <select
                                value={campusFilter}
                                onChange={(e) => setCampusFilter(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                <option value="ALL">All Campuses</option>
                                {campuses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.campusName}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={examCategoryFilter}
                                onChange={(e) => setExamCategoryFilter(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                <option value="ALL">All Types</option>
                                <option value="CBT">CBT (Objective)</option>
                                <option value="CBP">CBP (Practical)</option>
                                <option value="CBE">CBE (Combined)</option>
                            </select>
                            <select
                                value={examStatusFilter}
                                onChange={(e) => setExamStatusFilter(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                <option value="ALL">All Statuses</option>
                                <option value="PUBLISHED">Published</option>
                                <option value="ACTIVE">Active</option>
                                <option value="CLOSED">Closed</option>
                                <option value="DRAFT">Draft</option>
                            </select>
                            <button
                                type="button"
                                onClick={() => void loadSectionData()}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                            >
                                <RefreshCw className="w-3.5 h-3.5" /> Refresh
                            </button>
                        </div>

                        {/* Exams Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {filteredExams.map((ex) => (
                                <div
                                    key={ex.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary dark:bg-cyan-950 dark:text-cyan-300 text-[10px] font-bold">
                                                    {ex.campusName}
                                                </span>
                                                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black">
                                                    {ex.category || "CBT"}
                                                </span>
                                            </div>
                                            <h4 className="font-black text-sm mt-1">{ex.title}</h4>
                                            <p className="text-slate-500">
                                                {ex.subject?.name} • {ex.class?.name} ({ex.targetArmsLabel || "All Arms"}) • {ex.creatorName || "Staff"}
                                            </p>
                                        </div>
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                                            {ex.status}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-center">
                                        <div>
                                            <p className="text-[10px] text-slate-400">Questions</p>
                                            <p className="font-black">{ex.questionCount ?? ex._count?.questions ?? 0}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-slate-400">Submissions</p>
                                            <p className="font-black">{ex.submissionsCount ?? ex._count?.submissions ?? 0}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-slate-400">Mean / Pass</p>
                                            <p className="font-black text-emerald-600">
                                                {ex.avgPercentage ?? 0}% / {ex.passRate ?? 0}%
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={loadingExamDetail}
                                                onClick={() => void handleInspectExamReadOnly(ex.id)}
                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                            >
                                                <Eye className="w-3.5 h-3.5" /> Inspect Paper &amp; Stats
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDownloadExamPaperPdf(ex)}
                                                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                            >
                                                <Download className="w-3.5 h-3.5" /> PDF
                                            </button>
                                        </div>
                                        {onInspectCampus && (
                                            <button
                                                type="button"
                                                onClick={() => onInspectCampus({ id: ex.schoolId, name: ex.campusName })}
                                                className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold"
                                            >
                                                Open Campus
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                            {filteredExams.length === 0 && (
                                <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-slate-400">
                                    No assessments matched your filter across campuses.
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Report Cards Publishing Oversight */}
            {section === "report_cards" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {reportCardsData.map((c) => (
                        <div
                            key={c.campusId}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <h4 className="text-sm font-black">{c.campusName}</h4>
                                    <p className="text-slate-500">Active Term: {c.activeTerm}</p>
                                </div>
                                {onInspectCampus && (
                                    <button
                                        type="button"
                                        onClick={() => onInspectCampus({ id: c.campusId, name: c.campusName })}
                                        className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold"
                                    >
                                        Inspect Campus
                                    </button>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <p className="text-[11px] text-slate-500">Active Students</p>
                                    <p className="text-lg font-black">{c.activeStudents}</p>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <p className="text-[11px] text-slate-500">Published Student Reports</p>
                                    <p className="text-lg font-black text-emerald-600">{c.publishedCount}</p>
                                </div>
                            </div>
                            <div className="space-y-1.5 max-h-40 overflow-y-auto">
                                {(c.submissions || []).slice(0, 8).map((s: any) => (
                                    <div
                                        key={s.id}
                                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/60"
                                    >
                                        <span className="font-semibold">
                                            {s.class?.name} {s.classArm?.name || ""} ({s.term?.name})
                                        </span>
                                        <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-bold uppercase">
                                            {s.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* 5-Tab Group Analytics */}
            {section === "analytics" && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                        {([
                            ["students", "Students & Gender"],
                            ["academics", "Academic Performance"],
                            ["cbt", "CBT / Assessments"],
                            ["reports", "Report Publishing"],
                            ["staff", "Staffing & Allocations"],
                        ] as const).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setAnalyticsTab(key)}
                                className={`px-3.5 py-2 rounded-xl font-bold border inline-flex items-center gap-1.5 ${analyticsTab === key
                                    ? "bg-primary text-white border-primary"
                                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24]"
                                    }`}
                            >
                                <BarChart3 className="w-3.5 h-3.5" />
                                {label}
                            </button>
                        ))}
                    </div>

                    {analyticsTab === "students" && analyticsPayload?.summary && (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {[
                                ["Total Enrolled", analyticsPayload.summary.total],
                                ["Active Students", analyticsPayload.summary.active],
                                ["Male", analyticsPayload.summary.male],
                                ["Female", analyticsPayload.summary.female],
                            ].map(([label, val]) => (
                                <div
                                    key={String(label)}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4"
                                >
                                    <p className="text-[11px] font-bold uppercase text-slate-500">{label}</p>
                                    <p className="text-2xl font-black text-primary dark:text-cyan-300 mt-1">{val}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 dark:bg-slate-900 uppercase text-[11px] text-slate-500">
                                {analyticsTab === "students" && (
                                    <tr>
                                        <th className="p-3">Campus</th>
                                        <th className="p-3">Total</th>
                                        <th className="p-3">Active</th>
                                        <th className="p-3">Inactive</th>
                                        <th className="p-3">Male</th>
                                        <th className="p-3">Female</th>
                                    </tr>
                                )}
                                {analyticsTab === "academics" && (
                                    <tr>
                                        <th className="p-3">Campus</th>
                                        <th className="p-3">Active Term</th>
                                        <th className="p-3">Scores Recorded</th>
                                        <th className="p-3">Mean Score</th>
                                        <th className="p-3">Pass Rate</th>
                                    </tr>
                                )}
                                {analyticsTab === "cbt" && (
                                    <tr>
                                        <th className="p-3">Campus</th>
                                        <th className="p-3">Assessments</th>
                                        <th className="p-3">Active</th>
                                        <th className="p-3">CBT / CBP / CBE</th>
                                        <th className="p-3">Submissions</th>
                                        <th className="p-3">Mean %</th>
                                    </tr>
                                )}
                                {analyticsTab === "reports" && (
                                    <tr>
                                        <th className="p-3">Campus</th>
                                        <th className="p-3">Active Students</th>
                                        <th className="p-3">Submitted Classes</th>
                                        <th className="p-3">Published Classes</th>
                                        <th className="p-3">Published Reports</th>
                                    </tr>
                                )}
                                {analyticsTab === "staff" && (
                                    <tr>
                                        <th className="p-3">Campus</th>
                                        <th className="p-3">Admins</th>
                                        <th className="p-3">Pending Approvals</th>
                                        <th className="p-3">Teachers</th>
                                        <th className="p-3">Subject Allocations</th>
                                    </tr>
                                )}
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {(analyticsPayload?.campuses || []).map((row: any) => (
                                    <tr key={row.campusId}>
                                        <td className="p-3 font-bold">{row.campusName}</td>
                                        {analyticsTab === "students" && (
                                            <>
                                                <td className="p-3">{row.total}</td>
                                                <td className="p-3 font-bold text-emerald-600">{row.active}</td>
                                                <td className="p-3">{row.inactive}</td>
                                                <td className="p-3">{row.male}</td>
                                                <td className="p-3">{row.female}</td>
                                            </>
                                        )}
                                        {analyticsTab === "academics" && (
                                            <>
                                                <td className="p-3">{row.activeTerm}</td>
                                                <td className="p-3">{row.scoresRecorded}</td>
                                                <td className="p-3 font-bold">{row.meanScore}%</td>
                                                <td className="p-3 font-bold text-emerald-600">{row.passRate}%</td>
                                            </>
                                        )}
                                        {analyticsTab === "cbt" && (
                                            <>
                                                <td className="p-3">{row.totalAssessments}</td>
                                                <td className="p-3 font-bold text-emerald-600">{row.activeCount}</td>
                                                <td className="p-3">
                                                    {row.cbtCount} / {row.cbpCount} / {row.cbeCount}
                                                </td>
                                                <td className="p-3">{row.submissionsCount}</td>
                                                <td className="p-3 font-bold">{row.meanPercentage}%</td>
                                            </>
                                        )}
                                        {analyticsTab === "reports" && (
                                            <>
                                                <td className="p-3">{row.activeStudents}</td>
                                                <td className="p-3">{row.submittedClasses}</td>
                                                <td className="p-3 font-bold text-emerald-600">{row.publishedClasses}</td>
                                                <td className="p-3 font-bold">{row.publishedStudentReports}</td>
                                            </>
                                        )}
                                        {analyticsTab === "staff" && (
                                            <>
                                                <td className="p-3">{row.adminsCount}</td>
                                                <td className="p-3 font-bold text-amber-600">{row.pendingAdmins}</td>
                                                <td className="p-3">{row.teachersCount}</td>
                                                <td className="p-3">{row.subjectAllocations}</td>
                                            </>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Read-Only Exam Paper & Submissions Inspector Modal */}
            {inspectExamDetail?.exam && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-3xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-bold text-[10px]">
                                        {inspectExamDetail.exam.campusName}
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-[10px]">
                                        {inspectExamDetail.exam.category} • Read-Only Audit
                                    </span>
                                </div>
                                <h4 className="text-base font-black mt-1">{inspectExamDetail.exam.title}</h4>
                                <p className="text-slate-500">
                                    {inspectExamDetail.exam.subjectName} • {inspectExamDetail.exam.className} •{" "}
                                    {inspectExamDetail.exam.totalScore} marks • {inspectExamDetail.exam.duration} mins
                                </p>
                            </div>
                            <button type="button" onClick={() => setInspectExamDetail(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
                            <button
                                type="button"
                                onClick={() => setInspectExamTab("QUESTIONS")}
                                className={`px-3.5 py-1.5 rounded-lg font-bold ${
                                    inspectExamTab === "QUESTIONS"
                                        ? "bg-primary text-white"
                                        : "text-slate-600 dark:text-slate-300"
                                }`}
                            >
                                Questions &amp; Answer Keys ({inspectExamDetail.questions?.length || 0})
                            </button>
                            <button
                                type="button"
                                onClick={() => setInspectExamTab("SUBMISSIONS")}
                                className={`px-3.5 py-1.5 rounded-lg font-bold ${
                                    inspectExamTab === "SUBMISSIONS"
                                        ? "bg-primary text-white"
                                        : "text-slate-600 dark:text-slate-300"
                                }`}
                            >
                                Student Submissions ({inspectExamDetail.submissions?.length || 0})
                            </button>
                        </div>

                        {inspectExamTab === "QUESTIONS" ? (
                            <div className="space-y-3">
                                {(inspectExamDetail.questions || []).map((q: any) => (
                                    <div
                                        key={q.id}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="font-bold">
                                                Q{q.number}. <span dangerouslySetInnerHTML={{ __html: q.body || "" }} />
                                            </p>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                                                    {q.scoreValue} mk
                                                </span>
                                                {q.facilityRate !== null && (
                                                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                        {q.facilityRate}% facility
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {q.options?.length > 0 && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                {q.options.map((opt: any) => (
                                                    <div
                                                        key={opt.id}
                                                        className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${
                                                            opt.isCorrect
                                                                ? "border-emerald-300 bg-emerald-50/70 text-emerald-800 font-bold"
                                                                : "border-slate-200 dark:border-slate-800"
                                                        }`}
                                                    >
                                                        <span>
                                                            ({opt.label}) <span dangerouslySetInnerHTML={{ __html: opt.body }} />
                                                        </span>
                                                        <span className="text-[10px] text-slate-400">
                                                            {opt.selectedCount}x
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="overflow-x-auto border rounded-xl border-slate-200 dark:border-slate-800">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[10px] text-slate-500">
                                        <tr>
                                            <th className="p-2.5">Student</th>
                                            <th className="p-2.5">Arm</th>
                                            <th className="p-2.5 text-center">Score</th>
                                            <th className="p-2.5 text-center">%</th>
                                            <th className="p-2.5 text-center">Grade</th>
                                            <th className="p-2.5 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {(inspectExamDetail.submissions || []).map((s: any) => (
                                            <tr key={s.id}>
                                                <td className="p-2.5 font-bold">
                                                    {s.student?.lastName}, {s.student?.firstName}
                                                    <span className="block text-[10px] font-mono text-slate-400">
                                                        {s.student?.admissionNumber}
                                                    </span>
                                                </td>
                                                <td className="p-2.5">{s.student?.armName || "-"}</td>
                                                <td className="p-2.5 text-center font-bold">{s.score ?? "-"}</td>
                                                <td className="p-2.5 text-center font-bold">
                                                    {s.percentage !== null && s.percentage !== undefined
                                                        ? `${Math.round(Number(s.percentage))}%`
                                                        : "-"}
                                                </td>
                                                <td className="p-2.5 text-center font-black">{s.grade || "-"}</td>
                                                <td className="p-2.5 text-center">
                                                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase">
                                                        {s.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Reset Staff Password Modal */}
            {resetTarget && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => void handleResetPasswordSubmit(e)}
                        className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs"
                    >
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-black flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-amber-500" /> Reset Staff Password
                            </h4>
                            <button type="button" onClick={() => setResetTarget(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-slate-500">
                            Assign a new temporary password for <strong>{resetTarget.name}</strong> ({resetTarget.email}). They will be prompted to change it on next sign-in.
                        </p>
                        <input
                            required
                            minLength={8}
                            placeholder="New password (min 8 characters)"
                            value={resetPasswordInput}
                            onChange={(e) => setResetPasswordInput(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setResetTarget(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={resetting}
                                className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                                {resetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Confirm Reset
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

