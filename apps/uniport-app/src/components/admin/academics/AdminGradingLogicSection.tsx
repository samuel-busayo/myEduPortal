import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
    Award,
    CheckCircle2,
    FileCheck,
    Layers,
    Loader2,
    Pencil,
    Plus,
    Save,
    Sliders,
    Sparkles,
    Trash2,
    X,
} from "lucide-react";
import {
    countMetadataFieldsFilled,
    GRADING_SCALE_PRESETS,
    validateGradingScaleDraft,
    type GradingRuleDraft,
} from "../../../lib/academicsUtils";
import type { PortalSessionState } from "../../../lib/auth";
import { resolvePortalAssetUrl } from "../../../lib/config";
import { uniportSyncEngine } from "../../../lib/offlineSync";
import { portalFetch } from "../../../lib/portalApi";
import { mutateVaultSnapshot } from "../../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import { getInitials } from "../../../lib/staffUtils";
import { AdminConfirmRemoveModal } from "../personnel/AdminTeacherBulkModal";

interface AdminGradingLogicSectionProps {
    session: PortalSessionState;
    data: any;
    campusId?: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onReloadBootstrap: () => void;
    onNavigateSection?: (tabId: string) => void;
    onToast: (msg: string) => void;
}

export function AdminGradingLogicSection({
    session,
    data,
    campusId,
    postAdmin,
    onReloadBootstrap,
    onNavigateSection,
    onToast,
}: AdminGradingLogicSectionProps) {
    const [subTab, setSubTab] = useState<"GRADING" | "MASTHEAD">("GRADING");

    const gradingSystems: any[] = data?.gradingSystems || [];
    const mockExams: any[] = data?.mockExams || [];
    const school = data?.school || {};
    const reportSettings = data?.reportSettings || {};

    // Report settings & masthead draft state
    const [settingsDraft, setSettingsDraft] = useState({
        showRanking: reportSettings?.showRanking !== false,
        principalComments: reportSettings?.principalComments !== false,
        autoPublish: Boolean(reportSettings?.autoPublish),
        promotionThreshold: Number(reportSettings?.promotionThreshold ?? 40),
        reportSchoolName: reportSettings?.reportSchoolName || "",
        slogan: reportSettings?.slogan || "",
        address: reportSettings?.address || "",
        telephone: reportSettings?.telephone || "",
        email: reportSettings?.email || "",
        nextTermDate: reportSettings?.nextTermDate || "",
    });

    useEffect(() => {
        setSettingsDraft({
            showRanking: data?.reportSettings?.showRanking !== false,
            principalComments: data?.reportSettings?.principalComments !== false,
            autoPublish: Boolean(data?.reportSettings?.autoPublish),
            promotionThreshold: Number(data?.reportSettings?.promotionThreshold ?? 40),
            reportSchoolName: data?.reportSettings?.reportSchoolName || "",
            slogan: data?.reportSettings?.slogan || "",
            address: data?.reportSettings?.address || "",
            telephone: data?.reportSettings?.telephone || "",
            email: data?.reportSettings?.email || "",
            nextTermDate: data?.reportSettings?.nextTermDate || "",
        });
    }, [data?.reportSettings]);

    // Scale create/edit modal state
    const [scaleModal, setScaleModal] = useState<{
        mode: "create" | "edit";
        id?: string;
        name: string;
        rules: GradingRuleDraft[];
    } | null>(null);
    const [scaleSaving, setScaleSaving] = useState(false);
    const [scaleError, setScaleError] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
    const [deleteBusy, setDeleteBusy] = useState(false);
    const [defaultBusyId, setDefaultBusyId] = useState<string | null>(null);
    const [mockBusyId, setMockBusyId] = useState<string | null>(null);
    const [toggleBusyKey, setToggleBusyKey] = useState<string | null>(null);
    const [mastheadSaving, setMastheadSaving] = useState(false);

    const defaultScale = useMemo(
        () => gradingSystems.find((g) => g.isDefault) || gradingSystems[0] || null,
        [gradingSystems]
    );
    const filledMetadataCount = useMemo(
        () => countMetadataFieldsFilled(settingsDraft),
        [settingsDraft]
    );
    const logoUrl = resolvePortalAssetUrl(school?.logoUrl);

    const openCreateModal = (presetIndex?: number) => {
        const preset =
            presetIndex !== undefined ? GRADING_SCALE_PRESETS[presetIndex] : GRADING_SCALE_PRESETS[0];
        setScaleError(null);
        setScaleModal({
            mode: "create",
            name: preset ? preset.name : "Custom Grading Scale",
            rules: (preset ? preset.rules : GRADING_SCALE_PRESETS[0]!.rules).map((r) => ({ ...r })),
        });
    };

    const openEditModal = (gs: any) => {
        setScaleError(null);
        const sortedRules = [...(gs.rules || [])].sort(
            (a: any, b: any) => Number(b.minScore) - Number(a.minScore)
        );
        setScaleModal({
            mode: "edit",
            id: gs.id,
            name: gs.name || "",
            rules:
                sortedRules.length > 0
                    ? sortedRules.map((r: any) => ({
                          id: r.id,
                          minScore: r.minScore,
                          maxScore: r.maxScore,
                          grade: r.grade,
                          remark: r.remark,
                      }))
                    : GRADING_SCALE_PRESETS[0]!.rules.map((r) => ({ ...r })),
        });
    };

    const handleSaveScale = async (e: FormEvent) => {
        e.preventDefault();
        if (!scaleModal) return;
        const validated = validateGradingScaleDraft(scaleModal.name, scaleModal.rules);
        if (!validated.ok) {
            setScaleError(validated.error);
            return;
        }
        setScaleSaving(true);
        setScaleError(null);
        const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        try {
            if (scaleModal.mode === "create") {
                if (offlineNow) {
                    const tempId = `offline_gs_${Date.now()}`;
                    const nextSys = {
                        id: tempId,
                        pendingSync: true,
                        name: validated.name,
                        isDefault: false,
                        rules: validated.rules,
                    };
                    await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                        prev ? { ...prev, gradingSystems: [...(prev.gradingSystems || []), nextSys] } : prev
                    );
                    await uniportSyncEngine.enqueueAndMaybeSync({
                        userId: session.user.id,
                        role: session.user.role,
                        campusId: campusId || null,
                        action: "GRADING_SYSTEM_CREATE",
                        label: `Create grading scale "${validated.name}"`,
                        payload: { name: validated.name, rules: validated.rules, campusId },
                        token: session.token,
                        clientTempId: tempId,
                        snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                    });
                    onToast(`Created grading scale "${validated.name}" offline & queued for sync.`);
                } else {
                    await portalFetch(PORTAL_ENDPOINTS.GRADING_SYSTEMS(campusId), {
                        method: "POST",
                        token: session.token,
                        campusId,
                        body: JSON.stringify({
                            name: validated.name,
                            rules: validated.rules,
                            campusId,
                        }),
                    });
                    onToast(`Created grading scale "${validated.name}".`);
                }
            } else if (scaleModal.id) {
                const targetId = scaleModal.id;
                if (offlineNow || targetId.startsWith("offline_")) {
                    await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                        prev
                            ? {
                                  ...prev,
                                  gradingSystems: (prev.gradingSystems || []).map((g: any) =>
                                      g.id === targetId
                                          ? { ...g, name: validated.name, rules: validated.rules }
                                          : g
                                  ),
                              }
                            : prev
                    );
                    await uniportSyncEngine.enqueueAndMaybeSync({
                        userId: session.user.id,
                        role: session.user.role,
                        campusId: campusId || null,
                        action: "GRADING_SYSTEM_UPDATE",
                        label: `Update grading scale "${validated.name}"`,
                        payload: { gradingSystemId: targetId, name: validated.name, rules: validated.rules },
                        token: session.token,
                        snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                    });
                    onToast(`Updated grading scale "${validated.name}" offline & queued for sync.`);
                } else {
                    await portalFetch(PORTAL_ENDPOINTS.GRADING_SYSTEM_BY_ID(targetId), {
                        method: "PUT",
                        token: session.token,
                        campusId,
                        body: JSON.stringify({
                            name: validated.name,
                            rules: validated.rules,
                        }),
                    });
                    onToast(`Updated grading scale "${validated.name}".`);
                }
            }
            setScaleModal(null);
            if (!offlineNow) onReloadBootstrap();
        } catch (err: any) {
            setScaleError(err?.message || "Failed to save grading scale.");
        } finally {
            setScaleSaving(false);
        }
    };

    const handleSetDefaultScale = async (gs: any) => {
        setDefaultBusyId(gs.id);
        const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        try {
            if (offlineNow || String(gs.id).startsWith("offline_")) {
                await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              gradingSystems: (prev.gradingSystems || []).map((g: any) => ({
                                  ...g,
                                  isDefault: g.id === gs.id,
                              })),
                          }
                        : prev
                );
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || null,
                    action: "GRADING_SYSTEM_SET_DEFAULT",
                    label: `Set "${gs.name}" as default scale`,
                    payload: { gradingSystemId: gs.id },
                    token: session.token,
                    snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                });
                onToast(`"${gs.name}" set as default offline & queued for sync.`);
            } else {
                await portalFetch(PORTAL_ENDPOINTS.GRADING_SYSTEM_BY_ID(gs.id), {
                    method: "PATCH",
                    token: session.token,
                    campusId,
                    body: JSON.stringify({}),
                });
                onToast(`"${gs.name}" is now the school default grading scale.`);
                onReloadBootstrap();
            }
        } catch (err: any) {
            onToast(err?.message || "Failed to set default scale.");
        } finally {
            setDefaultBusyId(null);
        }
    };

    const handleDeleteScale = async () => {
        if (!deleteTarget) return;
        setDeleteBusy(true);
        const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        try {
            if (offlineNow || String(deleteTarget.id).startsWith("offline_")) {
                await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              gradingSystems: (prev.gradingSystems || []).filter(
                                  (g: any) => g.id !== deleteTarget.id
                              ),
                          }
                        : prev
                );
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || null,
                    action: "GRADING_SYSTEM_DELETE",
                    label: `Delete grading scale "${deleteTarget.name}"`,
                    payload: { gradingSystemId: deleteTarget.id },
                    token: session.token,
                    snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                });
                onToast(`Deleted grading scale "${deleteTarget.name}" offline & queued.`);
                setDeleteTarget(null);
            } else {
                await portalFetch(PORTAL_ENDPOINTS.GRADING_SYSTEM_BY_ID(deleteTarget.id), {
                    method: "DELETE",
                    token: session.token,
                    campusId,
                });
                onToast(`Deleted grading scale "${deleteTarget.name}".`);
                setDeleteTarget(null);
                onReloadBootstrap();
            }
        } catch (err: any) {
            onToast(err?.message || "Failed to delete grading scale.");
        } finally {
            setDeleteBusy(false);
        }
    };

    const handleMockOverrideChange = async (mockId: string, nextScaleId: string) => {
        setMockBusyId(mockId);
        try {
            await postAdmin({
                action: "UPDATE_MOCK_GRADING",
                mockId,
                gradingSystemId: nextScaleId || null,
            });
            onToast("Mock exam grading override updated.");
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to update mock grading override.");
        } finally {
            setMockBusyId(null);
        }
    };

    const handleImmediatePolicyToggle = async (
        key: "showRanking" | "principalComments" | "autoPublish"
    ) => {
        const nextVal = !settingsDraft[key];
        setSettingsDraft((prev) => ({ ...prev, [key]: nextVal }));
        setToggleBusyKey(key);
        const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
        try {
            await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                prev
                    ? {
                          ...prev,
                          reportSettings: {
                              ...(prev.reportSettings || {}),
                              [key]: nextVal,
                          },
                      }
                    : prev
            );
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: campusId || null,
                action: "GRADING_SETTINGS_SAVE",
                label: `Toggle ${key}`,
                payload: { [key]: nextVal },
                token: session.token,
                snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
            });
            onToast(
                res?.syncedImmediately
                    ? "Report sheet policy updated."
                    : "Policy change saved offline & queued for sync."
            );
            if (res?.syncedImmediately) onReloadBootstrap();
        } catch (err: any) {
            setSettingsDraft((prev) => ({ ...prev, [key]: !nextVal }));
            onToast(err?.message || "Failed to save policy toggle.");
        } finally {
            setToggleBusyKey(null);
        }
    };

    const handleSaveMasthead = async (e: FormEvent) => {
        e.preventDefault();
        setMastheadSaving(true);
        const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
        try {
            const threshold = Math.min(
                100,
                Math.max(0, Number(settingsDraft.promotionThreshold || 0))
            );
            const patch = {
                reportSchoolName: settingsDraft.reportSchoolName.trim() || null,
                slogan: settingsDraft.slogan.trim() || null,
                address: settingsDraft.address.trim() || null,
                telephone: settingsDraft.telephone.trim() || null,
                email: settingsDraft.email.trim() || null,
                nextTermDate: settingsDraft.nextTermDate.trim() || null,
                promotionThreshold: threshold,
            };
            await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                prev
                    ? {
                          ...prev,
                          reportSettings: {
                              ...(prev.reportSettings || {}),
                              ...patch,
                          },
                      }
                    : prev
            );
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: campusId || null,
                action: "GRADING_SETTINGS_SAVE",
                label: "Save report masthead & promotion threshold",
                payload: patch,
                token: session.token,
                snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
            });
            onToast(
                res?.syncedImmediately
                    ? "Report sheet masthead & promotion threshold saved."
                    : "Masthead settings saved offline & queued for sync."
            );
            if (res?.syncedImmediately) onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to save report sheet info.");
        } finally {
            setMastheadSaving(false);
        }
    };

    return (
        <div className="space-y-5 text-xs">
            {/* Hero Banner */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold uppercase tracking-wider">
                        <Sliders className="w-3 h-3" /> Evaluation &amp; Identity Engine
                    </div>
                    <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
                        Grading Logic &amp; Report Sheet Info
                    </h2>
                    <p className="text-slate-500 max-w-2xl">
                        Configure school grading boundaries, WAEC/custom scales, active mock overrides, ranking &amp; publishing policies, promotion cut-offs, and your live report sheet masthead.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {onNavigateSection && (
                        <button
                            type="button"
                            onClick={() => onNavigateSection("report_sheets")}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Open Report Cards →
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => openCreateModal(0)}
                        className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                    >
                        <Plus className="w-3.5 h-3.5" /> Create Grading Scale
                    </button>
                </div>
            </div>

            {/* 4 Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Grading Scales</span>
                        <Layers className="w-4 h-4 text-primary" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {gradingSystems.length}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                        Default: {defaultScale?.name || "None configured"}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Publishing Policy</span>
                        <Award className="w-4 h-4 text-secondary" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {settingsDraft.showRanking ? "Ranked" : "Unranked"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                        {settingsDraft.autoPublish ? "Auto-publish enabled" : "Manual admin approval"}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Promotion Cut-Off</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {settingsDraft.promotionThreshold}%
                    </p>
                    <p className="text-[11px] text-slate-500">Annual 3rd-term minimum</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Masthead Fields</span>
                        <FileCheck className="w-4 h-4 text-primary" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {filledMetadataCount} / 5
                    </p>
                    <p className="text-[11px] text-slate-500">School report header profile</p>
                </div>
            </div>

            {/* Sub-tab Switcher */}
            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={() => setSubTab("GRADING")}
                    className={`px-4 py-2 rounded-xl font-bold border transition ${
                        subTab === "GRADING"
                            ? "bg-primary text-white border-primary"
                            : "bg-white dark:bg-[#090f24] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                >
                    Grading Logic ({gradingSystems.length})
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab("MASTHEAD")}
                    className={`px-4 py-2 rounded-xl font-bold border transition ${
                        subTab === "MASTHEAD"
                            ? "bg-primary text-white border-primary"
                            : "bg-white dark:bg-[#090f24] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                >
                    Report Sheet Info &amp; Policy
                </button>
            </div>

            {subTab === "GRADING" ? (
                <div className="space-y-5">
                    {/* Preset Starter Strip */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                            <Sparkles className="w-4 h-4 text-primary" />
                            <span className="font-bold">Quick Nigerian Scale Templates:</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {GRADING_SCALE_PRESETS.map((preset, idx) => (
                                <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => openCreateModal(idx)}
                                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary font-bold transition"
                                >
                                    + {preset.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Grading System Cards */}
                    {gradingSystems.length === 0 ? (
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center space-y-2 text-slate-500">
                            <p className="font-bold text-slate-700 dark:text-slate-200">
                                No grading scales configured yet.
                            </p>
                            <p>Use one of the quick presets above or create a custom scale.</p>
                        </div>
                    ) : (
                        <div className="grid md:grid-cols-2 gap-4">
                            {gradingSystems.map((gs) => {
                                const sortedRules = [...(gs.rules || [])].sort(
                                    (a: any, b: any) => Number(b.minScore) - Number(a.minScore)
                                );
                                return (
                                    <div
                                        key={gs.id}
                                        className={`rounded-2xl border bg-white dark:bg-[#090f24] p-4 space-y-3 shadow-sm ${
                                            gs.isDefault
                                                ? "border-primary/60 ring-1 ring-primary/20"
                                                : "border-slate-200 dark:border-slate-800"
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                                        {gs.name}
                                                    </h3>
                                                    {gs.isDefault && (
                                                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 text-[10px] font-extrabold">
                                                            DEFAULT
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-500">
                                                    {sortedRules.length} grade band
                                                    {sortedRules.length === 1 ? "" : "s"}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(gs)}
                                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                >
                                                    <Pencil className="w-3 h-3" /> Edit
                                                </button>
                                                {!gs.isDefault && (
                                                    <button
                                                        type="button"
                                                        disabled={defaultBusyId === gs.id}
                                                        onClick={() => void handleSetDefaultScale(gs)}
                                                        className="px-2.5 py-1.5 rounded-lg bg-primary text-white font-bold disabled:opacity-50"
                                                    >
                                                        {defaultBusyId === gs.id ? "..." : "Set Default"}
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteTarget({ id: gs.id, name: gs.name })
                                                    }
                                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                                                    title="Delete scale"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                                            {sortedRules.map((r: any, i: number) => (
                                                <div
                                                    key={r.id || i}
                                                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2 space-y-0.5"
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="font-black text-primary">
                                                            {r.grade}
                                                        </span>
                                                        <span className="text-[10px] font-bold text-slate-500">
                                                            {r.minScore}–{r.maxScore}%
                                                        </span>
                                                    </div>
                                                    <p className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                                                        {r.remark}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Mock Exam Grading Overrides */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                        <div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                Mock Exam Grading Overrides
                            </h3>
                            <p className="text-slate-500">
                                Optionally assign a dedicated grading scale (e.g. WAEC A1–F9) to any mock window in the active term.
                            </p>
                        </div>
                        {mockExams.length === 0 ? (
                            <p className="text-slate-500 py-2">
                                No mock exam windows found in the selected term. Create mocks under Academic Setup.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {mockExams.map((m) => (
                                    <div
                                        key={m.id}
                                        className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                                    >
                                        <div>
                                            <p className="font-bold text-slate-900 dark:text-slate-100">
                                                {m.name}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                Current:{" "}
                                                {m.gradingSystem?.name ||
                                                    `Inherit School Default (${defaultScale?.name || "System"})`}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {mockBusyId === m.id && (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                                            )}
                                            <select
                                                disabled={mockBusyId === m.id}
                                                value={m.gradingSystemId || ""}
                                                onChange={(e) =>
                                                    void handleMockOverrideChange(m.id, e.target.value)
                                                }
                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                            >
                                                <option value="">Inherit School Default</option>
                                                {gradingSystems.map((gs) => (
                                                    <option key={gs.id} value={gs.id}>
                                                        {gs.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="space-y-5">
                    {/* Live Top Masthead Preview */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                    Live Report Sheet Masthead Preview
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Updates in real time as you edit masthead fields below.
                                </p>
                            </div>
                            {onNavigateSection && (
                                <button
                                    type="button"
                                    onClick={() => onNavigateSection("settings")}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                    Change Logo →
                                </button>
                            )}
                        </div>
                        <div
                            className="rounded-xl border-2 bg-white text-slate-900 p-4 flex flex-wrap items-center justify-between gap-4"
                            style={{ borderColor: school?.themePrimary || "#1e3a5f" }}
                        >
                            <div className="flex items-center gap-3.5">
                                {logoUrl ? (
                                    <img
                                        src={logoUrl}
                                        alt={school?.name || "School Logo"}
                                        className="w-14 h-14 object-contain rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                                    />
                                ) : (
                                    <div
                                        className="w-14 h-14 rounded-lg text-white font-black text-base flex items-center justify-center shrink-0"
                                        style={{ backgroundColor: school?.themePrimary || "#1e3a5f" }}
                                    >
                                        {getInitials(
                                            settingsDraft.reportSchoolName || school?.name || "SCH"
                                        )}
                                    </div>
                                )}
                                <div className="space-y-0.5">
                                    <p
                                        className="text-base font-black uppercase"
                                        style={{ color: school?.themePrimary || "#1e3a5f" }}
                                    >
                                        {settingsDraft.reportSchoolName ||
                                            school?.name ||
                                            "Your School Name"}
                                    </p>
                                    {settingsDraft.slogan && (
                                        <p
                                            className="text-[11px] font-bold italic"
                                            style={{ color: school?.themeSecondary || "#8b6914" }}
                                        >
                                            &ldquo;{settingsDraft.slogan}&rdquo;
                                        </p>
                                    )}
                                    <p className="text-[11px] text-slate-600">
                                        {[
                                            settingsDraft.address || "School Address",
                                            settingsDraft.telephone,
                                            settingsDraft.email || school?.email,
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </p>
                                </div>
                            </div>
                            {settingsDraft.nextTermDate && (
                                <span
                                    className="px-3 py-1.5 rounded-lg text-white font-bold text-[11px]"
                                    style={{ backgroundColor: school?.themePrimary || "#1e3a5f" }}
                                >
                                    Next Term Begins: {settingsDraft.nextTermDate}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Immediate Policy Switches + Editable Form */}
                    <div className="grid lg:grid-cols-3 gap-4">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                    Result Policy Switches
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Saved immediately on toggle.
                                </p>
                            </div>
                            {(
                                [
                                    {
                                        key: "showRanking",
                                        title: "Show Class Ranking",
                                        desc: "Display ordinal class position on printed cards & student portal.",
                                    },
                                    {
                                        key: "principalComments",
                                        title: "Include Management Remarks",
                                        desc: "Attach Principal/Head comments & official signature overlays.",
                                    },
                                    {
                                        key: "autoPublish",
                                        title: "Auto-Publish Reports",
                                        desc: "Immediately unlock student reports once termly compilation completes.",
                                    },
                                ] as const
                            ).map((item) => {
                                const enabled = settingsDraft[item.key];
                                const busy = toggleBusyKey === item.key;
                                return (
                                    <div
                                        key={item.key}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-3"
                                    >
                                        <div className="space-y-0.5">
                                            <p className="font-bold text-slate-900 dark:text-slate-100">
                                                {item.title}
                                            </p>
                                            <p className="text-[11px] text-slate-500">{item.desc}</p>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => void handleImmediatePolicyToggle(item.key)}
                                            className={`px-3 py-1 rounded-full font-bold text-[11px] shrink-0 transition ${
                                                enabled
                                                    ? "bg-emerald-600 text-white"
                                                    : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                            }`}
                                        >
                                            {busy ? "..." : enabled ? "ON" : "OFF"}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>

                        <form
                            onSubmit={(e) => void handleSaveMasthead(e)}
                            className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3"
                        >
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                    Masthead Identity &amp; Promotion Threshold
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Appears on the header of every compiled report PDF and interactive portal card.
                                </p>
                            </div>

                            <div className="grid sm:grid-cols-2 gap-3">
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                        Report Header School Name
                                    </span>
                                    <input
                                        value={settingsDraft.reportSchoolName}
                                        onChange={(e) =>
                                            setSettingsDraft((p) => ({
                                                ...p,
                                                reportSchoolName: e.target.value,
                                            }))
                                        }
                                        placeholder={school?.name || "Official name on report cards"}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                        School Motto / Slogan
                                    </span>
                                    <input
                                        value={settingsDraft.slogan}
                                        onChange={(e) =>
                                            setSettingsDraft((p) => ({
                                                ...p,
                                                slogan: e.target.value,
                                            }))
                                        }
                                        placeholder="Knowledge, Integrity & Excellence"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                        Telephone Line
                                    </span>
                                    <input
                                        value={settingsDraft.telephone}
                                        onChange={(e) =>
                                            setSettingsDraft((p) => ({
                                                ...p,
                                                telephone: e.target.value,
                                            }))
                                        }
                                        placeholder="+234 800 000 0000"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                        Official Email
                                    </span>
                                    <input
                                        type="email"
                                        value={settingsDraft.email}
                                        onChange={(e) =>
                                            setSettingsDraft((p) => ({
                                                ...p,
                                                email: e.target.value,
                                            }))
                                        }
                                        placeholder="info@school.edu.ng"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                        Next Term Resumption Date
                                    </span>
                                    <input
                                        value={settingsDraft.nextTermDate}
                                        onChange={(e) =>
                                            setSettingsDraft((p) => ({
                                                ...p,
                                                nextTermDate: e.target.value,
                                            }))
                                        }
                                        placeholder="Monday, 15th September 2025"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                        3rd-Term Promotion Pass Threshold (%)
                                    </span>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={settingsDraft.promotionThreshold}
                                        onChange={(e) =>
                                            setSettingsDraft((p) => ({
                                                ...p,
                                                promotionThreshold: Number(e.target.value || 0),
                                            }))
                                        }
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                    />
                                </label>
                                <label className="sm:col-span-2 space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                        Campus / School Address
                                    </span>
                                    <input
                                        value={settingsDraft.address}
                                        onChange={(e) =>
                                            setSettingsDraft((p) => ({
                                                ...p,
                                                address: e.target.value,
                                            }))
                                        }
                                        placeholder="Plot 12, Independence Layout, Enugu"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    />
                                </label>
                            </div>

                            <div className="pt-2 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={mastheadSaving}
                                    className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    {mastheadSaving ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <Save className="w-3.5 h-3.5" />
                                    )}
                                    Save Masthead &amp; Threshold
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Create / Edit Grading Scale Modal */}
            {scaleModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => void handleSaveScale(e)}
                        className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl text-xs"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                    {scaleModal.mode === "create"
                                        ? "Create Grading Scale"
                                        : "Edit Grading Scale"}
                                </h4>
                                <p className="text-slate-500">
                                    Define inclusive percentage boundaries (0–100%) and corresponding remarks.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setScaleModal(null)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase text-slate-400">
                                Scale Name
                            </span>
                            <input
                                value={scaleModal.name}
                                onChange={(e) =>
                                    setScaleModal((prev) =>
                                        prev ? { ...prev, name: e.target.value } : prev
                                    )
                                }
                                placeholder="e.g. WAEC Senior Secondary (A1–F9)"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">
                                Load Preset:
                            </span>
                            {GRADING_SCALE_PRESETS.map((preset) => (
                                <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() =>
                                        setScaleModal((prev) =>
                                            prev
                                                ? {
                                                      ...prev,
                                                      name: prev.mode === "create" ? preset.name : prev.name,
                                                      rules: preset.rules.map((r) => ({ ...r })),
                                                  }
                                                : prev
                                        )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary font-bold"
                                >
                                    {preset.label}
                                </button>
                            ))}
                        </div>

                        <div className="space-y-2">
                            <div className="grid grid-cols-12 gap-2 text-[10px] font-extrabold uppercase text-slate-400 px-1">
                                <span className="col-span-2">Min %</span>
                                <span className="col-span-2">Max %</span>
                                <span className="col-span-2">Grade</span>
                                <span className="col-span-5">Remark</span>
                                <span className="col-span-1 text-right">Del</span>
                            </div>
                            {scaleModal.rules.map((rule, idx) => (
                                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={rule.minScore}
                                        onChange={(e) =>
                                            setScaleModal((prev) =>
                                                prev
                                                    ? {
                                                          ...prev,
                                                          rules: prev.rules.map((r, rIdx) =>
                                                              rIdx === idx
                                                                  ? { ...r, minScore: e.target.value }
                                                                  : r
                                                          ),
                                                      }
                                                    : prev
                                            )
                                        }
                                        className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                    />
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={rule.maxScore}
                                        onChange={(e) =>
                                            setScaleModal((prev) =>
                                                prev
                                                    ? {
                                                          ...prev,
                                                          rules: prev.rules.map((r, rIdx) =>
                                                              rIdx === idx
                                                                  ? { ...r, maxScore: e.target.value }
                                                                  : r
                                                          ),
                                                      }
                                                    : prev
                                            )
                                        }
                                        className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                    />
                                    <input
                                        value={rule.grade}
                                        onChange={(e) =>
                                            setScaleModal((prev) =>
                                                prev
                                                    ? {
                                                          ...prev,
                                                          rules: prev.rules.map((r, rIdx) =>
                                                              rIdx === idx
                                                                  ? { ...r, grade: e.target.value }
                                                                  : r
                                                          ),
                                                      }
                                                    : prev
                                            )
                                        }
                                        placeholder="A1"
                                        className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-black uppercase"
                                    />
                                    <input
                                        value={rule.remark}
                                        onChange={(e) =>
                                            setScaleModal((prev) =>
                                                prev
                                                    ? {
                                                          ...prev,
                                                          rules: prev.rules.map((r, rIdx) =>
                                                              rIdx === idx
                                                                  ? { ...r, remark: e.target.value }
                                                                  : r
                                                          ),
                                                      }
                                                    : prev
                                            )
                                        }
                                        placeholder="EXCELLENT"
                                        className="col-span-5 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold uppercase"
                                    />
                                    <button
                                        type="button"
                                        disabled={scaleModal.rules.length <= 1}
                                        onClick={() =>
                                            setScaleModal((prev) =>
                                                prev
                                                    ? {
                                                          ...prev,
                                                          rules: prev.rules.filter(
                                                              (_, rIdx) => rIdx !== idx
                                                          ),
                                                      }
                                                    : prev
                                            )
                                        }
                                        className="col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg justify-self-end disabled:opacity-40"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}

                            <button
                                type="button"
                                onClick={() =>
                                    setScaleModal((prev) =>
                                        prev
                                            ? {
                                                  ...prev,
                                                  rules: [
                                                      ...prev.rules,
                                                      { minScore: 0, maxScore: 39, grade: "", remark: "" },
                                                  ],
                                              }
                                            : prev
                                    )
                                }
                                className="px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 font-bold text-primary hover:bg-primary/5 inline-flex items-center gap-1"
                            >
                                <Plus className="w-3.5 h-3.5" /> Add Grade Band
                            </button>
                        </div>

                        {scaleError && (
                            <p className="text-rose-600 font-bold bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900">
                                {scaleError}
                            </p>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setScaleModal(null)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={scaleSaving}
                                className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                                {scaleSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Save Grading Scale
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <AdminConfirmRemoveModal
                open={Boolean(deleteTarget)}
                title="Delete Grading Scale"
                description={`Delete "${deleteTarget?.name || ""}"? Any mock exams referencing it will fall back to your school's default grading scale.`}
                confirmLabel="Delete Scale"
                loading={deleteBusy}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={() => void handleDeleteScale()}
            />
        </div>
    );
}

