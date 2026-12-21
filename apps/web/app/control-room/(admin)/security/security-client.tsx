"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
    AlertTriangle,
    Download,
    KeyRound,
    Loader2,
    ShieldAlert,
    ShieldCheck,
    Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { purgeSchool } from "@/app/actions/control-room";
import {
    ConfirmActionDialog,
    type ConfirmActionState,
} from "@/components/control-room/confirm-action-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function SecurityClient({
    metrics,
    topFailedIps,
    scheduledSchools,
    scheduledGroups,
    purgeReceipts,
}: {
    metrics: {
        failedLogins24h: number;
        exports7d: number;
        totalAdminAccounts: number;
        enrolled2faCount: number;
        mandate2faSchoolsCount: number;
        totalActiveSchools: number;
    };
    topFailedIps: Array<{
        ip: string;
        count: number;
        latestAt: string;
        targetLabel: string;
    }>;
    scheduledSchools: Array<{
        id: string;
        name: string;
        subdomain: string;
        campusName: string | null;
        deletionScheduledFor: string;
        deletionReason: string | null;
        isDue: boolean;
    }>;
    scheduledGroups: Array<{
        id: string;
        name: string;
        subdomain: string;
        deletionScheduledFor: string;
        deletionReason: string | null;
        isDue: boolean;
    }>;
    purgeReceipts: Array<{
        id: string;
        actorEmail: string;
        resourceId: string;
        schoolName: string;
        subdomain: string;
        createdAt: string;
    }>;
}) {
    const router = useRouter();
    const [purgingId, setPurgingId] = useState<string | null>(null);
    const [confirmDialog, setConfirmDialog] = useState<ConfirmActionState | null>(null);

    const enrollmentRate =
        metrics.totalAdminAccounts > 0
            ? Math.round((metrics.enrolled2faCount / metrics.totalAdminAccounts) * 100)
            : 0;

    const handleExecutePurge = (school: {
        id: string;
        name: string;
        subdomain: string;
    }) => {
        setConfirmDialog({
            title: "Permanently Purge Tenant Data?",
            targetBadge: `${school.name} (${school.subdomain})`,
            description: `Permanently purge "${school.name}" including all database rows and private storage assets?`,
            consequenceNote:
                "This NDPA offboarding purge is irreversible. Download an encrypted archive first if retention is required before proceeding.",
            confirmLabel: "Purge Permanently",
            variant: "danger",
            onConfirm: async () => {
                setPurgingId(school.id);
                try {
                    const res = await purgeSchool(school.id);
                    if (res.success) {
                        setConfirmDialog(null);
                        toast.success(
                            `${school.name} permanently purged and anonymized audit receipt logged.`
                        );
                        router.refresh();
                    } else {
                        toast.error(res.error || "Purge failed.");
                    }
                } finally {
                    setPurgingId(null);
                }
            },
        });
    };

    return (
        <div className="space-y-6 pb-10">
            <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                    Security Ops &amp; Offboarding Queue
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                    Cross-tenant failed login anomaly radar, RFC 6238 2FA fleet adoption, and 14-day tenant purge governance.
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Failed Logins (24h)
                        </CardTitle>
                        <ShieldAlert className="h-4 w-4 text-rose-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {metrics.failedLogins24h}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            Logged in immutable AuditLog
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Admin 2FA Adoption
                        </CardTitle>
                        <KeyRound className="h-4 w-4 text-emerald-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {enrollmentRate}%
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {metrics.enrolled2faCount} of {metrics.totalAdminAccounts} elevated accounts
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            2FA Mandated Schools
                        </CardTitle>
                        <ShieldCheck className="h-4 w-4 text-indigo-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {metrics.mandate2faSchoolsCount}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            Out of {metrics.totalActiveSchools} active school portal(s)
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Offboarding Queue
                        </CardTitle>
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {scheduledSchools.length + scheduledGroups.length}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {metrics.exports7d} ZIP archive export(s) in last 7d
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-6 border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/40 py-3.5 px-5">
                        <CardTitle className="text-sm font-bold text-slate-900">
                            14-Day Offboarding &amp; Purge Queue
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 space-y-3">
                        {scheduledGroups.length === 0 && scheduledSchools.length === 0 ? (
                            <p className="text-xs text-slate-500 py-6 text-center">
                                No schools or institutions currently awaiting 14-day offboarding purge.
                            </p>
                        ) : (
                            <>
                                {scheduledGroups.map((g) => (
                                    <div
                                        key={g.id}
                                        className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2 text-xs"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-900">
                                                Network: {g.name} ({g.subdomain})
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                    g.isDue
                                                        ? "bg-rose-100 text-rose-800"
                                                        : "bg-amber-100 text-amber-800"
                                                }`}
                                            >
                                                {g.isDue ? "Cooldown Elapsed" : "Cooling Off"}
                                            </span>
                                        </div>
                                        <p className="text-slate-600">
                                            Scheduled: {new Date(g.deletionScheduledFor).toLocaleString()}
                                            {g.deletionReason ? ` · ${g.deletionReason}` : ""}
                                        </p>
                                        <a
                                            href={`/api/control-room/export-group/${g.id}`}
                                            className="inline-flex items-center gap-1 text-indigo-700 font-bold hover:underline"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            Download Network ZIP Backup
                                        </a>
                                    </div>
                                ))}

                                {scheduledSchools.map((s) => (
                                    <div
                                        key={s.id}
                                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-900">
                                                {s.name}
                                                {s.campusName ? ` (${s.campusName})` : ""} ·{" "}
                                                <span className="font-mono text-slate-500">
                                                    {s.subdomain}
                                                </span>
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                    s.isDue
                                                        ? "bg-rose-100 text-rose-800"
                                                        : "bg-amber-100 text-amber-800"
                                                }`}
                                            >
                                                {s.isDue ? "Due For Purge" : "Cooling Off"}
                                            </span>
                                        </div>
                                        <p className="text-slate-600">
                                            Scheduled: {new Date(s.deletionScheduledFor).toLocaleString()}
                                            {s.deletionReason ? ` · ${s.deletionReason}` : ""}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            <a
                                                href={`/api/control-room/export/${s.id}`}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-blue-700 font-bold hover:bg-blue-50"
                                            >
                                                <Download className="h-3.5 w-3.5" />
                                                Export ZIP
                                            </a>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="destructive"
                                                disabled={purgingId === s.id}
                                                onClick={() => handleExecutePurge(s)}
                                                className="h-7 rounded-lg text-[11px] font-bold bg-rose-700 hover:bg-rose-800"
                                            >
                                                {purgingId === s.id ? (
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                                                ) : (
                                                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                                                )}
                                                Execute Hard Purge
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </>
                        )}
                    </CardContent>
                </Card>

                <div className="lg:col-span-6 space-y-4">
                    <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
                        <CardHeader className="border-b border-slate-100 bg-slate-50/40 py-3.5 px-5">
                            <CardTitle className="text-sm font-bold text-slate-900">
                                24h Failed Authentication Clusters
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            {topFailedIps.length === 0 ? (
                                <p className="text-xs text-slate-500 p-6 text-center">
                                    No failed authentication clusters recorded in the last 24 hours.
                                </p>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {topFailedIps.map((row, idx) => (
                                        <div
                                            key={`${row.ip}-${idx}`}
                                            className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-mono font-bold text-slate-900">
                                                    {row.ip}
                                                </p>
                                                <p className="text-[11px] text-slate-500 truncate">
                                                    {row.targetLabel}
                                                </p>
                                            </div>
                                            <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-black shrink-0">
                                                {row.count} failed
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
                        <CardHeader className="border-b border-slate-100 bg-slate-50/40 py-3.5 px-5">
                            <CardTitle className="text-sm font-bold text-slate-900">
                                Anonymized Hard-Delete Purge Receipts
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            {purgeReceipts.length === 0 ? (
                                <p className="text-xs text-slate-500 p-6 text-center">
                                    No permanent school purge events logged.
                                </p>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {purgeReceipts.map((r) => (
                                        <div
                                            key={r.id}
                                            className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-bold text-slate-900 truncate">
                                                    {r.schoolName} ({r.subdomain})
                                                </p>
                                                <p className="text-[11px] text-slate-500">
                                                    By {r.actorEmail} · {new Date(r.createdAt).toLocaleString()}
                                                </p>
                                            </div>
                                            <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                                {r.resourceId.slice(0, 10)}...
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <ConfirmActionDialog
                state={confirmDialog}
                onClose={() => setConfirmDialog(null)}
                isBusy={Boolean(purgingId)}
            />
        </div>
    );
}

