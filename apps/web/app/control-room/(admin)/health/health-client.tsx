"use client";

import React, { useState } from "react";
import {
    Activity,
    AlertTriangle,
    CheckCircle2,
    Database,
    HardDrive,
    Loader2,
    Mail,
    RefreshCw,
    Server,
    ShieldCheck,
    XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { HealthDiagnosticsReport, ProbeStatus } from "@/lib/control-room-diagnostics";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function statusStyles(status: ProbeStatus) {
    if (status === "HEALTHY") {
        return {
            badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
            icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
            label: "Healthy",
        };
    }
    if (status === "CRITICAL") {
        return {
            badge: "bg-rose-50 text-rose-800 border-rose-200",
            icon: <XCircle className="h-4 w-4 text-rose-600" />,
            label: "Critical",
        };
    }
    return {
        badge: "bg-amber-50 text-amber-800 border-amber-200",
        icon: <AlertTriangle className="h-4 w-4 text-amber-600" />,
        label: status === "UNCONFIGURED" ? "Unconfigured" : "Warning",
    };
}

function categoryIcon(cat: string) {
    if (cat === "DATABASE") return <Database className="h-4 w-4 text-indigo-600" />;
    if (cat === "SECURITY") return <ShieldCheck className="h-4 w-4 text-emerald-600" />;
    if (cat === "STORAGE") return <HardDrive className="h-4 w-4 text-blue-600" />;
    if (cat === "BACKEND") return <Server className="h-4 w-4 text-violet-600" />;
    return <Mail className="h-4 w-4 text-slate-600" />;
}

export function HealthClient({
    initialReport,
    releaseTargets,
}: {
    initialReport: HealthDiagnosticsReport;
    releaseTargets: { uniportVersion: string; cbtVersion: string };
}) {
    const [report, setReport] = useState<HealthDiagnosticsReport>(initialReport);
    const [running, setRunning] = useState(false);
    const [backingUp, setBackingUp] = useState(false);

    const handleRunProbe = async () => {
        setRunning(true);
        try {
            const res = await fetch("/api/control-room/health-check", { cache: "no-store" });
            const json = await res.json();
            if (!res.ok) throw new Error(json?.error || "Health probe failed");
            setReport(json);
            toast.success("Live platform diagnostics refreshed.");
        } catch (err: any) {
            toast.error(err?.message || "Failed to execute health checkups.");
        } finally {
            setRunning(false);
        }
    };

    const handleRunBackupNow = async () => {
        setBackingUp(true);
        try {
            const res = await fetch("/api/control-room/health-check", {
                method: "POST",
                cache: "no-store",
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json?.error || "Backup trigger failed");
            if (json?.report) setReport(json.report);
            const size = typeof json?.backup?.encryptedBytes === "number"
                ? ` (${formatBytes(json.backup.encryptedBytes)})`
                : "";
            toast.success(`Encrypted backup snapshot stored in private bucket${size}.`);
        } catch (err: any) {
            toast.error(err?.message || "Failed to run encrypted backup.");
        } finally {
            setBackingUp(false);
        }
    };

    const overall = statusStyles(report.overallStatus);

    return (
        <div className="space-y-6 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                        System Checkups &amp; Diagnostics
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Live synthetic health checks across Postgres/Supavisor, RLS triggers, private buckets, encrypted backups, and Render CBT API.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold uppercase tracking-wider ${overall.badge}`}
                    >
                        {overall.icon}
                        Overall: {overall.label}
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleRunBackupNow}
                        disabled={running || backingUp}
                        className="rounded-xl h-10 px-4 font-bold border-slate-300 bg-white hover:bg-slate-50 text-slate-900"
                    >
                        {backingUp ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Backing up...
                            </>
                        ) : (
                            <>
                                <HardDrive className="h-4 w-4 mr-2 text-blue-600" />
                                Run Backup Now
                            </>
                        )}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleRunProbe}
                        disabled={running || backingUp}
                        className="rounded-xl h-10 px-4 font-bold bg-slate-900 hover:bg-slate-800 text-white"
                    >
                        {running ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Probing...
                            </>
                        ) : (
                            <>
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Run Live Checkup
                            </>
                        )}
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                {report.checks.map((check) => {
                    const st = statusStyles(check.status);
                    return (
                        <Card
                            key={check.id}
                            className="border border-slate-200/80 shadow-xs bg-white rounded-2xl"
                        >
                            <CardHeader className="pb-2 flex flex-row items-start justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                                        {categoryIcon(check.category)}
                                    </div>
                                    <div>
                                        <CardTitle className="text-sm font-bold text-slate-900">
                                            {check.label}
                                        </CardTitle>
                                        {check.latencyMs !== null && (
                                            <p className="text-[11px] font-mono text-slate-400">
                                                Latency: {check.latencyMs} ms
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider shrink-0 ${st.badge}`}
                                >
                                    {st.icon}
                                    {st.label}
                                </span>
                            </CardHeader>
                            <CardContent className="space-y-1.5 text-xs">
                                <p className="font-semibold text-slate-800">{check.summary}</p>
                                {check.detail && (
                                    <p className="text-slate-500 leading-relaxed">{check.detail}</p>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-7 border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/40 py-3.5 px-5 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Database className="h-4 w-4 text-indigo-600" />
                            Top PostgreSQL Table Footprint
                        </CardTitle>
                        <span className="text-[11px] font-mono text-slate-400">
                            Checked {new Date(report.checkedAt).toLocaleTimeString()}
                        </span>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="divide-y divide-slate-100">
                            {report.topTables.map((t) => (
                                <div
                                    key={t.tableName}
                                    className="px-5 py-2.5 flex items-center justify-between text-xs"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="font-mono font-bold text-slate-800 truncate">
                                            {t.tableName}
                                        </span>
                                        <span className="text-[11px] text-slate-400">
                                            ~{t.rowEstimate.toLocaleString()} rows
                                        </span>
                                    </div>
                                    <span className="font-mono font-bold text-slate-700 shrink-0">
                                        {formatBytes(t.totalBytes)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <Card className="lg:col-span-5 border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/40 py-3.5 px-5">
                        <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Activity className="h-4 w-4 text-emerald-600" />
                            Client Releases &amp; Encrypted Snapshot Status
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5 space-y-4 text-xs">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                            <p className="font-bold uppercase tracking-wider text-[10px] text-slate-500">
                                Daily AES-256-GCM Platform Backup
                            </p>
                            {report.latestBackup.fileName ? (
                                <>
                                    <p className="font-mono font-bold text-slate-900 break-all">
                                        {report.latestBackup.fileName}
                                    </p>
                                    <p className="text-slate-600">
                                        Age:{" "}
                                        <strong>
                                            {report.latestBackup.ageHours !== null
                                                ? `${report.latestBackup.ageHours} hours`
                                                : "Unknown"}
                                        </strong>
                                        {report.latestBackup.sizeBytes !== null
                                            ? ` · ${formatBytes(report.latestBackup.sizeBytes)}`
                                            : ""}
                                    </p>
                                </>
                            ) : (
                                <p className="text-amber-700 font-semibold">
                                    No encrypted backup snapshot detected in private bucket yet.
                                </p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl border border-slate-200 p-3">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                    Target UniPort
                                </span>
                                <span className="text-base font-black text-slate-900">
                                    v{releaseTargets.uniportVersion}
                                </span>
                            </div>
                            <div className="rounded-xl border border-slate-200 p-3">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                    Final Legacy CBT
                                </span>
                                <span className="text-base font-black text-slate-900">
                                    v{releaseTargets.cbtVersion}
                                </span>
                            </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
                            <span className="font-semibold text-slate-600">
                                Open Infra Alerts
                            </span>
                            <span
                                className={`px-2.5 py-0.5 rounded-full font-black text-xs ${
                                    report.openAlertsCount > 0
                                        ? "bg-rose-100 text-rose-800"
                                        : "bg-emerald-100 text-emerald-800"
                                }`}
                            >
                                {report.openAlertsCount}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

