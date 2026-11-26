"use client";

import React, { useMemo, useState } from "react";
import { ShieldAlert, Sparkles, RotateCcw, Eraser, Mail, MonitorOff, Check } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
    SUSPENSION_REASON_TEMPLATES,
    type SuspensionCategory,
} from "@/lib/suspension-templates";

export interface SuspendSchoolTarget {
    id: string;
    name: string;
    subdomain?: string;
    campusName?: string | null;
    email?: string | null;
    suspensionCount?: number;
}

interface SuspendSchoolDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    school: SuspendSchoolTarget | null;
    reason: string;
    onReasonChange: (reason: string) => void;
    onConfirm: () => void | Promise<void>;
    isSubmitting: boolean;
}

const CATEGORY_BADGE_STYLES: Record<SuspensionCategory, string> = {
    Billing: "bg-amber-50 text-amber-700 border-amber-200",
    Trial: "bg-indigo-50 text-indigo-700 border-indigo-200",
    Compliance: "bg-purple-50 text-purple-700 border-purple-200",
    Security: "bg-rose-50 text-rose-700 border-rose-200",
    Administrative: "bg-slate-100 text-slate-700 border-slate-200",
};

export function SuspendSchoolDialog({
    open,
    onOpenChange,
    school,
    reason,
    onReasonChange,
    onConfirm,
    isSubmitting,
}: SuspendSchoolDialogProps) {
    const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

    const selectedTemplate = useMemo(
        () => SUSPENSION_REASON_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? null,
        [selectedTemplateId]
    );

    const isEditedFromTemplate =
        Boolean(selectedTemplate) && reason.trim() !== selectedTemplate?.reasonText.trim();

    const handleSelectTemplate = (templateId: string, templateText: string) => {
        setSelectedTemplateId(templateId);
        onReasonChange(templateText);
    };

    const handleResetTemplate = () => {
        if (!selectedTemplate) return;
        onReasonChange(selectedTemplate.reasonText);
    };

    const handleClear = () => {
        setSelectedTemplateId(null);
        onReasonChange("");
    };

    const handleDialogOpenChange = (nextOpen: boolean) => {
        if (!nextOpen && isSubmitting) return;
        if (!nextOpen) {
            setSelectedTemplateId(null);
        }
        onOpenChange(nextOpen);
    };

    return (
        <Dialog open={open} onOpenChange={handleDialogOpenChange}>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto p-0 gap-0 rounded-2xl border-slate-200 shadow-2xl">
                <DialogHeader className="px-6 pt-6 pb-4 bg-gradient-to-br from-rose-50 via-white to-slate-50 border-b border-slate-100">
                    <div className="flex items-start justify-between gap-3 pr-6">
                        <div className="flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                                <ShieldAlert className="h-5 w-5" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
                                    Suspend School Portal
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-600 font-medium mt-0.5">
                                    Pick a template below and customize it before locking portal access.
                                </DialogDescription>
                            </div>
                        </div>
                    </div>

                    {school && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 pt-1">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">
                                {school.name}
                            </span>
                            {school.campusName && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                                    {school.campusName}
                                </span>
                            )}
                            {school.subdomain && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200 text-[11px] font-mono">
                                    {school.subdomain}.schmgtportal.com
                                </span>
                            )}
                            {typeof school.suspensionCount === "number" && school.suspensionCount > 0 && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold">
                                    Prior suspensions: {school.suspensionCount}
                                </span>
                            )}
                        </div>
                    )}
                </DialogHeader>

                <div className="px-6 py-5 space-y-5">
                    {/* Quick Template Picker */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                                Reason Templates (Click to Populate &amp; Edit)
                            </Label>
                            {selectedTemplate && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                    {isEditedFromTemplate ? "Edited template" : "Template active"}
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {SUSPENSION_REASON_TEMPLATES.map((template) => {
                                const isActive = selectedTemplateId === template.id;
                                return (
                                    <button
                                        key={template.id}
                                        type="button"
                                        disabled={isSubmitting}
                                        onClick={() => handleSelectTemplate(template.id, template.reasonText)}
                                        className={cn(
                                            "text-left rounded-xl border p-3 transition-all cursor-pointer group focus:outline-none focus:ring-2 focus:ring-slate-900/15",
                                            isActive
                                                ? "border-rose-400 bg-rose-50/70 ring-1 ring-rose-300 shadow-xs"
                                                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80"
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <span
                                                className={cn(
                                                    "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md border",
                                                    CATEGORY_BADGE_STYLES[template.category]
                                                )}
                                            >
                                                {template.category}
                                            </span>
                                            {isActive && (
                                                <span className="h-4 w-4 rounded-full bg-rose-600 text-white flex items-center justify-center">
                                                    <Check className="h-2.5 w-2.5" />
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs font-bold text-slate-900 group-hover:text-slate-950">
                                            {template.label}
                                        </p>
                                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                            {template.summary}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Editable Reason Textarea */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <Label
                                htmlFor="suspension-reason-editor"
                                className="text-[11px] font-black uppercase tracking-widest text-slate-500"
                            >
                                Official Suspension Notice
                            </Label>
                            <div className="flex items-center gap-1.5">
                                {isEditedFromTemplate && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleResetTemplate}
                                        disabled={isSubmitting}
                                        className="h-6 px-2 text-[11px] text-slate-600 hover:text-slate-900"
                                    >
                                        <RotateCcw className="h-3 w-3 mr-1" />
                                        Reset
                                    </Button>
                                )}
                                {reason.length > 0 && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleClear}
                                        disabled={isSubmitting}
                                        className="h-6 px-2 text-[11px] text-slate-500 hover:text-rose-600"
                                    >
                                        <Eraser className="h-3 w-3 mr-1" />
                                        Clear
                                    </Button>
                                )}
                            </div>
                        </div>

                        <Textarea
                            id="suspension-reason-editor"
                            placeholder="Select a template above or write a clear explanation for the school leadership..."
                            className="resize-y min-h-[120px] bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-sm leading-relaxed"
                            value={reason}
                            onChange={(e) => onReasonChange(e.target.value)}
                            disabled={isSubmitting}
                        />

                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>You can edit the template freely before confirming.</span>
                            <span className="font-mono">{reason.trim().length} chars</span>
                        </div>
                    </div>

                    {/* Delivery & Enforcement Summary */}
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2 text-xs text-slate-600">
                        <div className="flex items-start gap-2">
                            <Mail className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                            <span>
                                <strong className="text-slate-800">Email Notification:</strong> Dispatched immediately to all School Admins, Multi-Campus Directors (if applicable), and{" "}
                                {school?.email ? (
                                    <code className="font-mono text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-700">
                                        {school.email}
                                    </code>
                                ) : (
                                    "registered school contact"
                                )}
                                .
                            </span>
                        </div>
                        <div className="flex items-start gap-2">
                            <MonitorOff className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                            <span>
                                <strong className="text-slate-800">Portal Access Lock:</strong> Immediately blocks logins and displays this exact notice to Admins &amp; Directors.
                            </span>
                        </div>
                    </div>
                </div>

                <DialogFooter className="px-6 py-4 bg-slate-50 border-t border-slate-100 gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleDialogOpenChange(false)}
                        disabled={isSubmitting}
                        className="rounded-xl font-semibold"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        onClick={onConfirm}
                        disabled={!reason.trim() || isSubmitting}
                        className="rounded-xl font-bold bg-rose-600 hover:bg-rose-700 shadow-sm px-5"
                    >
                        {isSubmitting ? "Suspending & Notifying..." : "Confirm Suspension"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

