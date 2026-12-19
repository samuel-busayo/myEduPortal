"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
    AlertOctagon,
    AlertTriangle,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Copy,
    Loader2,
    ServerCrash,
    ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { resolveAllSystemAlerts, resolveSystemAlert } from "@/app/actions/control-room";

export interface SystemAlertItem {
    id: string;
    severity: string;
    category: string;
    provider: string | null;
    title: string;
    message: string;
    rawError: string | null;
    route: string | null;
    schoolId: string | null;
    schoolName: string | null;
    userId: string | null;
    metadataJson: string | null;
    status: string;
    occurrences: number;
    lastSeenAt: Date;
    resolvedAt: Date | null;
    resolvedBy: string | null;
    createdAt: Date;
}

interface SystemAlertsPanelProps {
    alerts: SystemAlertItem[];
}

export function SystemAlertsPanel({ alerts }: SystemAlertsPanelProps) {
    const router = useRouter();
    const [tab, setTab] = useState<"OPEN" | "RESOLVED">("OPEN");
    const [resolvingId, setResolvingId] = useState<string | null>(null);
    const [resolvingAll, setResolvingAll] = useState(false);
    const [showResolvedDrawer, setShowResolvedDrawer] = useState(false);
    const [expandedRawIds, setExpandedRawIds] = useState<Record<string, boolean>>({});

    const openAlerts = useMemo(
        () => alerts.filter((a) => a.status === "OPEN"),
        [alerts]
    );
    const resolvedAlerts = useMemo(
        () => alerts.filter((a) => a.status !== "OPEN"),
        [alerts]
    );

    const hasCriticalOpen = openAlerts.some((a) => a.severity === "CRITICAL");

    const handleResolveOne = async (alertId: string) => {
        setResolvingId(alertId);
        const res = await resolveSystemAlert(alertId);
        setResolvingId(null);
        if (res.success) {
            toast.success("Alert marked as resolved.");
            router.refresh();
        } else {
            toast.error(res.error || "Failed to update alert status.");
        }
    };

    const handleResolveAll = async () => {
        setResolvingAll(true);
        const res = await resolveAllSystemAlerts();
        setResolvingAll(false);
        if (res.success) {
            toast.success("All open infrastructure alerts marked resolved.");
            router.refresh();
        } else {
            toast.error(res.error || "Failed to clear alerts.");
        }
    };

    const displayedAlerts =
        openAlerts.length === 0 && !showResolvedDrawer
            ? []
            : tab === "OPEN"
              ? openAlerts
              : resolvedAlerts;

    // Healthy compact bar when there are zero open alerts
    if (openAlerts.length === 0 && !showResolvedDrawer) {
        return (
            <div
                id="infra-alerts"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3"
            >
                <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                                Infrastructure &amp; Provider Health
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider">
                                All Healthy
                            </span>
                        </div>
                        <p className="text-xs text-slate-600">
                            0 open cloud storage or provider incidents. Critical quota &amp; billing alerts are isolated here away from schools.
                        </p>
                    </div>
                </div>
                {resolvedAlerts.length > 0 && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            setTab("RESOLVED");
                            setShowResolvedDrawer(true);
                        }}
                        className="rounded-xl border-emerald-200 bg-white text-slate-700 hover:bg-emerald-50 shrink-0 h-8 text-xs font-semibold"
                    >
                        View History ({resolvedAlerts.length})
                    </Button>
                )}
            </div>
        );
    }

    return (
        <Card
            id="infra-alerts"
            className={cn(
                "rounded-2xl shadow-xs overflow-hidden border",
                openAlerts.length > 0
                    ? hasCriticalOpen
                        ? "border-rose-200 bg-rose-50/30"
                        : "border-amber-200 bg-amber-50/30"
                    : "border-slate-200 bg-white"
            )}
        >
            <CardHeader className="pb-3 border-b border-slate-200/70 bg-white/80">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <div
                            className={cn(
                                "h-10 w-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5",
                                openAlerts.length > 0
                                    ? hasCriticalOpen
                                        ? "bg-rose-100 text-rose-700"
                                        : "bg-amber-100 text-amber-700"
                                    : "bg-emerald-100 text-emerald-700"
                            )}
                        >
                            {openAlerts.length > 0 ? (
                                <ServerCrash className="h-5 w-5" />
                            ) : (
                                <ShieldCheck className="h-5 w-5" />
                            )}
                        </div>
                        <div>
                            <CardTitle className="text-base font-bold text-slate-900 flex flex-wrap items-center gap-2">
                                <span>Infrastructure &amp; Cloud Storage Alerts</span>
                                {openAlerts.length > 0 && (
                                    <span
                                        className={cn(
                                            "px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider",
                                            hasCriticalOpen
                                                ? "bg-rose-100 text-rose-800"
                                                : "bg-amber-100 text-amber-800"
                                        )}
                                    >
                                        {openAlerts.length} Open
                                    </span>
                                )}
                            </CardTitle>
                            <p className="text-xs text-slate-600 mt-0.5">
                                Internal provider errors (quota, egress, spend-cap, failover) captured automatically so schools never see raw cloud failures.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                            <button
                                type="button"
                                onClick={() => setTab("OPEN")}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors",
                                    tab === "OPEN"
                                        ? "bg-slate-900 text-white"
                                        : "text-slate-600 hover:text-slate-900"
                                )}
                            >
                                Open ({openAlerts.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab("RESOLVED")}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors",
                                    tab === "RESOLVED"
                                        ? "bg-slate-900 text-white"
                                        : "text-slate-600 hover:text-slate-900"
                                )}
                            >
                                Resolved ({resolvedAlerts.length})
                            </button>
                        </div>

                        {openAlerts.length > 0 && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={resolvingAll}
                                onClick={handleResolveAll}
                                className="rounded-xl bg-white border-slate-200 hover:bg-slate-50 text-xs font-bold h-8"
                            >
                                {resolvingAll ? (
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                ) : (
                                    <CheckCircle2 className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
                                )}
                                Mark All Resolved
                            </Button>
                        )}

                        {openAlerts.length === 0 && showResolvedDrawer && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setShowResolvedDrawer(false)}
                                className="rounded-xl text-xs font-semibold h-8 text-slate-600"
                            >
                                Hide History
                            </Button>
                        )}
                    </div>
                </div>
            </CardHeader>

            <CardContent className="p-4 space-y-3 bg-white/60">
                {displayedAlerts.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 font-medium">
                        No alerts in this view.
                    </div>
                ) : (
                    displayedAlerts.map((alert) => {
                        const isExpanded = Boolean(expandedRawIds[alert.id]);
                        const isCritical = alert.severity === "CRITICAL";

                        return (
                            <div
                                key={alert.id}
                                className={cn(
                                    "rounded-xl border bg-white p-3.5 shadow-2xs transition-colors",
                                    alert.status === "OPEN"
                                        ? isCritical
                                            ? "border-rose-200"
                                            : "border-amber-200"
                                        : "border-slate-200/80 opacity-85"
                                )}
                            >
                                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                                    <div className="space-y-1.5 min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span
                                                className={cn(
                                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider",
                                                    alert.status === "RESOLVED"
                                                        ? "bg-emerald-100 text-emerald-800"
                                                        : isCritical
                                                          ? "bg-rose-100 text-rose-800"
                                                          : "bg-amber-100 text-amber-800"
                                                )}
                                            >
                                                {isCritical ? (
                                                    <AlertOctagon className="h-3 w-3" />
                                                ) : (
                                                    <AlertTriangle className="h-3 w-3" />
                                                )}
                                                {alert.status === "RESOLVED" ? "RESOLVED" : alert.severity}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                                                {alert.category}
                                            </span>
                                            {alert.provider && (
                                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase">
                                                    {alert.provider}
                                                </span>
                                            )}
                                            {alert.occurrences > 1 && (
                                                <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold">
                                                    ×{alert.occurrences} hits
                                                </span>
                                            )}
                                            <span className="text-[11px] text-slate-500">
                                                Last seen{" "}
                                                {formatDistanceToNow(new Date(alert.lastSeenAt), {
                                                    addSuffix: true,
                                                })}
                                            </span>
                                        </div>

                                        <p className="text-sm font-bold text-slate-900">{alert.title}</p>
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            {alert.message}
                                        </p>

                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-0.5">
                                            {alert.schoolName && (
                                                <span>
                                                    School:{" "}
                                                    <strong className="text-slate-700">
                                                        {alert.schoolName}
                                                    </strong>
                                                </span>
                                            )}
                                            {alert.route && (
                                                <span>
                                                    Endpoint:{" "}
                                                    <code className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                                                        {alert.route}
                                                    </code>
                                                </span>
                                            )}
                                            {alert.resolvedAt && (
                                                <span className="text-emerald-700 font-semibold">
                                                    Resolved{" "}
                                                    {formatDistanceToNow(new Date(alert.resolvedAt), {
                                                        addSuffix: true,
                                                    })}
                                                    {alert.resolvedBy ? ` by ${alert.resolvedBy}` : ""}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        {alert.rawError && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    setExpandedRawIds((prev) => ({
                                                        ...prev,
                                                        [alert.id]: !prev[alert.id],
                                                    }))
                                                }
                                                className="rounded-lg h-8 px-2.5 text-xs border-slate-200 text-slate-700"
                                            >
                                                {isExpanded ? (
                                                    <>
                                                        Hide Raw <ChevronUp className="h-3.5 w-3.5 ml-1" />
                                                    </>
                                                ) : (
                                                    <>
                                                        Diagnostic <ChevronDown className="h-3.5 w-3.5 ml-1" />
                                                    </>
                                                )}
                                            </Button>
                                        )}
                                        {alert.status === "OPEN" && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={resolvingId === alert.id}
                                                onClick={() => handleResolveOne(alert.id)}
                                                className="rounded-lg h-8 px-3 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white"
                                            >
                                                {resolvingId === alert.id ? (
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                ) : (
                                                    "Mark Resolved"
                                                )}
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {isExpanded && alert.rawError && (
                                    <div className="mt-3 rounded-lg bg-slate-900 text-slate-100 p-3 text-xs font-mono space-y-2">
                                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 uppercase tracking-wider">
                                            <span>Raw Cloud Provider Payload</span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    navigator.clipboard?.writeText(alert.rawError || "");
                                                    toast.success("Diagnostic copied");
                                                }}
                                                className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                                            >
                                                <Copy className="h-3 w-3" /> Copy
                                            </button>
                                        </div>
                                        <div className="whitespace-pre-wrap break-words text-rose-300 leading-relaxed">
                                            {alert.rawError}
                                        </div>
                                        {alert.metadataJson && (
                                            <div className="pt-1 border-t border-slate-800 text-[11px] text-slate-400 break-all">
                                                Meta: {alert.metadataJson}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </CardContent>
        </Card>
    );
}

