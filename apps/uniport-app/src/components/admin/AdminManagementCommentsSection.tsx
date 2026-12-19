import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    Loader2,
    PauseCircle,
    Pencil,
    Plus,
    Shuffle,
    Sparkles,
    Trash2,
    Upload,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { executeAdminMutationWithOffline } from "../../lib/adminOfflineSync";
import { portalFetchWithVault } from "../../lib/portalApi";
import { subscribeVaultKey, subscribeVaultReconcile } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { OfflineColdNotice, SectionSkeleton } from "../shared/SectionSkeleton";
import {
    countWords,
    MAX_COMMENT_WORDS,
    normalizePercentageRange,
    pickRandomCommentContentForStudent,
    type CommentCategoryWithTemplates,
    type CommentTemplateCandidate,
} from "../../../../web/lib/management-comments";
import {
    formatRangeLabel,
    groupTemplatesByRange,
    type RangePoolGroup,
} from "../../../../web/lib/management-comment-groups";

const CATEGORY_PRESETS = [
    "Principal's Remark",
    "Head Teacher's Remark",
    "Vice Principal's Remark",
    "Director's Remark",
    "Guidance Counselor's Remark",
];

const RANGE_PRESETS = [
    { label: "90–99%", min: "90", max: "99" },
    { label: "80–89%", min: "80", max: "89" },
    { label: "70–79%", min: "70", max: "79" },
    { label: "60–69%", min: "60", max: "69" },
    { label: "50–59%", min: "50", max: "59" },
    { label: "0–49%", min: "0", max: "49" },
    { label: "Fallback", min: "", max: "" },
];

const QUICK_SCORES = [95, 85, 74, 63, 45];

interface AdminManagementCommentsSectionProps {
    session: PortalSessionState;
    campusId?: string;
    principalCommentsEnabled?: boolean;
    onToast: (msg: string) => void;
}

export function AdminManagementCommentsSection({
    session,
    campusId,
    principalCommentsEnabled = true,
    onToast,
}: AdminManagementCommentsSectionProps) {
    const [categories, setCategories] = useState<CommentCategoryWithTemplates[]>([]);
    const [loading, setLoading] = useState(true);
    const [catName, setCatName] = useState("");
    const [commenterName, setCommenterName] = useState("");

    // Batch range & comments composer
    const [composerCatId, setComposerCatId] = useState<string | null>(null);
    const [minPct, setMinPct] = useState("90");
    const [maxPct, setMaxPct] = useState("99");
    const [remarkDrafts, setRemarkDrafts] = useState<string[]>(["", ""]);
    const [savingBatch, setSavingBatch] = useState(false);

    // Edit range band
    const [editRange, setEditRange] = useState<{
        categoryId: string;
        oldMin: number | null;
        oldMax: number | null;
        newMin: string;
        newMax: string;
    } | null>(null);

    // Edit single template
    const [editTpl, setEditTpl] = useState<{
        id: string;
        content: string;
        minPct: string;
        maxPct: string;
    } | null>(null);

    // Delete confirm target (avoids native confirm in WebView)
    const [confirmDelete, setConfirmDelete] = useState<{
        type: "CATEGORY" | "TEMPLATE" | "SIGNATURE";
        id: string;
        label: string;
    } | null>(null);

    // Interactive Score Simulator
    const [simScore, setSimScore] = useState("94");
    const [simStudentIndex, setSimStudentIndex] = useState(1);

    const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;

    const postAdmin = (payload: Record<string, any>) =>
        executeAdminMutationWithOffline({
            session,
            campusId,
            payload,
        });

    const loadComments = useCallback(async () => {
        if (categories.length === 0) setLoading(true);
        try {
            const res = await portalFetchWithVault<{ categories: CommentCategoryWithTemplates[] }>(
                adminScope,
                "comments",
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "comments", campusId }),
                { token: session.token, campusId },
                (fresh) => setCategories(fresh?.categories || [])
            );
            setCategories(res?.data?.categories || []);
        } catch (err: any) {
            if (categories.length === 0 && (typeof navigator === "undefined" || navigator.onLine !== false)) {
                onToast(err?.message || "Failed to load management comments.");
            }
        } finally {
            setLoading(false);
        }
    }, [adminScope, campusId, categories.length, onToast, session.token]);

    useEffect(() => {
        void loadComments();
    }, [loadComments]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(adminScope, "comments", (entry) => {
            if (entry?.data?.categories) setCategories(entry.data.categories);
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadComments();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [adminScope, loadComments]);

    const openComposer = (categoryId: string, presetMin = "90", presetMax = "99") => {
        setComposerCatId(categoryId);
        setMinPct(presetMin);
        setMaxPct(presetMax);
        setRemarkDrafts(["", ""]);
    };

    const handleSaveBatch = async () => {
        if (!composerCatId) return;
        const range = normalizePercentageRange(minPct, maxPct);
        if (!range.ok) {
            onToast(range.error);
            return;
        }
        const nonEmpty = remarkDrafts.map((r) => r.trim()).filter(Boolean);
        if (!nonEmpty.length) {
            onToast("Enter at least one remark template.");
            return;
        }
        for (let i = 0; i < nonEmpty.length; i++) {
            const wc = countWords(nonEmpty[i]!);
            if (wc > MAX_COMMENT_WORDS) {
                onToast(`Remark #${i + 1} exceeds ${MAX_COMMENT_WORDS} words (${wc} words).`);
                return;
            }
        }
        setSavingBatch(true);
        try {
            await postAdmin({
                action: "CREATE_COMMENT_TEMPLATE",
                categoryId: composerCatId,
                minPercentage: range.minPercentage,
                maxPercentage: range.maxPercentage,
                contents: nonEmpty,
                isActive: true,
            });
            onToast(`Added ${nonEmpty.length} remark${nonEmpty.length > 1 ? "s" : ""} to ${formatRangeLabel(range.minPercentage, range.maxPercentage)}.`);
            setComposerCatId(null);
            await loadComments();
        } catch (err: any) {
            onToast(err?.message || "Failed to save remarks.");
        } finally {
            setSavingBatch(false);
        }
    };

    const executeDelete = async () => {
        if (!confirmDelete) return;
        try {
            if (confirmDelete.type === "CATEGORY") {
                await postAdmin({ action: "DELETE_COMMENT_CATEGORY", categoryId: confirmDelete.id });
                onToast("Signatory block deleted.");
            } else if (confirmDelete.type === "TEMPLATE") {
                await postAdmin({ action: "DELETE_COMMENT_TEMPLATE", templateId: confirmDelete.id });
                onToast("Remark deleted.");
            } else {
                await postAdmin({ action: "REMOVE_SIGNATURE", categoryId: confirmDelete.id });
                onToast("Signature removed.");
            }
            setConfirmDelete(null);
            await loadComments();
        } catch (err: any) {
            onToast(err?.message || "Delete failed.");
        }
    };

    const numericSimScore = Number.isFinite(Number(simScore))
        ? Math.min(100, Math.max(0, Number(simScore)))
        : 0;
    const activeCategories = categories.filter((c) => c.isActive);
    const allTemplates = categories.flatMap((c) => c.templates || []);
    const activeTemplatesCount = allTemplates.filter((t) => t.isActive).length;
    const distinctBandsCount = new Set(
        allTemplates.map((t) =>
            t.minPercentage !== null &&
                t.minPercentage !== undefined &&
                t.maxPercentage !== null &&
                t.maxPercentage !== undefined
                ? `${t.minPercentage}-${t.maxPercentage}`
                : "fallback"
        )
    ).size;

    return (
        <div className="space-y-4 text-xs">
            {/* Hero Banner */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold uppercase tracking-wider">
                            Grades &amp; Reports
                        </span>
                        <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${principalCommentsEnabled
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                        >
                            {principalCommentsEnabled
                                ? "Enabled on Report Sheets"
                                : "Hidden in Grading Logic"}
                        </span>
                    </div>
                    <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
                        Management Comments &amp; Signatories
                    </h2>
                    <p className="text-slate-500 max-w-2xl">
                        Configure Principal, Head Teacher, or Director remarks grouped by percentage bands with automatic per-student randomization.
                    </p>
                </div>
            </div>

            {/* 4-Card KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                        Signatory Blocks
                    </span>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {categories.length}
                    </p>
                    <p className="text-[11px] text-primary font-semibold">
                        {activeCategories.length} active on report sheets
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-600">
                        Active Pool Remarks
                    </span>
                    <p className="text-2xl font-black text-emerald-700">{activeTemplatesCount}</p>
                    <p className="text-[11px] text-slate-500">
                        Out of {allTemplates.length} saved templates
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-indigo-600">
                        Configured Score Bands
                    </span>
                    <p className="text-2xl font-black text-indigo-700">{distinctBandsCount}</p>
                    <p className="text-[11px] text-slate-500">Percentage bands &amp; fallbacks</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-violet-600">
                        Report Display Mode
                    </span>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {principalCommentsEnabled ? "Shown" : "Hidden"}
                    </p>
                    <p className="text-[11px] text-slate-500">Controlled by Grading Logic</p>
                </div>
            </div>

            {/* Add Signatory Form */}
            <form
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (!catName.trim()) return;
                    try {
                        await postAdmin({
                            action: "CREATE_COMMENT_CATEGORY",
                            name: catName.trim(),
                            commenterName: commenterName.trim(),
                        });
                        setCatName("");
                        setCommenterName("");
                        onToast("Signatory block added.");
                        await loadComments();
                    } catch (err: any) {
                        onToast(err?.message || "Failed to create signatory block.");
                    }
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3"
            >
                <div className="flex flex-wrap gap-2">
                    <input
                        required
                        placeholder="Category (e.g. Principal's Remark)"
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                        placeholder="Signer Full Name (e.g. Mrs. Lasisi Kafilat Adesola)"
                        value={commenterName}
                        onChange={(e) => setCommenterName(e.target.value)}
                        className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1"
                    >
                        <Plus className="w-3.5 h-3.5" /> Add Signatory
                    </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {CATEGORY_PRESETS.map((preset) => (
                        <button
                            key={preset}
                            type="button"
                            onClick={() => setCatName(preset)}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${catName === preset
                                    ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900"
                                    : "bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                }`}
                        >
                            {preset}
                        </button>
                    ))}
                </div>
            </form>

            {!principalCommentsEnabled && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-amber-900 dark:text-amber-200 font-semibold">
                    &ldquo;Include Management Comments&rdquo; is disabled in Grading &amp; Preferences; management remarks are hidden on report cards until re-enabled.
                </div>
            )}

            {/* Percentage-Range Assignment Preview */}
            {categories.length > 0 && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-primary" />
                            <div>
                                <h4 className="font-extrabold text-sm">Percentage-Range Assignment Preview</h4>
                                <p className="text-[11px] text-slate-500">
                                    Pools with 2+ active comments assign randomly per student and remain consistent across Web, PDF, and UniPort.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <input
                                type="number"
                                min={0}
                                max={100}
                                step={0.1}
                                value={simScore}
                                onChange={(e) => setSimScore(e.target.value)}
                                className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                            />
                            {QUICK_SCORES.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setSimScore(String(s))}
                                    className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${Math.abs(numericSimScore - s) < 0.05
                                            ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900"
                                            : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                                        }`}
                                >
                                    {s}%
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setSimStudentIndex((p) => p + 1)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                            >
                                <Shuffle className="w-3 h-3" /> Student #{simStudentIndex}
                            </button>
                        </div>
                    </div>

                    {activeCategories.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {activeCategories.slice(0, 2).map((cat) => {
                                const resolved = pickRandomCommentContentForStudent({
                                    category: cat,
                                    percentage: numericSimScore,
                                    studentId: `preview-student-${simStudentIndex}`,
                                    termId: "preview-term",
                                    sessionId: "preview-session",
                                });
                                return (
                                    <div
                                        key={cat.id}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                                    >
                                        <div className="text-[10px] font-extrabold uppercase text-primary">
                                            {cat.name} · {numericSimScore}%
                                        </div>
                                        <div className="italic mt-0.5 text-slate-800 dark:text-slate-200">
                                            {resolved ? `“${resolved}”` : "No active remark matches this score band."}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Inline Delete Confirmation */}
            {confirmDelete && (
                <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-rose-800 dark:text-rose-200">
                        Confirm remove: {confirmDelete.label}?
                    </span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={executeDelete}
                            className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
                        >
                            Confirm Delete
                        </button>
                    </div>
                </div>
            )}

            {loading && categories.length === 0 ? (
                <SectionSkeleton variant="directory" label="Loading Management Comments" />
            ) : categories.length === 0 && typeof navigator !== "undefined" && !navigator.onLine ? (
                <OfflineColdNotice
                    title="Management Comments Not Cached Offline Yet"
                    onRetry={() => void loadComments()}
                    isOnline={false}
                />
            ) : (
                categories.map((cat) => {
                    const rangeGroups: RangePoolGroup[] = groupTemplatesByRange(cat.templates || []);
                    const isComposingHere = composerCatId === cat.id;

                    return (
                        <div
                            key={cat.id}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3"
                        >
                            {/* Category Header */}
                            <div className="flex items-center justify-between flex-wrap gap-2">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h4 className="text-sm font-black">{cat.name}</h4>
                                        <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${cat.isActive
                                                    ? "bg-emerald-100 text-emerald-700"
                                                    : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                                                }`}
                                        >
                                            {cat.isActive ? "Printed On Sheet" : "Paused"}
                                        </span>
                                    </div>
                                    <p className="text-slate-500">
                                        Signatory: {cat.commenterName || "No signer name set"}
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            try {
                                                const res = await postAdmin({
                                                    action: "RESHUFFLE_COMMENT_CATEGORY",
                                                    categoryId: cat.id,
                                                });
                                                onToast(`Reshuffled assignments for ${cat.name} (Seed #${res?.randomSeed ?? ""}).`);
                                                await loadComments();
                                            } catch (err: any) {
                                                onToast(err?.message || "Failed to reshuffle.");
                                            }
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                    >
                                        <Shuffle className="w-3 h-3 text-primary" /> Reshuffle
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await postAdmin({
                                                action: "TOGGLE_COMMENT_CATEGORY",
                                                categoryId: cat.id,
                                                isActive: !cat.isActive,
                                            });
                                            await loadComments();
                                        }}
                                        className={`px-3 py-1 rounded-lg font-bold ${cat.isActive
                                                ? "bg-emerald-100 text-emerald-700"
                                                : "bg-slate-100 dark:bg-slate-800"
                                            }`}
                                    >
                                        {cat.isActive ? "Active" : "Inactive"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setConfirmDelete({
                                                type: "CATEGORY",
                                                id: cat.id,
                                                label: cat.name,
                                            })
                                        }
                                        className="p-1 text-rose-600"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Signature Preview / Upload */}
                            <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                                {cat.signatureUrl ? (
                                    <div className="flex items-center gap-3 flex-1">
                                        <img
                                            src={cat.signatureUrl}
                                            alt="Signature"
                                            className="h-10 max-w-[140px] object-contain"
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setConfirmDelete({
                                                    type: "SIGNATURE",
                                                    id: cat.id,
                                                    label: `${cat.name} signature`,
                                                })
                                            }
                                            className="text-rose-600 font-bold underline"
                                        >
                                            Remove PNG
                                        </button>
                                    </div>
                                ) : (
                                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                                        <Upload className="w-3.5 h-3.5" />
                                        Upload Transparent PNG Signature (max 2MB)
                                        <input
                                            type="file"
                                            accept="image/png"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (!f) return;
                                                if (f.type !== "image/png") {
                                                    onToast("Signature must be a PNG file.");
                                                    return;
                                                }
                                                if (f.size > 2 * 1024 * 1024) {
                                                    onToast("Signature size cannot exceed 2MB.");
                                                    return;
                                                }
                                                const reader = new FileReader();
                                                reader.onloadend = async () => {
                                                    if (typeof reader.result === "string") {
                                                        await postAdmin({
                                                            action: "UPLOAD_SIGNATURE",
                                                            categoryId: cat.id,
                                                            signatureBase64: reader.result,
                                                        });
                                                        onToast("Signature saved.");
                                                        await loadComments();
                                                    }
                                                };
                                                reader.readAsDataURL(f);
                                            }}
                                        />
                                    </label>
                                )}

                                <button
                                    type="button"
                                    onClick={() => openComposer(cat.id)}
                                    className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1 ml-auto"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Add Range &amp; Comments
                                </button>
                            </div>

                            {/* Batch Range Composer */}
                            {isComposingHere && (
                                <div className="rounded-xl border border-primary/30 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="font-extrabold text-primary">
                                            Add Score Range Pool for {cat.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setComposerCatId(null)}
                                            className="text-slate-500 font-bold"
                                        >
                                            Close
                                        </button>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                        {RANGE_PRESETS.map((p) => (
                                            <button
                                                key={p.label}
                                                type="button"
                                                onClick={() => {
                                                    setMinPct(p.min);
                                                    setMaxPct(p.max);
                                                }}
                                                className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${minPct === p.min && maxPct === p.max
                                                        ? "bg-primary text-white border-primary"
                                                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                                                    }`}
                                            >
                                                {p.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            step={0.1}
                                            placeholder="Min % (blank = fallback)"
                                            value={minPct}
                                            onChange={(e) => setMinPct(e.target.value)}
                                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                                        />
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            step={0.1}
                                            placeholder="Max % (blank = fallback)"
                                            value={maxPct}
                                            onChange={(e) => setMaxPct(e.target.value)}
                                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                                        />
                                    </div>

                                    {remarkDrafts.map((draft, idx) => {
                                        const wc = countWords(draft);
                                        return (
                                            <div key={idx} className="flex items-start gap-2">
                                                <div className="flex-1">
                                                    <input
                                                        placeholder={`Remark #${idx + 1} (max ${MAX_COMMENT_WORDS} words)...`}
                                                        value={draft}
                                                        onChange={(e) =>
                                                            setRemarkDrafts((prev) =>
                                                                prev.map((item, i) =>
                                                                    i === idx ? e.target.value : item
                                                                )
                                                            )
                                                        }
                                                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                                    />
                                                    <span
                                                        className={`text-[10px] font-bold ${wc > MAX_COMMENT_WORDS
                                                                ? "text-rose-600"
                                                                : "text-slate-400"
                                                            }`}
                                                    >
                                                        {wc}/{MAX_COMMENT_WORDS} words
                                                    </span>
                                                </div>
                                                {remarkDrafts.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setRemarkDrafts((prev) =>
                                                                prev.filter((_, i) => i !== idx)
                                                            )
                                                        }
                                                        className="px-2 py-1.5 text-rose-600 font-bold"
                                                    >
                                                        ×
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}

                                    <div className="flex items-center justify-between pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setRemarkDrafts((prev) => [...prev, ""])}
                                            className="text-primary font-extrabold underline"
                                        >
                                            + Add Another Remark Option
                                        </button>
                                        <button
                                            type="button"
                                            disabled={savingBatch}
                                            onClick={handleSaveBatch}
                                            className="px-4 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1"
                                        >
                                            {savingBatch && <Loader2 className="w-3 h-3 animate-spin" />}
                                            Save to Range Pool
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Range Groups */}
                            <div className="space-y-2.5">
                                {rangeGroups.map((group) => (
                                    <div
                                        key={group.key}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 space-y-2"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-extrabold">
                                                    {group.label}
                                                </span>
                                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                                    {group.activeCount > 1
                                                        ? `${group.activeCount} active · random pool`
                                                        : `${group.activeCount} active`}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openComposer(
                                                            cat.id,
                                                            group.minPercentage === null
                                                                ? ""
                                                                : String(group.minPercentage),
                                                            group.maxPercentage === null
                                                                ? ""
                                                                : String(group.maxPercentage)
                                                        )
                                                    }
                                                    className="font-bold text-primary underline"
                                                >
                                                    + Add Remark
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setEditRange({
                                                            categoryId: cat.id,
                                                            oldMin: group.minPercentage,
                                                            oldMax: group.maxPercentage,
                                                            newMin:
                                                                group.minPercentage === null
                                                                    ? ""
                                                                    : String(group.minPercentage),
                                                            newMax:
                                                                group.maxPercentage === null
                                                                    ? ""
                                                                    : String(group.maxPercentage),
                                                        })
                                                    }
                                                    className="font-bold text-slate-500 underline"
                                                >
                                                    Edit Band
                                                </button>
                                            </div>
                                        </div>

                                        {/* Inline Band Editor */}
                                        {editRange &&
                                            editRange.categoryId === cat.id &&
                                            editRange.oldMin === group.minPercentage &&
                                            editRange.oldMax === group.maxPercentage && (
                                                <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                                                    <input
                                                        type="number"
                                                        step={0.1}
                                                        min={0}
                                                        max={100}
                                                        placeholder="Min %"
                                                        value={editRange.newMin}
                                                        onChange={(e) =>
                                                            setEditRange({
                                                                ...editRange,
                                                                newMin: e.target.value,
                                                            })
                                                        }
                                                        className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700"
                                                    />
                                                    <input
                                                        type="number"
                                                        step={0.1}
                                                        min={0}
                                                        max={100}
                                                        placeholder="Max %"
                                                        value={editRange.newMax}
                                                        onChange={(e) =>
                                                            setEditRange({
                                                                ...editRange,
                                                                newMax: e.target.value,
                                                            })
                                                        }
                                                        className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            const next = normalizePercentageRange(
                                                                editRange.newMin,
                                                                editRange.newMax
                                                            );
                                                            if (!next.ok) {
                                                                onToast(next.error);
                                                                return;
                                                            }
                                                            await postAdmin({
                                                                action: "UPDATE_COMMENT_RANGE_GROUP",
                                                                categoryId: editRange.categoryId,
                                                                oldMinPercentage: editRange.oldMin,
                                                                oldMaxPercentage: editRange.oldMax,
                                                                newMinPercentage: next.minPercentage,
                                                                newMaxPercentage: next.maxPercentage,
                                                            });
                                                            setEditRange(null);
                                                            onToast("Score band updated.");
                                                            await loadComments();
                                                        }}
                                                        className="px-2.5 py-1 rounded bg-primary text-white font-bold"
                                                    >
                                                        Save Band
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditRange(null)}
                                                        className="px-2 py-1 text-slate-500 font-bold"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            )}

                                        {/* Remarks inside this band */}
                                        <div className="space-y-1.5">
                                            {group.templates.map((t: CommentTemplateCandidate) => {
                                                const isEditingThis = editTpl?.id === t.id;
                                                return (
                                                    <div
                                                        key={t.id}
                                                        className={`rounded-lg border px-2.5 py-2 bg-white dark:bg-slate-900 ${t.isActive
                                                                ? "border-emerald-300 dark:border-emerald-700"
                                                                : "border-slate-200 dark:border-slate-700 opacity-75"
                                                            }`}
                                                    >
                                                        {isEditingThis ? (
                                                            <div className="space-y-2">
                                                                <div className="flex flex-wrap gap-2">
                                                                    <input
                                                                        type="number"
                                                                        step={0.1}
                                                                        min={0}
                                                                        max={100}
                                                                        placeholder="Min %"
                                                                        value={editTpl.minPct}
                                                                        onChange={(e) =>
                                                                            setEditTpl({
                                                                                ...editTpl,
                                                                                minPct: e.target.value,
                                                                            })
                                                                        }
                                                                        className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700"
                                                                    />
                                                                    <input
                                                                        type="number"
                                                                        step={0.1}
                                                                        min={0}
                                                                        max={100}
                                                                        placeholder="Max %"
                                                                        value={editTpl.maxPct}
                                                                        onChange={(e) =>
                                                                            setEditTpl({
                                                                                ...editTpl,
                                                                                maxPct: e.target.value,
                                                                            })
                                                                        }
                                                                        className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700"
                                                                    />
                                                                </div>
                                                                <input
                                                                    value={editTpl.content}
                                                                    onChange={(e) =>
                                                                        setEditTpl({
                                                                            ...editTpl,
                                                                            content: e.target.value,
                                                                        })
                                                                    }
                                                                    className="w-full px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700"
                                                                />
                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={async () => {
                                                                            const range = normalizePercentageRange(
                                                                                editTpl.minPct,
                                                                                editTpl.maxPct
                                                                            );
                                                                            if (!range.ok) {
                                                                                onToast(range.error);
                                                                                return;
                                                                            }
                                                                            const wc = countWords(editTpl.content);
                                                                            if (!editTpl.content.trim() || wc > MAX_COMMENT_WORDS) {
                                                                                onToast(`Remark must be 1–${MAX_COMMENT_WORDS} words.`);
                                                                                return;
                                                                            }
                                                                            await postAdmin({
                                                                                action: "UPDATE_COMMENT_TEMPLATE",
                                                                                templateId: editTpl.id,
                                                                                content: editTpl.content.trim(),
                                                                                minPercentage: range.minPercentage,
                                                                                maxPercentage: range.maxPercentage,
                                                                            });
                                                                            setEditTpl(null);
                                                                            onToast("Remark updated.");
                                                                            await loadComments();
                                                                        }}
                                                                        className="px-2.5 py-1 rounded bg-primary text-white font-bold"
                                                                    >
                                                                        Save
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setEditTpl(null)}
                                                                        className="px-2 py-1 text-slate-500 font-bold"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-start justify-between gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        await postAdmin({
                                                                            action: "TOGGLE_COMMENT_TEMPLATE",
                                                                            templateId: t.id,
                                                                            categoryId: cat.id,
                                                                            isActive: !t.isActive,
                                                                        });
                                                                        await loadComments();
                                                                    }}
                                                                    className="flex items-start gap-2 text-left flex-1"
                                                                >
                                                                    {t.isActive ? (
                                                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                                                                    ) : (
                                                                        <PauseCircle className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                                                                    )}
                                                                    <span>
                                                                        <span className="font-semibold">
                                                                            &ldquo;{t.content}&rdquo;
                                                                        </span>
                                                                        <span className="block text-[10px] text-slate-400">
                                                                            {countWords(t.content)}/{MAX_COMMENT_WORDS} words ·{" "}
                                                                            {t.isActive ? "Active in pool" : "Paused"}
                                                                        </span>
                                                                    </span>
                                                                </button>

                                                                <div className="flex items-center gap-1 shrink-0">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setEditTpl({
                                                                                id: t.id,
                                                                                content: t.content,
                                                                                minPct:
                                                                                    t.minPercentage === null ||
                                                                                        t.minPercentage === undefined
                                                                                        ? ""
                                                                                        : String(t.minPercentage),
                                                                                maxPct:
                                                                                    t.maxPercentage === null ||
                                                                                        t.maxPercentage === undefined
                                                                                        ? ""
                                                                                        : String(t.maxPercentage),
                                                                            })
                                                                        }
                                                                        className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                                                                    >
                                                                        <Pencil className="w-3 h-3" />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setConfirmDelete({
                                                                                type: "TEMPLATE",
                                                                                id: t.id,
                                                                                label: t.content,
                                                                            })
                                                                        }
                                                                        className="p-1 text-rose-600"
                                                                    >
                                                                        <Trash2 className="w-3 h-3" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })
            )}
        </div>
    );
}

