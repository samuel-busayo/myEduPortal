"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ConfirmActionVariant = "danger" | "warning" | "success" | "primary";

export interface ConfirmActionState {
    title: string;
    description: string;
    targetBadge?: string;
    consequenceNote?: string;
    confirmLabel: string;
    cancelLabel?: string;
    variant?: ConfirmActionVariant;
    onConfirm: () => Promise<void> | void;
}

interface ConfirmActionDialogProps {
    state: ConfirmActionState | null;
    onClose: () => void;
    isBusy?: boolean;
}

const VARIANT_META: Record<
    ConfirmActionVariant,
    {
        iconBg: string;
        iconColor: string;
        noteBox: string;
        buttonCls: string;
        Icon: React.ComponentType<{ className?: string }>;
    }
> = {
    danger: {
        iconBg: "bg-rose-50 border-rose-200",
        iconColor: "text-rose-600",
        noteBox: "bg-rose-50/70 border-rose-200/80 text-rose-800",
        buttonCls: "bg-rose-600 hover:bg-rose-700 text-white",
        Icon: ShieldAlert,
    },
    warning: {
        iconBg: "bg-amber-50 border-amber-200",
        iconColor: "text-amber-600",
        noteBox: "bg-amber-50/70 border-amber-200/80 text-amber-900",
        buttonCls: "bg-amber-600 hover:bg-amber-700 text-white",
        Icon: AlertTriangle,
    },
    success: {
        iconBg: "bg-emerald-50 border-emerald-200",
        iconColor: "text-emerald-600",
        noteBox: "bg-emerald-50/70 border-emerald-200/80 text-emerald-900",
        buttonCls: "bg-emerald-600 hover:bg-emerald-700 text-white",
        Icon: CheckCircle2,
    },
    primary: {
        iconBg: "bg-slate-100 border-slate-200",
        iconColor: "text-slate-700",
        noteBox: "bg-slate-50 border-slate-200 text-slate-700",
        buttonCls: "bg-slate-900 hover:bg-slate-800 text-white",
        Icon: ShieldAlert,
    },
};

export function ConfirmActionDialog({
    state,
    onClose,
    isBusy = false,
}: ConfirmActionDialogProps) {
    const variant = state?.variant ?? "danger";
    const meta = VARIANT_META[variant];
    const Icon = meta.Icon;

    return (
        <Dialog
            open={Boolean(state)}
            onOpenChange={(open) => {
                if (!open && !isBusy) onClose();
            }}
        >
            <DialogContent className="sm:max-w-[460px] rounded-2xl border-slate-200 bg-white p-0 overflow-hidden shadow-2xl">
                <div className="p-6 space-y-4">
                    <DialogHeader className="space-y-3 text-left">
                        <div className="flex items-start gap-3.5">
                            <div
                                className={cn(
                                    "h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0",
                                    meta.iconBg
                                )}
                            >
                                <Icon className={cn("h-5 w-5", meta.iconColor)} />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <DialogTitle className="text-base font-black text-slate-900 leading-snug">
                                    {state?.title}
                                </DialogTitle>
                                {state?.targetBadge && (
                                    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                                        {state.targetBadge}
                                    </div>
                                )}
                            </div>
                        </div>
                        <DialogDescription className="text-sm text-slate-600 leading-relaxed pt-1">
                            {state?.description}
                        </DialogDescription>
                    </DialogHeader>

                    {state?.consequenceNote && (
                        <div
                            className={cn(
                                "rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed",
                                meta.noteBox
                            )}
                        >
                            {state.consequenceNote}
                        </div>
                    )}
                </div>

                <DialogFooter className="bg-slate-50/90 border-t border-slate-200/80 px-6 py-3.5 flex-row justify-end gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={onClose}
                        className="rounded-xl border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100"
                    >
                        {state?.cancelLabel || "Cancel"}
                    </Button>
                    <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void state?.onConfirm()}
                        className={cn("rounded-xl font-bold shadow-xs", meta.buttonCls)}
                    >
                        {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {state?.confirmLabel || "Confirm"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

