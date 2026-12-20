"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
    countWords,
    MAX_COMMENT_WORDS,
    normalizePercentageRange,
    pickRandomCommentContentForStudent,
    type CommentCategoryWithTemplates,
    type CommentTemplateCandidate,
} from "@/lib/management-comments";
import {
    formatRangeLabel,
    groupTemplatesByRange,
    type RangePoolGroup,
} from "@/lib/management-comment-groups";
import {
    createCommentCategory,
    createCommentTemplatesBatch,
    deleteCommentCategory,
    deleteCommentTemplate,
    getCommentCategories,
    removeSignature,
    reshuffleCommentCategory,
    toggleCommentCategory,
    toggleCommentTemplate,
    updateCommentRangeGroup,
    updateCommentTemplate,
    uploadSignature,
} from "@/app/actions/admin-comments";
import { optimizeClientImageFile } from "@/lib/client-image-optimizer";

const CATEGORY_PRESETS = [
    "Principal's Remark",
    "Head Teacher's Remark",
    "Vice Principal's Remark",
    "Director's Remark",
    "Guidance Counselor's Remark",
];

const RANGE_PRESETS: Array<{ label: string; min: string; max: string }> = [
    { label: "90–99%", min: "90", max: "99" },
    { label: "80–89%", min: "80", max: "89" },
    { label: "70–79%", min: "70", max: "79" },
    { label: "60–69%", min: "60", max: "69" },
    { label: "50–59%", min: "50", max: "59" },
    { label: "0–49%", min: "0", max: "49" },
    { label: "General Fallback", min: "", max: "" },
];

const QUICK_TEST_SCORES = [95, 85, 74, 63, 45];

interface ManagementCommentsSectionProps {
    initialCategories?: CommentCategoryWithTemplates[];
    principalCommentsEnabled?: boolean;
}

export function ManagementCommentsSection({
    initialCategories = [],
    principalCommentsEnabled = true,
}: ManagementCommentsSectionProps) {
    const [categories, setCategories] =
        useState<CommentCategoryWithTemplates[]>(initialCategories);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Add Signatory Block Modal
    const [isAddCatOpen, setIsAddCatOpen] = useState(false);
    const [newCatName, setNewCatName] = useState("");
    const [newCommenterName, setNewCommenterName] = useState("");
    const [isCreatingCat, setIsCreatingCat] = useState(false);

    // Add Range & Batch Comments Modal
    const [batchCategoryId, setBatchCategoryId] = useState<string | null>(null);
    const [batchMinPct, setBatchMinPct] = useState("90");
    const [batchMaxPct, setBatchMaxPct] = useState("99");
    const [batchRemarks, setBatchRemarks] = useState<string[]>(["", ""]);
    const [isSavingBatch, setIsSavingBatch] = useState(false);

    // Edit Range Group Modal
    const [editRangeTarget, setEditRangeTarget] = useState<{
        categoryId: string;
        oldMin: number | null;
        oldMax: number | null;
    } | null>(null);
    const [editRangeMin, setEditRangeMin] = useState("");
    const [editRangeMax, setEditRangeMax] = useState("");
    const [isSavingRange, setIsSavingRange] = useState(false);

    // Edit Single Template Modal
    const [editTemplateTarget, setEditTemplateTarget] =
        useState<CommentTemplateCandidate | null>(null);
    const [editTplContent, setEditTplContent] = useState("");
    const [editTplMin, setEditTplMin] = useState("");
    const [editTplMax, setEditTplMax] = useState("");
    const [isSavingTemplate, setIsSavingTemplate] = useState(false);

    // Delete & Upload States
    const [deleteAction, setDeleteAction] = useState<{
        type: "CATEGORY" | "TEMPLATE" | "SIGNATURE";
        id: string;
        label?: string;
    } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUploading, setIsUploading] = useState<string | null>(null);
    const [reshufflingId, setReshufflingId] = useState<string | null>(null);

    // Interactive Score Simulator
    const [simScore, setSimScore] = useState("94");
    const [simStudentIndex, setSimStudentIndex] = useState(1);

    const fetchCategories = async () => {
        setIsRefreshing(true);
        const res = await getCommentCategories();
        if (res.success && Array.isArray(res.categories)) {
            setCategories(res.categories);
        } else if (res.error) {
            toast.error(res.error || "Failed to load comment blocks.");
        }
        setIsRefreshing(false);
    };

    const handleCreateCategory = async () => {
        if (!newCatName.trim()) {
            return toast.error("Signatory block title is required.");
        }
        if (!newCommenterName.trim()) {
            return toast.error("Signatory full name is required.");
        }

        setIsCreatingCat(true);
        const res = await createCommentCategory(
            newCatName.trim(),
            newCommenterName.trim()
        );
        setIsCreatingCat(false);

        if (res.success) {
            toast.success("Signatory comment block created.");
            setNewCatName("");
            setNewCommenterName("");
            setIsAddCatOpen(false);
            await fetchCategories();
        } else {
            toast.error(res.error || "Failed to create signatory block.");
        }
    };

    const handleToggleCategory = async (id: string, current: boolean) => {
        const res = await toggleCommentCategory(id, !current);
        if (res.success) {
            toast.success(
                !current
                    ? "Signatory block enabled on report sheets."
                    : "Signatory block paused."
            );
            await fetchCategories();
        } else {
            toast.error(res.error || "Failed to update signatory status.");
        }
    };

    const handleReshuffle = async (cat: CommentCategoryWithTemplates) => {
        setReshufflingId(cat.id);
        const res = await reshuffleCommentCategory(cat.id);
        setReshufflingId(null);

        if (res.success) {
            toast.success(
                `Reshuffled randomized assignments for ${cat.name} (Seed #${res.randomSeed}).`
            );
            await fetchCategories();
        } else {
            toast.error(res.error || "Failed to reshuffle category pool.");
        }
    };

    const openBatchDialog = (
        categoryId: string,
        presetMin: string = "90",
        presetMax: string = "99"
    ) => {
        setBatchCategoryId(categoryId);
        setBatchMinPct(presetMin);
        setBatchMaxPct(presetMax);
        setBatchRemarks(["", ""]);
    };

    const handleSaveBatch = async () => {
        if (!batchCategoryId) return;

        const rangeCheck = normalizePercentageRange(batchMinPct, batchMaxPct);
        if (!rangeCheck.ok) {
            return toast.error(rangeCheck.error);
        }

        const nonEmpty = batchRemarks.map((r) => r.trim()).filter(Boolean);
        if (nonEmpty.length === 0) {
            return toast.error("Enter at least one remark template.");
        }

        for (let i = 0; i < nonEmpty.length; i++) {
            const wc = countWords(nonEmpty[i]!);
            if (wc > MAX_COMMENT_WORDS) {
                return toast.error(
                    `Remark #${i + 1} exceeds ${MAX_COMMENT_WORDS} words (${wc} words).`
                );
            }
        }

        setIsSavingBatch(true);
        const res = await createCommentTemplatesBatch(batchCategoryId, {
            minPercentage: rangeCheck.minPercentage,
            maxPercentage: rangeCheck.maxPercentage,
            contents: nonEmpty,
        });
        setIsSavingBatch(false);

        if (res.success) {
            toast.success(
                `Added ${nonEmpty.length} remark${nonEmpty.length > 1 ? "s" : ""} to ${formatRangeLabel(
                    rangeCheck.minPercentage,
                    rangeCheck.maxPercentage
                )}.`
            );
            setBatchCategoryId(null);
            await fetchCategories();
        } else {
            toast.error(res.error || "Failed to add comment templates.");
        }
    };

    const handleToggleTemplate = async (
        tplId: string,
        categoryId: string,
        current: boolean
    ) => {
        const res = await toggleCommentTemplate(tplId, categoryId, !current);
        if (res.success) {
            toast.success(
                !current
                    ? "Remark included in active random pool."
                    : "Remark paused from random pool."
            );
            await fetchCategories();
        } else {
            toast.error(res.error || "Failed to toggle remark status.");
        }
    };

    const openEditRangeModal = (categoryId: string, group: RangePoolGroup) => {
        setEditRangeTarget({
            categoryId,
            oldMin: group.minPercentage,
            oldMax: group.maxPercentage,
        });
        setEditRangeMin(
            group.minPercentage === null ? "" : String(group.minPercentage)
        );
        setEditRangeMax(
            group.maxPercentage === null ? "" : String(group.maxPercentage)
        );
    };

    const handleSaveRangeGroup = async () => {
        if (!editRangeTarget) return;

        const nextRange = normalizePercentageRange(editRangeMin, editRangeMax);
        if (!nextRange.ok) {
            return toast.error(nextRange.error);
        }

        setIsSavingRange(true);
        const res = await updateCommentRangeGroup(editRangeTarget.categoryId, {
            oldMinPercentage: editRangeTarget.oldMin,
            oldMaxPercentage: editRangeTarget.oldMax,
            newMinPercentage: nextRange.minPercentage,
            newMaxPercentage: nextRange.maxPercentage,
        });
        setIsSavingRange(false);

        if (res.success) {
            toast.success("Percentage band updated for all remarks in this group.");
            setEditRangeTarget(null);
            await fetchCategories();
        } else {
            toast.error(res.error || "Failed to update percentage band.");
        }
    };

    const openEditTemplateModal = (tpl: CommentTemplateCandidate) => {
        setEditTemplateTarget(tpl);
        setEditTplContent(tpl.content);
        setEditTplMin(
            tpl.minPercentage === null || tpl.minPercentage === undefined
                ? ""
                : String(tpl.minPercentage)
        );
        setEditTplMax(
            tpl.maxPercentage === null || tpl.maxPercentage === undefined
                ? ""
                : String(tpl.maxPercentage)
        );
    };

    const handleSaveSingleTemplate = async () => {
        if (!editTemplateTarget) return;

        const wc = countWords(editTplContent);
        if (!editTplContent.trim()) {
            return toast.error("Remark text cannot be empty.");
        }
        if (wc > MAX_COMMENT_WORDS) {
            return toast.error(
                `Comment cannot exceed ${MAX_COMMENT_WORDS} words (currently ${wc}).`
            );
        }

        const nextRange = normalizePercentageRange(editTplMin, editTplMax);
        if (!nextRange.ok) {
            return toast.error(nextRange.error);
        }

        setIsSavingTemplate(true);
        const res = await updateCommentTemplate(editTemplateTarget.id, {
            content: editTplContent.trim(),
            minPercentage: nextRange.minPercentage,
            maxPercentage: nextRange.maxPercentage,
        });
        setIsSavingTemplate(false);

        if (res.success) {
            toast.success("Remark template updated.");
            setEditTemplateTarget(null);
            await fetchCategories();
        } else {
            toast.error(res.error || "Failed to update remark template.");
        }
    };

    const executeDelete = async () => {
        if (!deleteAction) return;
        setIsDeleting(true);

        if (deleteAction.type === "CATEGORY") {
            const res = await deleteCommentCategory(deleteAction.id);
            if (res.success) {
                toast.success("Signatory block deleted.");
                await fetchCategories();
            } else {
                toast.error(res.error || "Failed to delete signatory block.");
            }
        } else if (deleteAction.type === "TEMPLATE") {
            const res = await deleteCommentTemplate(deleteAction.id);
            if (res.success) {
                toast.success("Remark deleted.");
                await fetchCategories();
            } else {
                toast.error(res.error || "Failed to delete remark.");
            }
        } else if (deleteAction.type === "SIGNATURE") {
            const res = await removeSignature(deleteAction.id);
            if (res.success) {
                toast.success("Digital signature removed.");
                await fetchCategories();
            } else {
                toast.error(res.error || "Failed to remove signature.");
            }
        }

        setIsDeleting(false);
        setDeleteAction(null);
    };

    const handleSignatureUpload = async (
        catId: string,
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(catId);
        try {
            const optimized = await optimizeClientImageFile(file, "signature");
            const res = await uploadSignature(catId, optimized.file);
            if (res.success) {
                toast.success("Digital signature uploaded.");
                await fetchCategories();
            } else {
                toast.error(res.error || "Signature upload failed.");
            }
        } catch (err: any) {
            toast.error(err?.message || "Could not process signature image.");
        } finally {
            setIsUploading(null);
            e.target.value = "";
        }
    };

    const numericSimScore = Number.isFinite(Number(simScore))
        ? Math.min(100, Math.max(0, Number(simScore)))
        : 0;
    const activeCategories = categories.filter((c) => c.isActive);

    return (
        <div className="space-y-6">
            {/* Section Action Header */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                            Signatory Blocks &amp; Percentage-Range Pools
                        </h2>
                        {isRefreshing && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Syncing
                            </span>
                        )}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                        Assign multiple standardized remarks to each student score band (for example,{" "}
                        <span className="font-bold text-slate-800">90%–99%</span>). When a band holds two or more active comments, report sheets randomly assign one per student consistently across previews and PDF exports.
                    </p>
                </div>

                <Button
                    type="button"
                    onClick={() => setIsAddCatOpen(true)}
                    className="bg-primary hover:bg-primary/90 text-white rounded-xl h-10 px-4 text-xs font-bold shadow-sm shrink-0"
                >
                    <Plus className="w-4 h-4 mr-1.5" />
                    New Signatory Block
                </Button>
            </div>

            {!principalCommentsEnabled && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-semibold text-amber-900">
                    <span>
                        Note: &ldquo;Include Management Comments&rdquo; is currently turned OFF in Report Sheet Info settings, so management remarks will remain hidden on generated report sheets until re-enabled.
                    </span>
                </div>
            )}

            {/* Interactive Random Assignment Simulator */}
            {categories.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-extrabold text-slate-900">
                                    Percentage-Range Assignment Preview
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Test how a student&apos;s overall percentage picks randomly from the active pool and stays stable per student.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1">
                                <span className="text-[11px] font-bold text-slate-500 uppercase">
                                    Score %
                                </span>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    value={simScore}
                                    onChange={(e) => setSimScore(e.target.value)}
                                    className="w-20 h-7 bg-white border-slate-200 text-xs font-bold tabular-nums"
                                />
                            </div>
                            <div className="flex items-center gap-1">
                                {QUICK_TEST_SCORES.map((val) => (
                                    <button
                                        key={val}
                                        type="button"
                                        onClick={() => setSimScore(String(val))}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors",
                                            Math.abs(numericSimScore - val) < 0.05
                                                ? "bg-slate-900 text-white border-slate-900"
                                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                        )}
                                    >
                                        {val}%
                                    </button>
                                ))}
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setSimStudentIndex((prev) => prev + 1)}
                                className="h-8 rounded-xl border-slate-200 text-xs font-bold"
                            >
                                <Shuffle className="w-3.5 h-3.5 mr-1.5" />
                                Sample Student #{simStudentIndex}
                            </Button>
                        </div>
                    </div>

                    {activeCategories.length === 0 ? (
                        <p className="text-xs text-slate-500 italic bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                            No active signatory blocks enabled on report sheets yet.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                                        className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex flex-col gap-1"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                                                {cat.name}
                                            </span>
                                            <span className="text-[11px] font-semibold text-slate-500">
                                                Student #{simStudentIndex} · {numericSimScore}%
                                            </span>
                                        </div>
                                        <p className="text-xs sm:text-sm font-medium italic text-slate-800">
                                            {resolved
                                                ? `“${resolved}”`
                                                : "No active remark matches this score band (and no General Fallback set)."}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Empty State vs Category Cards Grid */}
            {categories.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
                    <h3 className="text-base font-bold text-slate-900">
                        No Signatory Blocks Defined
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                        Create a Principal, Head Teacher, or Director signatory block, upload their transparent PNG signature, and add percentage-range randomized remarks.
                    </p>
                    <Button
                        type="button"
                        onClick={() => setIsAddCatOpen(true)}
                        className="mt-4 bg-primary hover:bg-primary/90 text-white rounded-xl h-9 px-4 text-xs font-bold"
                    >
                        + Create Signatory Block
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    {categories.map((cat) => {
                        const rangeGroups = groupTemplatesByRange(cat.templates || []);

                        return (
                            <div
                                key={cat.id}
                                className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden"
                            >
                                {/* Category Header */}
                                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-base font-extrabold text-slate-900 truncate">
                                                {cat.name}
                                            </h3>
                                            <span
                                                className={cn(
                                                    "px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border",
                                                    cat.isActive
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : "bg-slate-100 text-slate-500 border-slate-200"
                                                )}
                                            >
                                                {cat.isActive ? "Printed On Sheet" : "Paused"}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            Signatory:{" "}
                                            <span className="font-bold text-slate-800">
                                                {cat.commenterName || "Not set"}
                                            </span>
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={reshufflingId === cat.id}
                                            onClick={() => handleReshuffle(cat)}
                                            title="Re-randomize which comment each student receives from the active pools"
                                            className="h-8 px-2.5 text-xs font-semibold rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50"
                                        >
                                            {reshufflingId === cat.id ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                                            ) : (
                                                <Shuffle className="w-3.5 h-3.5 mr-1 text-primary" />
                                            )}
                                            Reshuffle
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                handleToggleCategory(cat.id, cat.isActive)
                                            }
                                            className="h-8 px-3 text-xs font-semibold rounded-lg border-slate-200"
                                        >
                                            {cat.isActive ? "Disable" : "Enable"}
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                setDeleteAction({
                                                    type: "CATEGORY",
                                                    id: cat.id,
                                                    label: cat.name,
                                                })
                                            }
                                            className="h-8 px-2.5 text-xs font-semibold rounded-lg border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                                        >
                                            Delete
                                        </Button>
                                    </div>
                                </div>

                                <div className="p-5 space-y-5 flex-1 flex flex-col">
                                    {/* Digital Signature */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                Digital Signature (PNG, Max 2MB)
                                            </span>
                                            {cat.signatureUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteAction({
                                                            type: "SIGNATURE",
                                                            id: cat.id,
                                                            label: cat.name,
                                                        })
                                                    }
                                                    className="text-xs font-semibold text-rose-600 hover:underline"
                                                >
                                                    Remove
                                                </button>
                                            )}
                                        </div>

                                        {cat.signatureUrl ? (
                                            <div className="h-16 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center px-4">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={cat.signatureUrl}
                                                    alt="Signatory signature"
                                                    className="max-h-12 max-w-[180px] object-contain"
                                                />
                                            </div>
                                        ) : (
                                            <label className="h-16 border border-dashed border-slate-300 rounded-xl flex items-center justify-center gap-2 cursor-pointer bg-slate-50/70 hover:bg-slate-100/70 transition-colors px-4">
                                                {isUploading === cat.id ? (
                                                    <span className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        Uploading PNG...
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-2 text-xs text-slate-600 font-semibold">
                                                        <Upload className="w-3.5 h-3.5 text-slate-400" />
                                                        Click to upload transparent PNG signature
                                                    </span>
                                                )}
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    disabled={isUploading === cat.id}
                                                    onChange={(e) =>
                                                        handleSignatureUpload(cat.id, e)
                                                    }
                                                />
                                            </label>
                                        )}
                                    </div>

                                    {/* Percentage-Range Comment Pools */}
                                    <div className="space-y-3 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                Score Range Pools ({cat.templates?.length || 0} remarks)
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => openBatchDialog(cat.id)}
                                                className="inline-flex items-center gap-1 text-xs font-extrabold text-primary hover:underline"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                Add Range &amp; Comments
                                            </button>
                                        </div>

                                        {rangeGroups.length === 0 ? (
                                            <div className="p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center space-y-2">
                                                <p className="text-xs text-slate-500">
                                                    No percentage ranges or remarks added yet.
                                                </p>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => openBatchDialog(cat.id)}
                                                    className="h-8 rounded-lg text-xs font-bold border-slate-200"
                                                >
                                                    + Add First Score Range (e.g. 90–99%)
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                {rangeGroups.map((group) => (
                                                    <div
                                                        key={group.key}
                                                        className={cn(
                                                            "rounded-xl border p-3.5 space-y-2.5",
                                                            group.isFallback
                                                                ? "bg-slate-50/70 border-slate-200"
                                                                : "bg-primary/[0.02] border-slate-200"
                                                        )}
                                                    >
                                                        {/* Group Header */}
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span
                                                                    className={cn(
                                                                        "px-2.5 py-0.5 rounded-md text-xs font-extrabold border tabular-nums",
                                                                        group.isFallback
                                                                            ? "bg-slate-200/70 text-slate-700 border-slate-300"
                                                                            : "bg-primary/10 text-primary border-primary/20"
                                                                    )}
                                                                >
                                                                    {group.label}
                                                                </span>
                                                                <span
                                                                    className={cn(
                                                                        "text-[11px] font-bold px-2 py-0.5 rounded-md",
                                                                        group.activeCount > 0
                                                                            ? "bg-emerald-50 text-emerald-700"
                                                                            : "bg-amber-50 text-amber-700"
                                                                    )}
                                                                >
                                                                    {group.activeCount > 1
                                                                        ? `${group.activeCount} active · random pool`
                                                                        : group.activeCount === 1
                                                                        ? "1 active"
                                                                        : "0 active (paused)"}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openBatchDialog(
                                                                            cat.id,
                                                                            group.minPercentage === null
                                                                                ? ""
                                                                                : String(group.minPercentage),
                                                                            group.maxPercentage === null
                                                                                ? ""
                                                                                : String(group.maxPercentage)
                                                                        )
                                                                    }
                                                                    className="text-[11px] font-bold text-primary hover:underline"
                                                                >
                                                                    + Add Remark
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openEditRangeModal(
                                                                            cat.id,
                                                                            group
                                                                        )
                                                                    }
                                                                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-900"
                                                                >
                                                                    Edit Range
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {/* Remarks inside this range */}
                                                        <div className="space-y-1.5">
                                                            {group.templates.map((tpl) => {
                                                                const wc = countWords(tpl.content);
                                                                return (
                                                                    <div
                                                                        key={tpl.id}
                                                                        className={cn(
                                                                            "rounded-lg border px-3 py-2 flex items-start justify-between gap-2.5 transition-colors bg-white",
                                                                            tpl.isActive
                                                                                ? "border-emerald-300"
                                                                                : "border-slate-200 opacity-75"
                                                                        )}
                                                                    >
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleToggleTemplate(
                                                                                    tpl.id,
                                                                                    cat.id,
                                                                                    tpl.isActive
                                                                                )
                                                                            }
                                                                            className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                                                                            title={
                                                                                tpl.isActive
                                                                                    ? "Included in random pool — click to pause"
                                                                                    : "Paused — click to include in random pool"
                                                                            }
                                                                        >
                                                                            {tpl.isActive ? (
                                                                                <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                                                                            ) : (
                                                                                <PauseCircle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                                                                            )}
                                                                            <div className="min-w-0 flex-1">
                                                                                <p className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                                                                                    &ldquo;{tpl.content}&rdquo;
                                                                                </p>
                                                                                <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                                                                                    {wc}/{MAX_COMMENT_WORDS} words ·{" "}
                                                                                    {tpl.isActive
                                                                                        ? "Active in random pool"
                                                                                        : "Paused"}
                                                                                </p>
                                                                            </div>
                                                                        </button>

                                                                        <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    openEditTemplateModal(
                                                                                        tpl
                                                                                    )
                                                                                }
                                                                                className="p-1 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100"
                                                                                title="Edit remark or move to another score band"
                                                                            >
                                                                                <Pencil className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    setDeleteAction({
                                                                                        type: "TEMPLATE",
                                                                                        id: tpl.id,
                                                                                        label: tpl.content,
                                                                                    })
                                                                                }
                                                                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                                                                title="Delete remark"
                                                                            >
                                                                                <Trash2 className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Add Signatory Block Dialog */}
            <Dialog open={isAddCatOpen} onOpenChange={setIsAddCatOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-extrabold text-slate-900">
                            New Signatory Comment Block
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1">
                            Define a signatory role heading and official name printed on student report cards.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 block">
                                Block Heading
                            </label>
                            <Input
                                placeholder="e.g. Principal's Remark"
                                value={newCatName}
                                onChange={(e) => setNewCatName(e.target.value)}
                                className="h-9 rounded-lg border-slate-200 text-sm"
                            />
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {CATEGORY_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setNewCatName(preset)}
                                        className={cn(
                                            "px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors",
                                            newCatName === preset
                                                ? "bg-slate-900 text-white border-slate-900"
                                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                        )}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 block">
                                Signatory Full Name
                            </label>
                            <Input
                                placeholder="e.g. Mrs. Lasisi Kafilat Adesola"
                                value={newCommenterName}
                                onChange={(e) => setNewCommenterName(e.target.value)}
                                onKeyDown={(e) =>
                                    e.key === "Enter" && handleCreateCategory()
                                }
                                className="h-9 rounded-lg border-slate-200 text-sm"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsAddCatOpen(false)}
                                className="rounded-lg border-slate-200 text-xs font-semibold"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                disabled={isCreatingCat}
                                onClick={handleCreateCategory}
                                className="bg-primary hover:bg-primary/90 text-white rounded-lg text-xs font-bold px-4"
                            >
                                {isCreatingCat ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                ) : null}
                                Create Block
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Batch Add Percentage Range & Multiple Remarks Dialog */}
            <Dialog
                open={Boolean(batchCategoryId)}
                onOpenChange={(open) => {
                    if (!open) setBatchCategoryId(null);
                }}
            >
                <DialogContent className="sm:max-w-lg rounded-2xl border border-slate-200 bg-white p-6 max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-base font-extrabold text-slate-900">
                            Add Percentage Band &amp; Comment Pool
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1">
                            Add two or more remarks for the same percentage band so students in that band receive a randomized remark on their report sheet.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 pt-2">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-700 block">
                                Quick Score Band Presets
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {RANGE_PRESETS.map((preset) => {
                                    const isSelected =
                                        batchMinPct === preset.min &&
                                        batchMaxPct === preset.max;
                                    return (
                                        <button
                                            key={preset.label}
                                            type="button"
                                            onClick={() => {
                                                setBatchMinPct(preset.min);
                                                setBatchMaxPct(preset.max);
                                            }}
                                            className={cn(
                                                "px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors",
                                                isSelected
                                                    ? "bg-primary text-white border-primary"
                                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                            )}
                                        >
                                            {preset.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                                    Min Percentage (%)
                                </label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    placeholder="Blank = Fallback"
                                    value={batchMinPct}
                                    onChange={(e) => setBatchMinPct(e.target.value)}
                                    className="h-9 rounded-lg border-slate-200 text-sm font-bold tabular-nums"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                                    Max Percentage (%)
                                </label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    placeholder="Blank = Fallback"
                                    value={batchMaxPct}
                                    onChange={(e) => setBatchMaxPct(e.target.value)}
                                    className="h-9 rounded-lg border-slate-200 text-sm font-bold tabular-nums"
                                />
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-700">
                                    Remark Variations (Max {MAX_COMMENT_WORDS} words each)
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setBatchRemarks((prev) => [...prev, ""])}
                                    className="text-xs font-bold text-primary hover:underline"
                                >
                                    + Add Another Remark
                                </button>
                            </div>

                            {batchRemarks.map((remark, idx) => {
                                const wc = countWords(remark);
                                const overLimit = wc > MAX_COMMENT_WORDS;
                                return (
                                    <div key={idx} className="space-y-1">
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="font-bold text-slate-500">
                                                Remark Option #{idx + 1}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={cn(
                                                        "font-bold tabular-nums",
                                                        overLimit
                                                            ? "text-rose-600"
                                                            : "text-slate-400"
                                                    )}
                                                >
                                                    {wc} / {MAX_COMMENT_WORDS} words
                                                </span>
                                                {batchRemarks.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setBatchRemarks((prev) =>
                                                                prev.filter((_, i) => i !== idx)
                                                            )
                                                        }
                                                        className="text-rose-600 font-semibold hover:underline"
                                                    >
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <Textarea
                                            rows={2}
                                            placeholder="e.g. Outstanding academic excellence! Keep shining brightly."
                                            value={remark}
                                            onChange={(e) =>
                                                setBatchRemarks((prev) =>
                                                    prev.map((item, i) =>
                                                        i === idx ? e.target.value : item
                                                    )
                                                )
                                            }
                                            className={cn(
                                                "rounded-lg border-slate-200 text-sm resize-none",
                                                overLimit && "border-rose-400 focus-visible:ring-rose-400"
                                            )}
                                        />
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setBatchCategoryId(null)}
                                className="rounded-lg border-slate-200 text-xs font-semibold"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                disabled={isSavingBatch}
                                onClick={handleSaveBatch}
                                className="bg-primary hover:bg-primary/90 text-white rounded-lg text-xs font-bold px-4"
                            >
                                {isSavingBatch ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                ) : null}
                                Save to Range Pool
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Edit Percentage Range Group Dialog */}
            <Dialog
                open={Boolean(editRangeTarget)}
                onOpenChange={(open) => {
                    if (!open) setEditRangeTarget(null);
                }}
            >
                <DialogContent className="sm:max-w-sm rounded-2xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-extrabold text-slate-900">
                            Edit Percentage Band
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1">
                            Update the score range for all remarks grouped inside this band, or leave both blank for General Fallback.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                                    Min %
                                </label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    value={editRangeMin}
                                    onChange={(e) => setEditRangeMin(e.target.value)}
                                    className="h-9 rounded-lg border-slate-200 text-sm font-bold"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                                    Max %
                                </label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    value={editRangeMax}
                                    onChange={(e) => setEditRangeMax(e.target.value)}
                                    className="h-9 rounded-lg border-slate-200 text-sm font-bold"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setEditRangeTarget(null)}
                                className="rounded-lg border-slate-200 text-xs font-semibold"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                disabled={isSavingRange}
                                onClick={handleSaveRangeGroup}
                                className="bg-primary hover:bg-primary/90 text-white rounded-lg text-xs font-bold px-4"
                            >
                                {isSavingRange ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                ) : null}
                                Update Band
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Edit Single Remark Template Dialog */}
            <Dialog
                open={Boolean(editTemplateTarget)}
                onOpenChange={(open) => {
                    if (!open) setEditTemplateTarget(null);
                }}
            >
                <DialogContent className="sm:max-w-md rounded-2xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-extrabold text-slate-900">
                            Edit Remark Template
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1">
                            Update the remark wording or reassign it to a different percentage band.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                                    Min %
                                </label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    placeholder="Fallback"
                                    value={editTplMin}
                                    onChange={(e) => setEditTplMin(e.target.value)}
                                    className="h-9 rounded-lg border-slate-200 text-sm font-bold"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase text-slate-500 block">
                                    Max %
                                </label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    placeholder="Fallback"
                                    value={editTplMax}
                                    onChange={(e) => setEditTplMax(e.target.value)}
                                    className="h-9 rounded-lg border-slate-200 text-sm font-bold"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-slate-700">Remark Text</span>
                                <span
                                    className={cn(
                                        "font-bold tabular-nums",
                                        countWords(editTplContent) > MAX_COMMENT_WORDS
                                            ? "text-rose-600"
                                            : "text-slate-400"
                                    )}
                                >
                                    {countWords(editTplContent)} / {MAX_COMMENT_WORDS} words
                                </span>
                            </div>
                            <Textarea
                                rows={3}
                                value={editTplContent}
                                onChange={(e) => setEditTplContent(e.target.value)}
                                className="rounded-lg border-slate-200 text-sm resize-none"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setEditTemplateTarget(null)}
                                className="rounded-lg border-slate-200 text-xs font-semibold"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                disabled={isSavingTemplate}
                                onClick={handleSaveSingleTemplate}
                                className="bg-primary hover:bg-primary/90 text-white rounded-lg text-xs font-bold px-4"
                            >
                                {isSavingTemplate ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                ) : null}
                                Save Changes
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={Boolean(deleteAction)}
                onOpenChange={(open) => {
                    if (!open) setDeleteAction(null);
                }}
            >
                <DialogContent className="sm:max-w-sm rounded-2xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-extrabold text-slate-900">
                            Confirm Removal
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-600 pt-1">
                            {deleteAction?.type === "CATEGORY" &&
                                `Delete signatory block "${deleteAction.label}" and all its comment templates?`}
                            {deleteAction?.type === "TEMPLATE" &&
                                `Delete remark "${deleteAction.label}" from this range pool?`}
                            {deleteAction?.type === "SIGNATURE" &&
                                `Remove the uploaded signature image from "${deleteAction.label}"?`}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex items-center justify-end gap-2 pt-3">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDeleteAction(null)}
                            className="rounded-lg border-slate-200 text-xs font-semibold"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            disabled={isDeleting}
                            onClick={executeDelete}
                            className="bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold px-4"
                        >
                            {isDeleting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                            ) : null}
                            Confirm Delete
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
