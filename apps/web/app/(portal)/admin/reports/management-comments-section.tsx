"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import {
    getCommentCategories,
    createCommentCategory,
    toggleCommentCategory,
    deleteCommentCategory,
    createCommentTemplate,
    toggleCommentTemplate,
    deleteCommentTemplate,
    uploadSignature,
    removeSignature,
} from "@/app/actions/admin-comments";

const CATEGORY_PRESETS = [
    "Principal's Remark",
    "Head Teacher's Remark",
    "Vice Principal's Remark",
    "Director's Remark",
    "Guidance Counselor's Remark",
];

export function ManagementCommentsSection() {
    const [categories, setCategories] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [isAddCatOpen, setIsAddCatOpen] = useState(false);
    const [isAddTempOpen, setIsAddTempOpen] = useState(false);

    const [newCatName, setNewCatName] = useState("");
    const [newCommenterName, setNewCommenterName] = useState("");
    const [newTempContent, setNewTempContent] = useState("");
    const [selectedCatIdForTemp, setSelectedCatIdForTemp] = useState("");
    const [isCreating, setIsCreating] = useState(false);

    const [deleteAction, setDeleteAction] = useState<{
        type: "CATEGORY" | "TEMPLATE" | "SIGNATURE";
        id: string;
        label?: string;
    } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUploading, setIsUploading] = useState<string | null>(null);

    const fetchCategories = async () => {
        setIsLoading(true);
        const res = await getCommentCategories();
        if (res.success) {
            setCategories(res.categories);
        } else {
            toast.error(res.error || "Failed to load comment blocks.");
        }
        setIsLoading(false);
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleCreateCategory = async () => {
        if (!newCatName.trim())
            return toast.error("Signatory block title is required.");
        if (!newCommenterName.trim())
            return toast.error("Signatory full name is required.");

        setIsCreating(true);
        const res = await createCommentCategory(
            newCatName.trim(),
            newCommenterName.trim()
        );
        setIsCreating(false);

        if (res.success) {
            toast.success("Signatory comment block created.");
            setNewCatName("");
            setNewCommenterName("");
            setIsAddCatOpen(false);
            fetchCategories();
        } else {
            toast.error(res.error);
        }
    };

    const handleToggleCategory = async (id: string, current: boolean) => {
        const res = await toggleCommentCategory(id, !current);
        if (res.success) {
            setCategories((prev) =>
                prev.map((c) =>
                    c.id === id ? { ...c, isActive: !current } : c
                )
            );
            toast.success(
                !current
                    ? "Signatory block enabled on report sheets."
                    : "Signatory block hidden from report sheets."
            );
        } else {
            toast.error(res.error);
        }
    };

    const executeDelete = async () => {
        if (!deleteAction) return;
        setIsDeleting(true);
        try {
            if (deleteAction.type === "CATEGORY") {
                const res = await deleteCommentCategory(deleteAction.id);
                if (res.success) {
                    setCategories((prev) =>
                        prev.filter((c) => c.id !== deleteAction.id)
                    );
                    toast.success("Signatory block deleted.");
                } else toast.error(res.error);
            } else if (deleteAction.type === "TEMPLATE") {
                const res = await deleteCommentTemplate(deleteAction.id);
                if (res.success) {
                    fetchCategories();
                    toast.success("Remark template deleted.");
                } else toast.error(res.error);
            } else if (deleteAction.type === "SIGNATURE") {
                const res = await removeSignature(deleteAction.id);
                if (res.success) {
                    fetchCategories();
                    toast.success("Digital signature removed.");
                } else toast.error(res.error);
            }
        } catch {
            toast.error("Failed to complete delete operation.");
        } finally {
            setIsDeleting(false);
            setDeleteAction(null);
        }
    };

    const handleCreateTemplate = async () => {
        if (!newTempContent.trim())
            return toast.error("Remark text is required.");

        const wordCount = newTempContent
            .trim()
            .split(/\s+/)
            .filter(Boolean).length;
        if (wordCount > 20) {
            return toast.error("Remark cannot exceed 20 words.");
        }

        setIsCreating(true);
        const res = await createCommentTemplate(
            selectedCatIdForTemp,
            newTempContent.trim()
        );
        setIsCreating(false);

        if (res.success) {
            toast.success("Remark template added.");
            setNewTempContent("");
            setIsAddTempOpen(false);
            fetchCategories();
        } else {
            toast.error(res.error);
        }
    };

    const handleToggleTemplate = async (
        templateId: string,
        categoryId: string,
        current: boolean
    ) => {
        const res = await toggleCommentTemplate(
            templateId,
            categoryId,
            !current
        );
        if (res.success) {
            fetchCategories();
        } else {
            toast.error(res.error);
        }
    };

    const handleFileUpload = async (
        categoryId: string,
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        if (!e.target.files?.[0]) return;
        const file = e.target.files[0];

        if (file.type !== "image/png") {
            return toast.error("Signature file must be a transparent PNG image.");
        }
        if (file.size > 2 * 1024 * 1024) {
            return toast.error("Signature image exceeds the 2MB limit.");
        }

        setIsUploading(categoryId);
        const res = await uploadSignature(categoryId, file);
        if (res.success) {
            toast.success("Digital signature uploaded.");
            fetchCategories();
        } else {
            toast.error(res.error);
        }
        setIsUploading(null);
        e.target.value = "";
    };

    const usedWords = newTempContent
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0).length;
    const wordsRemaining = 20 - usedWords;

    return (
        <div className="space-y-5">
            {/* Section Header Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-base font-bold text-slate-900">
                        Management Signatory Blocks &amp; Remarks
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Configure Principal, Head Teacher, or Director remark blocks, attach transparent PNG signatures, and select active standardized remarks.
                    </p>
                </div>
                <Button
                    onClick={() => setIsAddCatOpen(true)}
                    className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
                >
                    + New Signatory Block
                </Button>
            </div>

            {isLoading ? (
                <div className="bg-white border border-slate-200 rounded-xl h-40 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading signatory blocks...
                </div>
            ) : categories.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900">
                            No Signatory Comment Blocks Configured
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                            Create a block such as &ldquo;Principal&apos;s Remark&rdquo; or &ldquo;Head Teacher&apos;s Remark&rdquo; to print official remarks and digital signatures on student report sheets.
                        </p>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsAddCatOpen(true)}
                        className="rounded-lg border-slate-200 text-xs font-semibold"
                    >
                        + Create First Signatory Block
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {categories.map((cat) => (
                        <div
                            key={cat.id}
                            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                        >
                            {/* Block Header */}
                            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-sm font-bold text-slate-900">
                                            {cat.name}
                                        </h3>
                                        <span
                                            className={cn(
                                                "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border",
                                                cat.isActive
                                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                            )}
                                        >
                                            {cat.isActive
                                                ? "Printed on Sheet"
                                                : "Disabled"}
                                        </span>
                                    </div>
                                    {cat.commenterName && (
                                        <p className="text-xs text-slate-500">
                                            Signatory:{" "}
                                            <strong className="text-slate-800">
                                                {cat.commenterName}
                                            </strong>
                                        </p>
                                    )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            handleToggleCategory(
                                                cat.id,
                                                cat.isActive
                                            )
                                        }
                                        className="h-8 px-3 rounded-lg border-slate-200 text-xs font-semibold text-slate-700"
                                    >
                                        {cat.isActive ? "Disable" : "Enable"}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setDeleteAction({
                                                type: "CATEGORY",
                                                id: cat.id,
                                                label: cat.name,
                                            })
                                        }
                                        className="h-8 px-2.5 rounded-lg border-slate-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                                    >
                                        Delete
                                    </Button>
                                </div>
                            </div>

                            {/* Block Body */}
                            <div className="p-5 space-y-5 flex-1">
                                {/* Digital Signature */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            Digital Signature (PNG, max 2MB)
                                        </span>
                                    </div>

                                    {cat.signatureUrl ? (
                                        <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="h-11 w-24 bg-white border border-slate-200 rounded-md bg-contain bg-no-repeat bg-center"
                                                    style={{
                                                        backgroundImage: `url(${cat.signatureUrl})`,
                                                    }}
                                                />
                                                <div>
                                                    <p className="text-xs font-bold text-slate-800">
                                                        Signature Attached
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        Renders automatically on PDF sheets
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <label className="cursor-pointer inline-flex items-center h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700">
                                                    Replace
                                                    <input
                                                        type="file"
                                                        accept="image/png"
                                                        className="hidden"
                                                        onChange={(e) =>
                                                            handleFileUpload(
                                                                cat.id,
                                                                e
                                                            )
                                                        }
                                                        disabled={
                                                            isUploading ===
                                                            cat.id
                                                        }
                                                    />
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteAction({
                                                            type: "SIGNATURE",
                                                            id: cat.id,
                                                            label: cat.name,
                                                        })
                                                    }
                                                    className="text-[11px] font-semibold text-rose-600 hover:underline px-1.5"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <label className="block cursor-pointer">
                                            <input
                                                type="file"
                                                accept="image/png"
                                                className="hidden"
                                                onChange={(e) =>
                                                    handleFileUpload(cat.id, e)
                                                }
                                                disabled={
                                                    isUploading === cat.id
                                                }
                                            />
                                            <div className="border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 transition-colors rounded-lg p-3.5 text-center text-xs font-semibold text-slate-600">
                                                {isUploading === cat.id ? (
                                                    <span className="inline-flex items-center gap-2">
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        Uploading PNG Signature...
                                                    </span>
                                                ) : (
                                                    "Click to upload transparent PNG signature"
                                                )}
                                            </div>
                                        </label>
                                    )}
                                </div>

                                {/* Remark Templates */}
                                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            Standardized Remark Templates ({cat.templates.length})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedCatIdForTemp(cat.id);
                                                setNewTempContent("");
                                                setIsAddTempOpen(true);
                                            }}
                                            className="text-xs font-semibold text-slate-900 hover:underline"
                                        >
                                            + Add Remark
                                        </button>
                                    </div>

                                    {cat.templates.length === 0 ? (
                                        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 text-center text-xs text-slate-500">
                                            No remark templates added yet. Click{" "}
                                            <strong>+ Add Remark</strong> to define one.
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            {cat.templates.map((temp: any) => (
                                                <div
                                                    key={temp.id}
                                                    className={cn(
                                                        "flex items-start gap-3 p-3 rounded-lg border transition-colors",
                                                        temp.isActive
                                                            ? "border-emerald-300 bg-emerald-50/40"
                                                            : "border-slate-200 bg-slate-50/50"
                                                    )}
                                                >
                                                    <input
                                                        type="radio"
                                                        checked={temp.isActive}
                                                        onChange={() =>
                                                            handleToggleTemplate(
                                                                temp.id,
                                                                cat.id,
                                                                temp.isActive
                                                            )
                                                        }
                                                        className="mt-0.5 w-4 h-4 cursor-pointer accent-emerald-700"
                                                    />
                                                    <div className="flex-1 min-w-0">
                                                        <p
                                                            className={cn(
                                                                "text-xs leading-relaxed",
                                                                temp.isActive
                                                                    ? "font-semibold text-slate-900"
                                                                    : "text-slate-600"
                                                            )}
                                                        >
                                                            &ldquo;{temp.content}&rdquo;
                                                        </p>
                                                        {temp.isActive && (
                                                            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                                                                Active Remark
                                                            </span>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDeleteAction({
                                                                type: "TEMPLATE",
                                                                id: temp.id,
                                                                label: temp.content,
                                                            })
                                                        }
                                                        className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 shrink-0"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Add Category Dialog */}
            <Dialog open={isAddCatOpen} onOpenChange={setIsAddCatOpen}>
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-slate-900">
                            New Signatory Comment Block
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1">
                            Define a signatory heading and the official name printed beneath the remark on student report sheets.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 pt-3">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-700 block">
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
                                            "px-2 py-0.5 rounded text-[11px] font-medium border transition-colors",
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
                            <label className="text-xs font-semibold text-slate-700 block">
                                Signatory Full Name
                            </label>
                            <Input
                                placeholder="e.g. Mrs. Adebisi Okonkwo"
                                value={newCommenterName}
                                onChange={(e) =>
                                    setNewCommenterName(e.target.value)
                                }
                                onKeyDown={(e) =>
                                    e.key === "Enter" && handleCreateCategory()
                                }
                                className="h-9 rounded-lg border-slate-200 text-sm"
                            />
                            <p className="text-[11px] text-slate-400">
                                Printed verbatim alongside the digital signature on report cards.
                            </p>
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
                                disabled={isCreating}
                                onClick={handleCreateCategory}
                                className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                            >
                                {isCreating && (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                )}
                                Create Block
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Add Template Dialog */}
            <Dialog open={isAddTempOpen} onOpenChange={setIsAddTempOpen}>
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-slate-900">
                            Add Standardized Remark
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1">
                            Compose a concise management remark (maximum 20 words) to ensure clean A4 report layout alignment.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 pt-3">
                        <Textarea
                            placeholder="e.g. An impressive academic performance this term. Keep up the dedication and exemplary conduct."
                            value={newTempContent}
                            onChange={(e) => setNewTempContent(e.target.value)}
                            className="resize-none h-24 rounded-lg border-slate-200 text-sm"
                        />
                        <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500">
                                Word count: <strong>{usedWords}</strong> / 20
                            </span>
                            <span
                                className={cn(
                                    "font-semibold",
                                    wordsRemaining < 0
                                        ? "text-rose-600"
                                        : "text-emerald-700"
                                )}
                            >
                                {wordsRemaining >= 0
                                    ? `${wordsRemaining} words remaining`
                                    : `${Math.abs(wordsRemaining)} over limit`}
                            </span>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsAddTempOpen(false)}
                                className="rounded-lg border-slate-200 text-xs font-semibold"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={handleCreateTemplate}
                                disabled={isCreating || wordsRemaining < 0}
                                className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                            >
                                {isCreating && (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                )}
                                Save Remark
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={!!deleteAction}
                onOpenChange={(open) =>
                    !open && !isDeleting && setDeleteAction(null)
                }
            >
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-slate-900">
                            Confirm Removal
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1 leading-relaxed">
                            {deleteAction?.type === "CATEGORY" &&
                                `Permanently delete "${deleteAction.label}" and all of its remark templates? This action cannot be undone.`}
                            {deleteAction?.type === "TEMPLATE" &&
                                "Permanently delete this remark template? This action cannot be undone."}
                            {deleteAction?.type === "SIGNATURE" &&
                                `Remove the attached PNG signature from "${deleteAction.label}"?`}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex items-center justify-end gap-2.5 pt-4">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeleteAction(null)}
                            disabled={isDeleting}
                            className="rounded-lg border-slate-200 text-xs font-semibold"
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={executeDelete}
                            disabled={isDeleting}
                            className="rounded-lg text-xs font-semibold"
                        >
                            {isDeleting && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                            )}
                            Delete
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
