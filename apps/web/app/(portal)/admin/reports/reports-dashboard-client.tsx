"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { updateMockGradingSystem } from "@/app/actions/admin-academics";
import { ManagementCommentsSection } from "./management-comments-section";
import { ReportSheetInfoSection } from "./report-sheet-info-section";
import { cn } from "@/lib/utils";

interface GradingRule {
    id?: string;
    minScore: number | string;
    maxScore: number | string;
    grade: string;
    remark: string;
}

interface GradingSystem {
    id: string;
    name: string;
    isDefault: boolean;
    rules: GradingRule[];
}

interface ReportsDashboardClientProps {
    classes: any[];
    activeSession: any;
    gradingSystems: any[];
    reportSettings: any;
    school: any;
}

const emptyRule = (): GradingRule => ({
    minScore: "",
    maxScore: "",
    grade: "",
    remark: "",
});

const SCALE_PRESETS: { label: string; name: string; rules: GradingRule[] }[] = [
    {
        label: "Standard 6-Point (A–F)",
        name: "Standard 6-Point Grading Scale",
        rules: [
            { minScore: 70, maxScore: 100, grade: "A", remark: "EXCELLENT" },
            { minScore: 60, maxScore: 69, grade: "B", remark: "VERY GOOD" },
            { minScore: 50, maxScore: 59, grade: "C", remark: "CREDIT" },
            { minScore: 45, maxScore: 49, grade: "D", remark: "PASS" },
            { minScore: 40, maxScore: 44, grade: "E", remark: "FAIR" },
            { minScore: 0, maxScore: 39, grade: "F", remark: "FAIL" },
        ],
    },
    {
        label: "WAEC 9-Point (A1–F9)",
        name: "WAEC Senior Secondary Scale (A1–F9)",
        rules: [
            { minScore: 75, maxScore: 100, grade: "A1", remark: "EXCELLENT" },
            { minScore: 70, maxScore: 74, grade: "B2", remark: "VERY GOOD" },
            { minScore: 65, maxScore: 69, grade: "B3", remark: "GOOD" },
            { minScore: 60, maxScore: 64, grade: "C4", remark: "CREDIT" },
            { minScore: 55, maxScore: 59, grade: "C5", remark: "CREDIT" },
            { minScore: 50, maxScore: 54, grade: "C6", remark: "CREDIT" },
            { minScore: 45, maxScore: 49, grade: "D7", remark: "PASS" },
            { minScore: 40, maxScore: 44, grade: "E8", remark: "PASS" },
            { minScore: 0, maxScore: 39, grade: "F9", remark: "FAIL" },
        ],
    },
    {
        label: "Junior / Primary 5-Point",
        name: "Junior & Primary Assessment Scale",
        rules: [
            { minScore: 75, maxScore: 100, grade: "A", remark: "DISTINCTION" },
            { minScore: 60, maxScore: 74, grade: "B", remark: "UPPER CREDIT" },
            { minScore: 50, maxScore: 59, grade: "C", remark: "MERIT" },
            { minScore: 40, maxScore: 49, grade: "D", remark: "PASS" },
            { minScore: 0, maxScore: 39, grade: "F", remark: "NEEDS SUPPORT" },
        ],
    },
];

function GradingSystemModal({
    open,
    onClose,
    onSaved,
    initial,
}: {
    open: boolean;
    onClose: () => void;
    onSaved: (system: GradingSystem) => void;
    initial?: GradingSystem | null;
}) {
    const isEdit = !!initial;
    const [name, setName] = useState(initial?.name ?? "");
    const [rules, setRules] = useState<GradingRule[]>(
        initial?.rules.length
            ? initial.rules.map((r) => ({ ...r }))
            : [emptyRule()]
    );
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (open) {
            setName(initial?.name ?? "");
            setRules(
                initial?.rules?.length
                    ? initial.rules.map((r: GradingRule) => ({ ...r }))
                    : [emptyRule()]
            );
        }
    }, [open, initial]);

    const addRule = () => setRules((prev) => [...prev, emptyRule()]);
    const removeRule = (i: number) =>
        setRules((prev) => prev.filter((_, idx) => idx !== i));
    const updateRule = (
        i: number,
        field: keyof GradingRule,
        value: string
    ) => {
        setRules((prev) =>
            prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r))
        );
    };

    const applyPreset = (preset: (typeof SCALE_PRESETS)[number]) => {
        if (!name.trim()) setName(preset.name);
        setRules(preset.rules.map((r) => ({ ...r })));
    };

    const handleSave = async () => {
        if (!name.trim()) {
            toast.error("Grading scale name is required.");
            return;
        }
        const hasBlank = rules.some(
            (r) =>
                r.grade.trim() === "" ||
                r.remark.trim() === "" ||
                r.minScore === "" ||
                r.maxScore === ""
        );
        if (hasBlank) {
            toast.error("Please complete every field in all grade bands.");
            return;
        }

        const invalidBand = rules.some(
            (r) => Number(r.minScore) > Number(r.maxScore)
        );
        if (invalidBand) {
            toast.error(
                "Minimum score cannot exceed maximum score in a grade band."
            );
            return;
        }

        setSaving(true);
        try {
            const url = isEdit
                ? `/api/admin/reports/grading-systems/${initial!.id}`
                : "/api/admin/reports/grading-systems";
            const method = isEdit ? "PUT" : "POST";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                    rules: rules.map((r) => ({
                        minScore: Number(r.minScore),
                        maxScore: Number(r.maxScore),
                        grade: r.grade.trim().toUpperCase(),
                        remark: r.remark.trim().toUpperCase(),
                    })),
                }),
            });

            if (!res.ok) throw new Error("Server error");
            const saved: GradingSystem = await res.json();
            toast.success(
                isEdit
                    ? "Grading scale updated."
                    : "New grading scale created."
            );
            onSaved(saved);
            onClose();
        } catch {
            toast.error("Failed to save grading scale.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="max-w-2xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 bg-white p-0 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-slate-900">
                            {isEdit
                                ? "Edit Grading Scale"
                                : "Create Custom Grading Scale"}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-0.5">
                            Define score boundaries, letter grades, and official remarks printed on report cards.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="p-6 space-y-5 flex-1 overflow-y-auto">
                    {!isEdit && (
                        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Quick Load Standard Template
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {SCALE_PRESETS.map((p) => (
                                    <button
                                        key={p.label}
                                        type="button"
                                        onClick={() => applyPreset(p)}
                                        className="px-3 py-1.5 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                            Grading Scale Name
                        </label>
                        <Input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Senior Secondary WAEC Scale"
                            className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                        />
                    </div>

                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-slate-700">
                                Score Bands ({rules.length})
                            </label>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={addRule}
                                className="h-8 px-3 rounded-lg border-slate-200 text-xs font-semibold text-slate-700"
                            >
                                + Add Band
                            </Button>
                        </div>

                        <div className="border border-slate-200 rounded-lg overflow-hidden">
                            <div className="grid grid-cols-[1fr_1fr_84px_1.5fr_64px] gap-2.5 px-3 py-2 bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                <span>Min %</span>
                                <span>Max %</span>
                                <span>Grade</span>
                                <span>Official Remark</span>
                                <span className="text-right">Action</span>
                            </div>

                            <div className="divide-y divide-slate-100 p-2.5 space-y-2">
                                {rules.map((rule, i) => (
                                    <div
                                        key={i}
                                        className="grid grid-cols-[1fr_1fr_84px_1.5fr_64px] gap-2.5 items-center pt-2 first:pt-0"
                                    >
                                        <Input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={rule.minScore}
                                            onChange={(e) =>
                                                updateRule(
                                                    i,
                                                    "minScore",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="0"
                                            className="h-9 rounded-md border-slate-200 text-xs font-semibold text-center"
                                        />
                                        <Input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={rule.maxScore}
                                            onChange={(e) =>
                                                updateRule(
                                                    i,
                                                    "maxScore",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="100"
                                            className="h-9 rounded-md border-slate-200 text-xs font-semibold text-center"
                                        />
                                        <Input
                                            value={rule.grade}
                                            onChange={(e) =>
                                                updateRule(
                                                    i,
                                                    "grade",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="A1"
                                            maxLength={4}
                                            className="h-9 rounded-md border-slate-200 text-xs font-bold text-center uppercase"
                                        />
                                        <Input
                                            value={rule.remark}
                                            onChange={(e) =>
                                                updateRule(
                                                    i,
                                                    "remark",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="EXCELLENT"
                                            className="h-9 rounded-md border-slate-200 text-xs font-medium uppercase"
                                        />
                                        <div className="text-right">
                                            <button
                                                type="button"
                                                onClick={() => removeRule(i)}
                                                disabled={rules.length === 1}
                                                className="text-xs font-semibold text-slate-400 hover:text-rose-600 disabled:opacity-30 disabled:pointer-events-none px-1.5 py-1"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onClose}
                        className="h-9 px-4 rounded-lg border-slate-200 text-xs font-semibold"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        onClick={handleSave}
                        disabled={saving}
                        className="h-9 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                        {saving && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                        )}
                        {isEdit ? "Save Changes" : "Create Grading Scale"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function GradingSystemCard({
    sys,
    onEdit,
    onDelete,
    onSetDefault,
}: {
    sys: GradingSystem;
    onEdit: () => void;
    onDelete: () => void;
    onSetDefault: () => void;
}) {
    const [expanded, setExpanded] = useState(false);

    const sortedRules = [...sys.rules].sort(
        (a, b) => Number(b.minScore) - Number(a.minScore)
    );
    const previewRules = expanded ? sortedRules : sortedRules.slice(0, 5);
    const hasMore = sys.rules.length > 5;

    return (
        <div
            className={cn(
                "bg-white rounded-xl border overflow-hidden flex flex-col justify-between transition-colors",
                sys.isDefault
                    ? "border-slate-900 ring-1 ring-slate-900"
                    : "border-slate-200"
            )}
        >
            <div>
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 truncate">
                                {sys.name}
                            </h3>
                            {sys.isDefault && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                                    School Default
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {sys.rules.length} score band
                            {sys.rules.length === 1 ? "" : "s"} defined
                        </p>
                    </div>
                </div>

                <div className="p-4">
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                                <th className="py-1.5 text-left">Score Range</th>
                                <th className="py-1.5 text-center">Grade</th>
                                <th className="py-1.5 text-right">Remark</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {previewRules.map((rule, i) => (
                                <tr key={i}>
                                    <td className="py-2 font-semibold text-slate-800 tabular-nums">
                                        {rule.minScore}% – {rule.maxScore}%
                                    </td>
                                    <td className="py-2 text-center">
                                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold text-slate-900">
                                            {rule.grade}
                                        </span>
                                    </td>
                                    <td className="py-2 text-right font-semibold text-slate-600 uppercase text-[11px]">
                                        {rule.remark}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {hasMore && (
                        <button
                            type="button"
                            onClick={() => setExpanded(!expanded)}
                            className="mt-2.5 w-full py-1.5 rounded-md bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-600 transition-colors"
                        >
                            {expanded
                                ? "Collapse Bands"
                                : `View All ${sys.rules.length} Bands (+${sys.rules.length - 5
                                } more)`}
                        </button>
                    )}
                </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onEdit}
                        className="h-8 px-3 rounded-lg border-slate-200 bg-white text-xs font-semibold text-slate-700"
                    >
                        Edit Scale
                    </Button>
                    {!sys.isDefault && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onSetDefault}
                            className="h-8 px-3 rounded-lg border-slate-200 bg-white text-xs font-semibold text-slate-700"
                        >
                            Set Default
                        </Button>
                    )}
                </div>

                <button
                    type="button"
                    onClick={onDelete}
                    className="text-xs font-semibold text-rose-600 hover:underline px-2 py-1"
                >
                    Delete
                </button>
            </div>
        </div>
    );
}

function MockGradingCard({
    mock,
    systems,
}: {
    mock: any;
    systems: GradingSystem[];
}) {
    const [saving, setSaving] = useState(false);
    const [selectedId, setSelectedId] = useState<string>(
        mock.gradingSystemId ?? "__default__"
    );

    const handleChange = async (val: string) => {
        setSaving(true);
        setSelectedId(val);
        const res = await updateMockGradingSystem(
            mock.id,
            val === "__default__" ? null : val
        );
        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success(`Updated grading scale for ${mock.name}.`);
        }
        setSaving(false);
    };

    const selectedSystem = systems.find((s) => s.id === selectedId);

    return (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 truncate">
                    {mock.name}
                </p>
                {mock.isActive && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                        Active
                    </span>
                )}
            </div>

            <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-500 block">
                    Assigned Grading Scale
                </label>
                <div className="relative">
                    <select
                        value={selectedId}
                        onChange={(e) => handleChange(e.target.value)}
                        disabled={saving}
                        className="w-full h-9 text-xs font-semibold px-3 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:opacity-50"
                    >
                        <option value="__default__">
                            Use School Default Scale
                        </option>
                        {systems.map((gs) => (
                            <option key={gs.id} value={gs.id}>
                                {gs.name}
                                {gs.isDefault ? " (Default)" : ""}
                            </option>
                        ))}
                    </select>
                </div>
                <p className="text-[11px] text-slate-400">
                    {saving
                        ? "Saving change..."
                        : selectedSystem
                            ? `${selectedSystem.rules.length} bands configured`
                            : "Inherits active default scale"}
                </p>
            </div>
        </div>
    );
}

export function ReportsDashboardClient({
    activeSession,
    gradingSystems: initialSystems,
    reportSettings,
    school,
}: ReportsDashboardClientProps) {
    const [activeTab, setActiveTab] = useState("grading");

    const [systems, setSystems] = useState<GradingSystem[]>(initialSystems);
    const [gradingModalOpen, setGradingModalOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<GradingSystem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<GradingSystem | null>(
        null
    );
    const [isDeleting, setIsDeleting] = useState(false);

    const [settings, setSettings] = useState<any>(reportSettings || {});

    const handleSetDefault = async (system: GradingSystem) => {
        try {
            const res = await fetch(
                `/api/admin/reports/grading-systems/${system.id}`,
                { method: "PATCH" }
            );
            if (!res.ok) throw new Error();
            setSystems((prev) =>
                prev.map((s) => ({ ...s, isDefault: s.id === system.id }))
            );
            toast.success(`"${system.name}" set as the school default scale.`);
        } catch {
            toast.error("Failed to update default grading scale.");
        }
    };

    const confirmDeleteSystem = async () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            const res = await fetch(
                `/api/admin/reports/grading-systems/${deleteTarget.id}`,
                { method: "DELETE" }
            );
            if (!res.ok) throw new Error();
            setSystems((prev) =>
                prev.filter((s) => s.id !== deleteTarget.id)
            );
            toast.success(`Deleted "${deleteTarget.name}".`);
            setDeleteTarget(null);
        } catch {
            toast.error("Failed to delete grading scale.");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleGradingSaved = (saved: GradingSystem) => {
        setSystems((prev) => {
            const exists = prev.find((s) => s.id === saved.id);
            if (exists) return prev.map((s) => (s.id === saved.id ? saved : s));
            return [...prev, saved];
        });
    };

    const openAdd = () => {
        setEditTarget(null);
        setGradingModalOpen(true);
    };
    const openEdit = (s: GradingSystem) => {
        setEditTarget(s);
        setGradingModalOpen(true);
    };

    const activeTerm = activeSession?.terms?.find((t: any) => t.isActive);
    const mocks: any[] = activeTerm?.mockExams ?? [];
    const defaultSystem =
        systems.find((s) => s.isDefault) ?? systems[0] ?? null;

    const metadataFieldsFilled = [
        settings?.address,
        settings?.telephone,
        settings?.email,
        settings?.slogan,
        settings?.nextTermDate,
    ].filter((v) => Boolean(v && String(v).trim())).length;

    return (
        <>
            <GradingSystemModal
                open={gradingModalOpen}
                onClose={() => {
                    setGradingModalOpen(false);
                    setEditTarget(null);
                }}
                onSaved={handleGradingSaved}
                initial={editTarget}
            />

            {/* Delete Grading System Dialog */}
            <Dialog
                open={deleteTarget !== null}
                onOpenChange={(open) =>
                    !open && !isDeleting && setDeleteTarget(null)
                }
            >
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-slate-900">
                            Delete Grading Scale?
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 pt-1 leading-relaxed">
                            Are you sure you want to permanently delete{" "}
                            <strong className="text-slate-900">
                                {deleteTarget?.name}
                            </strong>
                            ? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex items-center justify-end gap-2.5 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => setDeleteTarget(null)}
                            className="rounded-lg border-slate-200 text-xs font-semibold"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isDeleting}
                            onClick={confirmDeleteSystem}
                            className="rounded-lg text-xs font-semibold"
                        >
                            {isDeleting && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                            )}
                            Delete Scale
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <div className="space-y-6 pb-12">
                {/* Hero Banner Header */}
                <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                                Academic Grading &amp; Publishing
                            </span>
                            {activeSession && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                    Session: {activeSession.name}
                                </span>
                            )}
                            {activeTerm && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    Active Term: {activeTerm.name}
                                </span>
                            )}
                        </div>
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                            Grading Logic &amp; Report Configuration
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed max-w-2xl">
                            Manage score-to-grade scales, configure printed report card masthead metadata and display rules, and maintain management remarks and digital signatures.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <Link
                            href="/admin/report-sheets"
                            className="inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-white font-bold text-xs px-4 h-10 rounded-xl shadow-sm transition-colors"
                        >
                            Open Student Report Sheets →
                        </Link>
                    </div>
                </div>

                {/* 4-Card Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Grading Scales
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                            {systems.length}
                        </p>
                        <p className="text-xs font-semibold text-primary mt-1 truncate">
                            {defaultSystem
                                ? `Default: ${defaultSystem.name}`
                                : "No scale defined yet"}
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                            Active Grade Bands
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-2 tabular-nums">
                            {defaultSystem?.rules?.length ?? 0}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 mt-1">
                            Score intervals in active default scale
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4 sm:p-5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                            Term Mock Windows
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-2 tabular-nums">
                            {mocks.length}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 mt-1">
                            {mocks.length > 0
                                ? "Configurable per-mock scale overrides"
                                : "No mock exams in active term"}
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                                Print Masthead Info
                            </p>
                            <span
                                className={cn(
                                    "px-2.5 py-0.5 rounded-md text-xs font-bold border",
                                    metadataFieldsFilled >= 4
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                        : "bg-amber-50 text-amber-800 border-amber-200"
                                )}
                            >
                                {metadataFieldsFilled}/5 Set
                            </span>
                        </div>
                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
                            {settings?.showRanking !== false
                                ? "Ranked"
                                : "Unranked"}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 mt-1">
                            {settings?.principalComments !== false
                                ? "Management remarks enabled"
                                : "Management remarks hidden"}
                        </p>
                    </div>
                </div>

                {/* Three Sub-Sections Tabs */}
                <Tabs
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="space-y-5"
                >
                    <TabsList className="bg-primary/[0.06] border border-primary/15 p-1 rounded-xl inline-flex h-auto flex-wrap gap-1">
                        <TabsTrigger
                            value="grading"
                            className="rounded-lg px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:shadow-sm transition-all"
                        >
                            1. Grading Logic ({systems.length})
                        </TabsTrigger>
                        <TabsTrigger
                            value="report_info"
                            className="rounded-lg px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:shadow-sm transition-all"
                        >
                            2. Report Sheet Info
                        </TabsTrigger>
                        <TabsTrigger
                            value="management_comments"
                            className="rounded-lg px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:shadow-sm transition-all"
                        >
                            3. Management Comments
                        </TabsTrigger>
                    </TabsList>

                    {/* Sub-Section 1: Grading Logic */}
                    <TabsContent
                        value="grading"
                        className="space-y-6 outline-none mt-0"
                    >
                        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Institutional Grading Scales
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Define how percentage scores map to letter grades and remarks on student broadsheets and report cards.
                                </p>
                            </div>
                            <Button
                                onClick={openAdd}
                                className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
                            >
                                + Create Grading Scale
                            </Button>
                        </div>

                        {systems.length === 0 ? (
                            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        No Grading Scales Configured
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                                        Create your first grading scale (or start from a built-in WAEC / Standard 6-point template) to enable grade computation on report sheets.
                                    </p>
                                </div>
                                <Button
                                    onClick={openAdd}
                                    variant="outline"
                                    size="sm"
                                    className="rounded-lg border-slate-200 text-xs font-semibold"
                                >
                                    + Create First Grading Scale
                                </Button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
                                {systems.map((sys) => (
                                    <GradingSystemCard
                                        key={sys.id}
                                        sys={sys}
                                        onEdit={() => openEdit(sys)}
                                        onDelete={() => setDeleteTarget(sys)}
                                        onSetDefault={() =>
                                            handleSetDefault(sys)
                                        }
                                    />
                                ))}
                            </div>
                        )}

                        {mocks.length > 0 && (
                            <div className="space-y-3 pt-4 border-t border-slate-200">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Mock Exam Grading Overrides
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Assign a dedicated grading scale to specific mock exam windows in {activeTerm?.name}, or inherit the school default scale.
                                    </p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {mocks.map((mock: any) => (
                                        <MockGradingCard
                                            key={mock.id}
                                            mock={mock}
                                            systems={systems}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </TabsContent>

                    {/* Sub-Section 2: Report Sheet Info */}
                    <TabsContent value="report_info" className="outline-none mt-0">
                        <ReportSheetInfoSection
                            settings={settings}
                            school={school}
                            onSettingChanged={(field, val) =>
                                setSettings((prev: any) => ({
                                    ...prev,
                                    [field]: val,
                                }))
                            }
                        />
                    </TabsContent>

                    {/* Sub-Section 3: Management Comments */}
                    <TabsContent
                        value="management_comments"
                        className="outline-none mt-0"
                    >
                        <ManagementCommentsSection />
                    </TabsContent>
                </Tabs>
            </div>
        </>
    );
}
