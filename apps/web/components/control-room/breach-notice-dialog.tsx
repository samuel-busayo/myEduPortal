"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { Clock, Loader2, Send, ShieldAlert } from "lucide-react";
import { dispatchBreachNoticeAction } from "@/app/actions/control-room";
import {
    AFFECTED_DATA_CATEGORIES,
    BreachSeverity,
    BreachTargetScope,
    computeNdpcDeadline,
    formatNdpaDeadlineCountdown,
} from "@/lib/breach-notice";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface BreachTargetSchoolOption {
    id: string;
    name: string;
    subdomain: string;
    campusName?: string | null;
}

function defaultLocalDatetimeValue(): string {
    const now = new Date();
    const tzOffsetMs = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

export function BreachNoticeDialog({
    open,
    onOpenChange,
    schools,
    onDispatched,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    schools: BreachTargetSchoolOption[];
    onDispatched: () => void;
}) {
    const [severity, setSeverity] = useState<BreachSeverity>("HIGH");
    const [targetScope, setTargetScope] = useState<BreachTargetScope>("SELECTED_SCHOOLS");
    const [selectedSchoolIds, setSelectedSchoolIds] = useState<string[]>([]);
    const [schoolSearch, setSchoolSearch] = useState("");
    const [discoveredAtLocal, setDiscoveredAtLocal] = useState(defaultLocalDatetimeValue);
    const [affectedDataTypes, setAffectedDataTypes] = useState<string[]>([
        "Student Identity & Biodata",
    ]);
    const [title, setTitle] = useState("");
    const [summary, setSummary] = useState("");
    const [recommendedActions, setRecommendedActions] = useState(
        "1. Review local audit logs in Admin/Director Audit Trail.\n2. Force password reset or enforce Admin 2FA if administrative access was involved.\n3. Assess NDPC 72-hour notification obligations with your school leadership."
    );
    const [confirmed, setConfirmed] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const deadlinePreview = useMemo(() => {
        const parsed = new Date(discoveredAtLocal);
        if (Number.isNaN(parsed.getTime())) return null;
        const deadline = computeNdpcDeadline(parsed);
        return {
            deadline,
            countdown: formatNdpaDeadlineCountdown(deadline),
        };
    }, [discoveredAtLocal]);

    const filteredSchools = useMemo(() => {
        const q = schoolSearch.trim().toLowerCase();
        if (!q) return schools;
        return schools.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                s.subdomain.toLowerCase().includes(q) ||
                (s.campusName && s.campusName.toLowerCase().includes(q))
        );
    }, [schools, schoolSearch]);

    const toggleSchool = (id: string) => {
        setSelectedSchoolIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const toggleCategory = (cat: string) => {
        setAffectedDataTypes((prev) =>
            prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
        );
    };

    const handleSubmit = async () => {
        if (!confirmed) return;
        setSubmitting(true);
        const parsed = new Date(discoveredAtLocal);
        const res = await dispatchBreachNoticeAction({
            severity,
            title,
            summary,
            affectedDataTypes,
            recommendedActions,
            discoveredAt: Number.isNaN(parsed.getTime())
                ? new Date().toISOString()
                : parsed.toISOString(),
            targetScope,
            selectedSchoolIds,
        });
        setSubmitting(false);

        if (res.success) {
            toast.success(
                `Dispatched NDPA 72h notice to ${res.sentCount}/${res.totalTargets} school controller contact(s) across ${res.schoolCount} school(s).`
            );
            setTitle("");
            setSummary("");
            setSelectedSchoolIds([]);
            setConfirmed(false);
            onOpenChange(false);
            onDispatched();
        } else {
            toast.error(res.error || "Failed to dispatch security notice.");
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-hidden flex flex-col rounded-2xl p-0">
                <DialogHeader className="px-6 py-5 bg-rose-950 text-white shrink-0">
                    <DialogTitle className="flex items-center gap-2 text-lg font-black">
                        <ShieldAlert className="h-5 w-5 text-rose-300" />
                        NDPA 72-Hour Security Breach Notification
                    </DialogTitle>
                    <DialogDescription className="text-rose-200 text-xs font-medium pt-1">
                        Urgently notify affected School Directors and Campus Administrators so Data Controllers meet the NDPA statutory 72-hour NDPC reporting clock.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Severity Classification
                            </Label>
                            <Select
                                value={severity}
                                onValueChange={(v: BreachSeverity) => setSeverity(v)}
                                disabled={submitting}
                            >
                                <SelectTrigger className="rounded-xl">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="CRITICAL" className="font-bold text-rose-700">
                                        CRITICAL — Confirmed Exposure
                                    </SelectItem>
                                    <SelectItem value="HIGH" className="font-bold text-amber-700">
                                        HIGH — Unauthorized Access Suspected
                                    </SelectItem>
                                    <SelectItem value="MODERATE" className="font-semibold text-blue-700">
                                        MODERATE — Containment Advisory
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Discovery Timestamp
                            </Label>
                            <Input
                                type="datetime-local"
                                value={discoveredAtLocal}
                                onChange={(e) => setDiscoveredAtLocal(e.target.value)}
                                disabled={submitting}
                                className="rounded-xl text-xs font-mono"
                            />
                        </div>
                    </div>

                    {deadlinePreview && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                            <span className="inline-flex items-center gap-1.5 font-bold">
                                <Clock className="h-4 w-4 text-amber-700" />
                                NDPC 72h Clock Deadline:{" "}
                                {deadlinePreview.deadline.toLocaleString()}
                            </span>
                            <span className="font-semibold text-amber-800">
                                {deadlinePreview.countdown.label}
                            </span>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Affected Scope
                        </Label>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setTargetScope("SELECTED_SCHOOLS")}
                                disabled={submitting}
                                className={`h-9 rounded-xl border text-xs font-bold transition ${
                                    targetScope === "SELECTED_SCHOOLS"
                                        ? "bg-slate-900 text-white border-slate-900"
                                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                }`}
                            >
                                Select Affected Schools ({selectedSchoolIds.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setTargetScope("ALL_ACTIVE")}
                                disabled={submitting}
                                className={`h-9 rounded-xl border text-xs font-bold transition ${
                                    targetScope === "ALL_ACTIVE"
                                        ? "bg-rose-700 text-white border-rose-700"
                                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                }`}
                            >
                                All Active Schools ({schools.length})
                            </button>
                        </div>

                        {targetScope === "SELECTED_SCHOOLS" && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                                <Input
                                    placeholder="Filter schools or subdomains..."
                                    value={schoolSearch}
                                    onChange={(e) => setSchoolSearch(e.target.value)}
                                    disabled={submitting}
                                    className="h-8 bg-white rounded-lg text-xs"
                                />
                                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                                    {filteredSchools.map((s) => {
                                        const checked = selectedSchoolIds.includes(s.id);
                                        return (
                                            <label
                                                key={s.id}
                                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-100 text-xs cursor-pointer hover:border-slate-300"
                                            >
                                                <span className="flex items-center gap-2 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleSchool(s.id)}
                                                        disabled={submitting}
                                                        className="rounded border-slate-300"
                                                    />
                                                    <span className="font-semibold text-slate-800 truncate">
                                                        {s.name}
                                                        {s.campusName ? ` · ${s.campusName}` : ""}
                                                    </span>
                                                </span>
                                                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                                    {s.subdomain}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Affected Data Categories
                        </Label>
                        <div className="flex flex-wrap gap-1.5">
                            {AFFECTED_DATA_CATEGORIES.map((cat) => {
                                const active = affectedDataTypes.includes(cat);
                                return (
                                    <button
                                        key={cat}
                                        type="button"
                                        disabled={submitting}
                                        onClick={() => toggleCategory(cat)}
                                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                                            active
                                                ? "bg-rose-50 border-rose-300 text-rose-800"
                                                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="breach-title" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Advisory Headline
                        </Label>
                        <Input
                            id="breach-title"
                            placeholder="e.g. Unauthorized Admin Credential Attempt Isolated"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            disabled={submitting}
                            className="rounded-xl text-sm"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="breach-summary" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Factual Summary &amp; Containment Status
                        </Label>
                        <Textarea
                            id="breach-summary"
                            placeholder="Describe what occurred, affected systems, confirmed scope, and actions already taken..."
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            disabled={submitting}
                            className="h-24 resize-none rounded-xl bg-slate-50 text-sm"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="breach-actions" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Recommended Controller Actions
                        </Label>
                        <Textarea
                            id="breach-actions"
                            value={recommendedActions}
                            onChange={(e) => setRecommendedActions(e.target.value)}
                            disabled={submitting}
                            className="h-24 resize-none rounded-xl bg-slate-50 text-xs"
                        />
                    </div>

                    <label className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-rose-950 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={confirmed}
                            onChange={(e) => setConfirmed(e.target.checked)}
                            disabled={submitting}
                            className="mt-0.5 rounded border-rose-400"
                        />
                        <span>
                            I confirm this 72-hour security notice has been reviewed and should be dispatched immediately to Directors and Campus Administrators across the selected scope, and logged in the immutable audit ledger.
                        </span>
                    </label>
                </div>

                <DialogFooter className="px-6 py-4 bg-slate-50 border-t border-slate-200 gap-2 shrink-0">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={submitting}
                        className="rounded-xl"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={
                            submitting ||
                            !confirmed ||
                            title.trim().length < 5 ||
                            summary.trim().length < 15 ||
                            affectedDataTypes.length === 0 ||
                            (targetScope === "SELECTED_SCHOOLS" && selectedSchoolIds.length === 0)
                        }
                        onClick={handleSubmit}
                        className="rounded-xl bg-rose-700 hover:bg-rose-800 font-bold"
                    >
                        {submitting ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Dispatching 72h Notice...
                            </>
                        ) : (
                            <>
                                <Send className="h-4 w-4 mr-2" />
                                Dispatch 72h Breach Notice
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

