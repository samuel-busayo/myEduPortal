import { useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    Building2,
    Globe,
    Loader2,
    Lock,
    Palette,
    Save,
    ShieldCheck,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { resolvePortalAssetUrl } from "../../lib/config";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch } from "../../lib/portalApi";
import { optimizeUniPortImageFile } from "../../lib/imageOptimizer";
import { mutateVaultSnapshot } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { InAppBroadsheetView } from "../shared/InAppBroadsheetView";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { DirectorAnalyticsSection } from "./DirectorAnalyticsSection";
import { DirectorExamsHubSection } from "./DirectorExamsHubSection";
import { DirectorSectionHero } from "./DirectorSectionHero";
import {
    DirectorAdminsDirectorySection,
    DirectorApprovalsSection,
    DirectorTeachersDirectorySection,
} from "./DirectorPersonnelSections";
import { DirectorReportCardsSection } from "./DirectorReportCardsSection";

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

const PRIMARY_COLORS = [
    { name: "Navy Blue", value: "#141f52" },
    { name: "Slate", value: "#0f172a" },
    { name: "Ocean", value: "#0369a1" },
    { name: "Indigo", value: "#3730a3" },
    { name: "Violet", value: "#5b21b6" },
    { name: "Crimson", value: "#881337" },
    { name: "Emerald", value: "#064e3b" },
    { name: "Forest", value: "#14532d" },
    { name: "Teal", value: "#0f766e" },
    { name: "Blue", value: "#1d4ed8" },
    { name: "Charcoal", value: "#1f2937" },
    { name: "Midnight", value: "#020617" },
];

const SECONDARY_COLORS = [
    { name: "Orange", value: "#FF6D1F" },
    { name: "Amber", value: "#f59e0b" },
    { name: "Yellow", value: "#eab308" },
    { name: "Emerald", value: "#10b981" },
    { name: "Blue", value: "#3b82f6" },
    { name: "Violet", value: "#8b5cf6" },
    { name: "Pink", value: "#ec4899" },
    { name: "Crimson", value: "#dc2626" },
    { name: "Teal", value: "#0d9488" },
    { name: "Slate", value: "#0f172a" },
];

interface DirectorOversightWorkspaceProps {
    section: DirectorOversightSection;
    initialAnalyticsTab?: "students" | "academics" | "cbt" | "reports" | "staff";
    session: PortalSessionState;
    data: any;
    onReloadBootstrap: () => void | Promise<void>;
    onSchoolBrandingUpdated?: (school: any) => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onNavigateTab?: (tabId: string) => void;
    onToast: (msg: string) => void;
    onInspectCampus?: (campus: { id: string; name: string }) => void;
}

/**
 * Modular router for School Director oversight consoles across personnel, academics,
 * CBT/exams, report cards, cross-campus analytics, and unified branding settings.
 */
export function DirectorOversightWorkspace({
    section,
    initialAnalyticsTab,
    session,
    data,
    onReloadBootstrap,
    onSchoolBrandingUpdated,
    onOpenDocument,
    onNavigateTab,
    onToast,
}: DirectorOversightWorkspaceProps) {
    const campuses: Array<{ id: string; campusName: string }> = useMemo(
        () =>
            (data?.campuses || []).map((c: any) => ({
                id: c.id,
                campusName: c.campusName || c.name || "Campus",
            })),
        [data?.campuses]
    );

    const [analyticsTab, setAnalyticsTab] = useState<
        "students" | "academics" | "cbt" | "reports" | "staff"
    >(initialAnalyticsTab || "students");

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
    const [offlineAuthDays, setOfflineAuthDays] = useState<number>(
        Number(data?.group?.offlineAuthMaxDays || 0)
    );
    const [savingOfflinePolicy, setSavingOfflinePolicy] = useState(false);

    useEffect(() => {
        if (data?.group) {
            setGroupNameDraft(data.group.name || "");
            setGroupEmailDraft(data.group.email || "");
            if (data.group.themePrimary) setPrimaryDraft(data.group.themePrimary);
            if (data.group.themeSecondary) setSecondaryDraft(data.group.themeSecondary);
            if (data.group.offlineAuthMaxDays !== undefined) {
                setOfflineAuthDays(Number(data.group.offlineAuthMaxDays || 0));
            }
        }
    }, [data?.group]);

    const handleRefreshBootstrap = async () => {
        await Promise.resolve(onReloadBootstrap());
    };

    if (section === "admins") {
        return (
            <DirectorAdminsDirectorySection
                session={session}
                onToast={onToast}
                onRefreshBootstrap={handleRefreshBootstrap}
            />
        );
    }

    if (section === "teachers") {
        return (
            <DirectorTeachersDirectorySection
                session={session}
                onToast={onToast}
                onRefreshBootstrap={handleRefreshBootstrap}
            />
        );
    }

    if (section === "approvals") {
        return (
            <DirectorApprovalsSection
                session={session}
                admins={data?.admins || []}
                onRefreshBootstrap={handleRefreshBootstrap}
                onToast={onToast}
            />
        );
    }

    if (section === "exams") {
        return (
            <DirectorExamsHubSection
                session={session}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (section === "report_cards") {
        return (
            <DirectorReportCardsSection
                session={session}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (section === "analytics") {
        return (
            <DirectorAnalyticsSection
                session={session}
                activeSubTab={analyticsTab}
                onSelectSubTab={(t) => {
                    setAnalyticsTab(t);
                    onNavigateTab?.(`analytics_${t}`);
                }}
                onNavigateSection={(tabId) => onNavigateTab?.(tabId)}
                onToast={onToast}
            />
        );
    }

    if (section === "enotes") {
        const institutionName =
            data?.group?.name || session.school?.schoolName || "Institution";
        return (
            <div className="space-y-6 pb-12">
                <DirectorSectionHero
                    badge="Cross-Campus Curriculum"
                    badgeIcon={<BookOpen className="w-3.5 h-3.5" />}
                    title="Digital E-Notes & Curriculum Repository"
                    subtitle={`Audit study guides, lecture slides, and digital learning materials uploaded by teachers across ${institutionName}'s campuses.`}
                    metaPills={
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            <Building2 className="w-3.5 h-3.5 text-primary" /> {campuses.length} Campuses Indexed
                        </span>
                    }
                />
                <InAppENotesManager
                    session={session}
                    mode="library"
                    directorCampuses={campuses}
                    onOpenDocument={onOpenDocument}
                    onToast={onToast}
                />
            </div>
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
            resolvePortalAssetUrl(
                data?.group?.logoUrl || session.school?.cachedLogoDataUrl || session.school?.logoUrl
            );
        const groupSubdomain = data?.group?.subdomain || session.school?.subdomain || "portal";

        return (
            <form
                onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingBranding(true);
                    const directorScope = `director:${session.user.id}`;
                    const payload = {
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
                    };
                    const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
                    try {
                        if (offlineNow) {
                            const optimisticGroup = {
                                ...(data?.group || {}),
                                name: payload.name,
                                email: payload.email,
                                themePrimary: primaryDraft,
                                themeSecondary: secondaryDraft,
                                ...(logoBase64 ? { logoUrl: logoBase64 } : {}),
                            };
                            await mutateVaultSnapshot<any>(directorScope, "bootstrap", (prev) =>
                                prev ? { ...prev, group: optimisticGroup } : prev
                            );
                            await uniportSyncEngine.enqueueAndMaybeSync({
                                userId: session.user.id,
                                role: session.user.role,
                                action: "DIRECTOR_UPDATE_GROUP_BRANDING",
                                label: "Update group branding settings",
                                payload,
                                token: session.token,
                                snapshotPatches: [{ scope: directorScope, key: "bootstrap" }],
                            });
                            if (onSchoolBrandingUpdated) {
                                onSchoolBrandingUpdated({
                                    ...session.school,
                                    name: optimisticGroup.name,
                                    groupName: optimisticGroup.name,
                                    schoolName: optimisticGroup.name,
                                    themePrimary: primaryDraft,
                                    themeSecondary: secondaryDraft,
                                    logoUrl: optimisticGroup.logoUrl,
                                });
                            }
                            setLogoBase64(null);
                            setLogoMeta(null);
                            onToast("Group branding saved offline & queued for automatic sync.");
                            return;
                        }

                        const res = await portalFetch<any>(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                            method: "POST",
                            token: session.token,
                            body: JSON.stringify(payload),
                        });
                        if (res?.group && onSchoolBrandingUpdated) {
                            onSchoolBrandingUpdated({
                                ...session.school,
                                name: res.group.name,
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
                className="space-y-6 text-xs pb-12"
            >
                <DirectorSectionHero
                    badge="Group Identity & Security"
                    badgeIcon={<Palette className="w-3.5 h-3.5" />}
                    extraBadges={
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                            <Globe className="w-3.5 h-3.5 text-primary" />
                            <span>{groupSubdomain}.schmgtportal.com</span>
                        </span>
                    }
                    title="Group Branding & Access Settings"
                    subtitle={`Configure official crest imagery, institutional color theme, and executive security credentials across ${data?.group?.name || session.school?.schoolName || "your institution"}.`}
                    actions={
                        <button
                            type="submit"
                            disabled={savingBranding}
                            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm transition-colors disabled:opacity-60"
                        >
                            {savingBranding ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Save className="w-3.5 h-3.5" />
                            )}
                            Save Branding
                        </button>
                    }
                />
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 space-y-5 shadow-sm">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <Palette className="w-4 h-4 text-primary" />
                            <div>
                                <h3 className="text-sm font-black">
                                    Platform Identity &amp; Group Branding
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Configure institutional identity, official crest, and color theme synchronized across campuses.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Institutional Subdomain Read-Only Banner */}
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <Globe className="w-4 h-4 text-primary shrink-0" />
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Institutional Subdomain
                                </p>
                                <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
                                    <span className="text-primary">{groupSubdomain}</span>.schmgtportal.com
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    This single subdomain serves as the unified entry point for all campuses in your group.
                                </p>
                            </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                            <Lock className="w-3 h-3" /> Fixed Institutional URL
                        </span>
                    </div>

                    {/* Emblem / Crest */}
                    <div className="flex items-center gap-4">
                        <div className="w-20 h-20 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 flex items-center justify-center overflow-hidden shrink-0">
                            {previewLogo ? (
                                <img
                                    src={previewLogo}
                                    alt="Group Logo"
                                    className="w-full h-full object-contain"
                                />
                            ) : (
                                <Building2 className="w-7 h-7 text-slate-400" />
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary text-white font-bold cursor-pointer hover:opacity-90">
                                    Choose New Crest File
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                        className="hidden"
                                        onChange={async (e) => {
                                            const f = e.target.files?.[0];
                                            if (!f) return;
                                            try {
                                                const opt = await optimizeUniPortImageFile(f, "logo");
                                                setLogoBase64(opt.dataUrl);
                                                setLogoMeta({
                                                    fileName: opt.fileName,
                                                    mimeType: opt.mimeType,
                                                });
                                            } catch (err: any) {
                                                onToast(err?.message || "Failed to process crest image.");
                                            }
                                        }}
                                    />
                                </label>
                                {logoBase64 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setLogoBase64(null);
                                            setLogoMeta(null);
                                        }}
                                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                                    >
                                        Discard Upload
                                    </button>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-400">
                                Any PNG, JPG, WEBP, or SVG — automatically optimized for Web Portal, UniPort &amp; Report PDFs.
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

                    {/* Primary & Secondary Color Palette + Curated Swatches */}
                    <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-bold">Primary Color (Headers &amp; Sidebar)</span>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="color"
                                        value={primaryDraft}
                                        onChange={(e) => setPrimaryDraft(e.target.value)}
                                        className="w-7 h-7 rounded-md border border-slate-200 p-0 cursor-pointer"
                                    />
                                    <input
                                        value={primaryDraft}
                                        onChange={(e) => setPrimaryDraft(e.target.value)}
                                        className="w-24 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px]"
                                    />
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {PRIMARY_COLORS.map((col) => (
                                    <button
                                        key={col.value}
                                        type="button"
                                        onClick={() => setPrimaryDraft(col.value)}
                                        className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${primaryDraft.toLowerCase() === col.value.toLowerCase()
                                            ? "border-primary scale-110 ring-2 ring-primary/30"
                                            : "border-transparent"
                                            }`}
                                        style={{ backgroundColor: col.value }}
                                        title={col.name}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-bold">Secondary Accent (Badges &amp; Highlights)</span>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="color"
                                        value={secondaryDraft}
                                        onChange={(e) => setSecondaryDraft(e.target.value)}
                                        className="w-7 h-7 rounded-md border border-slate-200 p-0 cursor-pointer"
                                    />
                                    <input
                                        value={secondaryDraft}
                                        onChange={(e) => setSecondaryDraft(e.target.value)}
                                        className="w-24 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px]"
                                    />
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {SECONDARY_COLORS.map((col) => (
                                    <button
                                        key={col.value}
                                        type="button"
                                        onClick={() => setSecondaryDraft(col.value)}
                                        className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${secondaryDraft.toLowerCase() === col.value.toLowerCase()
                                            ? "border-primary scale-110 ring-2 ring-primary/30"
                                            : "border-transparent"
                                            }`}
                                        style={{ backgroundColor: col.value }}
                                        title={col.name}
                                    />
                                ))}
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

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={savingBranding}
                            className="px-5 py-2.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-2 disabled:opacity-50"
                        >
                            {savingBranding ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Save className="w-3.5 h-3.5" />
                            )}
                            Save &amp; Synchronize All Campuses
                        </button>
                    </div>
                </div>

                {/* UniPort Offline Auth Heartbeat Security Policy (All Campuses) */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 space-y-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-start gap-2.5">
                            <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                    UniPort Offline Verification &amp; Heartbeat Policy
                                </h3>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Terminated staff wipe automatically on their very next online packet. Optionally enforce a maximum period devices can stay offline across all campuses before requiring online re-authentication.
                                </p>
                            </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-[10px] font-black whitespace-nowrap">
                            {offlineAuthDays === 0 ? "Unlimited (Default)" : `${offlineAuthDays} Days`}
                        </span>
                    </div>

                    <div className="grid sm:grid-cols-4 gap-2.5">
                        {[
                            { days: 0, title: "Unlimited", sub: "Instant online wipe only" },
                            { days: 7, title: "7 Days", sub: "Weekly check-in" },
                            { days: 14, title: "14 Days", sub: "Bi-weekly check-in" },
                            { days: 30, title: "30 Days", sub: "Monthly check-in" },
                        ].map((opt) => (
                            <button
                                key={opt.days}
                                type="button"
                                disabled={savingOfflinePolicy}
                                onClick={async () => {
                                    if (typeof navigator !== "undefined" && navigator.onLine === false) {
                                        onToast("Updating offline security policy requires an internet connection.");
                                        return;
                                    }
                                    setSavingOfflinePolicy(true);
                                    try {
                                        await portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                                            method: "POST",
                                            token: session.token,
                                            body: JSON.stringify({
                                                action: "UPDATE_OFFLINE_POLICY",
                                                offlineAuthMaxDays: opt.days,
                                            }),
                                        });
                                        setOfflineAuthDays(opt.days);
                                        onSchoolBrandingUpdated?.({
                                            ...(data?.group || {}),
                                            offlineAuthMaxDays: opt.days,
                                        });
                                        onToast(
                                            opt.days === 0
                                                ? "UniPort offline auth set to Unlimited across all campuses."
                                                : `UniPort devices across all campuses now require online check-in every ${opt.days} days.`
                                        );
                                        void onReloadBootstrap();
                                    } catch (err: any) {
                                        onToast(err?.message || "Failed to update offline auth policy.");
                                    } finally {
                                        setSavingOfflinePolicy(false);
                                    }
                                }}
                                className={`p-3 rounded-xl border text-left transition ${
                                    offlineAuthDays === opt.days
                                        ? "border-primary bg-primary/10 text-primary dark:text-sky-300 ring-1 ring-primary"
                                        : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-primary/40"
                                }`}
                            >
                                <p className="font-black text-xs">{opt.title}</p>
                                <p className="text-[10px] opacity-80 mt-0.5">{opt.sub}</p>
                            </button>
                        ))}
                    </div>
                </div>
            </form>
        );
    }

    return null;
}
