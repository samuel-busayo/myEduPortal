"use client";

import { useCallback, useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import {
    Download,
    Filter,
    Loader2,
    Lock,
    RefreshCw,
    Search,
    ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface AuditRow {
    id: string;
    schoolId: string | null;
    campusLabel: string | null;
    actorUserId: string | null;
    actorName: string | null;
    actorEmail: string | null;
    actorRole: string;
    action: string;
    resourceType: string;
    resourceId: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    metadata: Record<string, any> | null;
    createdAt: string;
}

function actionTone(action: string) {
    if (/FAIL|DELETE|PURGE|DENIED/.test(action)) {
        return "bg-rose-50 text-rose-800 border-rose-200";
    }
    if (/EXPORT|VAULT|REVEAL|PERMISSION/.test(action)) {
        return "bg-amber-50 text-amber-900 border-amber-200";
    }
    if (/WELFARE|CONSENT/.test(action)) {
        return "bg-violet-50 text-violet-900 border-violet-200";
    }
    if (/LOGIN_SUCCESS|CREATED/.test(action)) {
        return "bg-emerald-50 text-emerald-800 border-emerald-200";
    }
    return "bg-slate-100 text-slate-800 border-slate-200";
}

export function AuditLogViewer({
    title = "Immutable Security & NDPA Audit Log",
    subtitle = "Append-only ledger protected by Postgres UPDATE/DELETE triggers tracking logins, exports, welfare views, consent changes, and privilege edits.",
    showCampusFilter = false,
}: {
    title?: string;
    subtitle?: string;
    showCampusFilter?: boolean;
}) {
    const [logs, setLogs] = useState<AuditRow[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [exportingZip, setExportingZip] = useState(false);

    const [campuses, setCampuses] = useState<Array<{ id: string; label: string }>>([]);
    const [availableActions, setAvailableActions] = useState<string[]>([]);
    const [availableResources, setAvailableResources] = useState<string[]>([]);

    const [campusFilter, setCampusFilter] = useState("ALL");
    const [actionFilter, setActionFilter] = useState("ALL");
    const [resourceFilter, setResourceFilter] = useState("ALL");
    const [q, setQ] = useState("");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const buildQuery = useCallback(
        (targetPage = page) => {
            const params = new URLSearchParams();
            params.set("page", String(targetPage));
            params.set("limit", "35");
            if (showCampusFilter && campusFilter !== "ALL") params.set("campusId", campusFilter);
            if (actionFilter !== "ALL") params.set("action", actionFilter);
            if (resourceFilter !== "ALL") params.set("resourceType", resourceFilter);
            if (q.trim()) params.set("q", q.trim());
            if (fromDate) params.set("from", fromDate);
            if (toDate) params.set("to", toDate);
            return params;
        },
        [actionFilter, campusFilter, fromDate, page, q, resourceFilter, showCampusFilter, toDate]
    );

    const fetchLogs = useCallback(
        async (targetPage = page) => {
            setLoading(true);
            try {
                const params = buildQuery(targetPage);
                const res = await fetch(`/api/portal/audit-logs?${params.toString()}`, {
                    cache: "no-store",
                });
                const json = await res.json();
                if (!res.ok) {
                    throw new Error(json?.error || "Failed to load audit logs");
                }
                setLogs(json.logs || []);
                setTotalCount(Number(json.totalCount || 0));
                setTotalPages(Number(json.totalPages || 1));
                if (Array.isArray(json.campuses)) setCampuses(json.campuses);
                if (Array.isArray(json.availableActions)) setAvailableActions(json.availableActions);
                if (Array.isArray(json.availableResources))
                    setAvailableResources(json.availableResources);
            } catch (err: any) {
                toast.error(err?.message || "Unable to load audit log ledger.");
            } finally {
                setLoading(false);
            }
        },
        [buildQuery, page]
    );

    useEffect(() => {
        void fetchLogs(page);
    }, [fetchLogs, page]);

    const handleExportCsv = async () => {
        setExporting(true);
        try {
            const params = buildQuery(1);
            params.set("format", "csv");
            const res = await fetch(`/api/portal/audit-logs?${params.toString()}`);
            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                throw new Error(errJson?.error || "Export failed");
            }
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `ndpa-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success("Immutable compliance audit CSV downloaded.");
            void fetchLogs(page);
        } catch (err: any) {
            toast.error(err?.message || "Could not export CSV.");
        } finally {
            setExporting(false);
        }
    };

    const handleExportFullArchive = async () => {
        setExportingZip(true);
        try {
            const res = await fetch("/api/portal/compliance/export-archive");
            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                throw new Error(errJson?.error || "Portability archive export failed");
            }
            const blob = await res.blob();
            const disposition = res.headers.get("Content-Disposition") || "";
            const match = /filename="?([^";]+)"?/i.exec(disposition);
            const filename = match?.[1] || `ndpa-portability-archive-${new Date().toISOString().slice(0, 10)}.zip`;
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;
            a.click();
            URL.revokeObjectURL(url);
            toast.success("Full institutional portability archive (.zip) downloaded.");
            void fetchLogs(page);
        } catch (err: any) {
            toast.error(err?.message || "Could not export portability archive.");
        } finally {
            setExportingZip(false);
        }
    };

    return (
        <div className="space-y-6 pb-12">
            <PortalHeroHeader
                badge="NDPA Compliance"
                badgeIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                title={title}
                subtitle={subtitle}
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200 inline-flex items-center gap-1.5 font-semibold">
                            <Lock className="w-3.5 h-3.5 text-emerald-700" />
                            Append-Only Trigger Active
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary font-bold tabular-nums">
                            {totalCount.toLocaleString()} Event{totalCount === 1 ? "" : "s"}
                        </span>
                    </>
                }
                actions={
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => void fetchLogs(page)}
                            disabled={loading}
                            className="h-10 rounded-xl font-bold text-xs"
                        >
                            <RefreshCw className={cn("w-3.5 h-3.5 mr-1.5", loading && "animate-spin")} />
                            Refresh
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleExportFullArchive}
                            disabled={exportingZip}
                            className="h-10 rounded-xl font-bold text-xs"
                        >
                            {exportingZip ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            ) : (
                                <Download className="w-3.5 h-3.5 mr-1.5" />
                            )}
                            Export Archive (.zip)
                        </Button>
                        <Button
                            type="button"
                            onClick={handleExportCsv}
                            disabled={exporting}
                            className="h-10 rounded-xl font-bold text-xs bg-primary text-white"
                        >
                            {exporting ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            ) : (
                                <Download className="w-3.5 h-3.5 mr-1.5" />
                            )}
                            Export CSV
                        </Button>
                    </div>
                }
            />

            {/* Filter Bar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-600">
                    <Filter className="w-3.5 h-3.5 text-primary" />
                    Filter Compliance Trail
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="lg:col-span-2 relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <Input
                            value={q}
                            onChange={(e) => {
                                setQ(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Actor email, name, resource ID..."
                            className="pl-9 h-10 rounded-xl text-xs font-semibold"
                        />
                    </div>

                    {showCampusFilter && (
                        <select
                            value={campusFilter}
                            onChange={(e) => {
                                setCampusFilter(e.target.value);
                                setPage(1);
                            }}
                            className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-bold bg-white"
                        >
                            <option value="ALL">All Campuses</option>
                            {campuses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.label}
                                </option>
                            ))}
                        </select>
                    )}

                    <select
                        value={actionFilter}
                        onChange={(e) => {
                            setActionFilter(e.target.value);
                            setPage(1);
                        }}
                        className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-bold bg-white"
                    >
                        <option value="ALL">All Actions</option>
                        {availableActions.map((act) => (
                            <option key={act} value={act}>
                                {act}
                            </option>
                        ))}
                    </select>

                    <select
                        value={resourceFilter}
                        onChange={(e) => {
                            setResourceFilter(e.target.value);
                            setPage(1);
                        }}
                        className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-bold bg-white"
                    >
                        <option value="ALL">All Resources</option>
                        {availableResources.map((resType) => (
                            <option key={resType} value={resType}>
                                {resType}
                            </option>
                        ))}
                    </select>

                    <div className="flex gap-2">
                        <Input
                            type="date"
                            value={fromDate}
                            onChange={(e) => {
                                setFromDate(e.target.value);
                                setPage(1);
                            }}
                            className="h-10 rounded-xl text-xs font-semibold"
                            title="From Date"
                        />
                        <Input
                            type="date"
                            value={toDate}
                            onChange={(e) => {
                                setToDate(e.target.value);
                                setPage(1);
                            }}
                            className="h-10 rounded-xl text-xs font-semibold"
                            title="To Date"
                        />
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">
                                <th className="py-3.5 px-4">Timestamp</th>
                                <th className="py-3.5 px-4">Action</th>
                                <th className="py-3.5 px-4">Actor</th>
                                <th className="py-3.5 px-4">Resource</th>
                                {showCampusFilter && <th className="py-3.5 px-4">Campus</th>}
                                <th className="py-3.5 px-4">IP / Metadata</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={showCampusFilter ? 6 : 5}
                                        className="py-12 text-center text-slate-500 font-semibold"
                                    >
                                        <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-primary" />
                                        Loading immutable audit trail...
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={showCampusFilter ? 6 : 5}
                                        className="py-12 text-center text-slate-500 font-semibold"
                                    >
                                        No audit log entries match the selected filters.
                                    </td>
                                </tr>
                            ) : (
                                logs.map((row) => {
                                    const expanded = expandedId === row.id;
                                    return (
                                        <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600">
                                                {new Date(row.createdAt).toLocaleString("en-GB", {
                                                    day: "2-digit",
                                                    month: "short",
                                                    year: "numeric",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                    second: "2-digit",
                                                })}
                                            </td>
                                            <td className="py-3 px-4">
                                                <span
                                                    className={cn(
                                                        "inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-black",
                                                        actionTone(row.action)
                                                    )}
                                                >
                                                    {row.action}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4">
                                                <div className="font-bold text-slate-900">
                                                    {row.actorName || "System / Unknown"}{" "}
                                                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 ml-1">
                                                        {row.actorRole}
                                                    </span>
                                                </div>
                                                {row.actorEmail && (
                                                    <div className="text-[11px] text-slate-500">
                                                        {row.actorEmail}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-3 px-4">
                                                <span className="font-bold text-slate-800">
                                                    {row.resourceType}
                                                </span>
                                                {row.resourceId && (
                                                    <div className="font-mono text-[10px] text-slate-500">
                                                        {row.resourceId}
                                                    </div>
                                                )}
                                            </td>
                                            {showCampusFilter && (
                                                <td className="py-3 px-4 text-slate-700 font-semibold">
                                                    {row.campusLabel || "Institution-wide"}
                                                </td>
                                            )}
                                            <td className="py-3 px-4">
                                                <div className="text-[11px] font-mono text-slate-500">
                                                    {row.ipAddress || "—"}
                                                </div>
                                                {row.metadata && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedId(expanded ? null : row.id)
                                                        }
                                                        className="text-[11px] font-bold text-primary hover:underline mt-0.5"
                                                    >
                                                        {expanded ? "Hide Details" : "Inspect Details"}
                                                    </button>
                                                )}
                                                {expanded && row.metadata && (
                                                    <pre className="mt-2 p-2.5 rounded-lg bg-slate-900 text-slate-100 text-[10px] overflow-x-auto max-w-xs sm:max-w-md">
                                                        {JSON.stringify(row.metadata, null, 2)}
                                                    </pre>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-slate-600 bg-slate-50/50">
                    <span>
                        Page {page} of {totalPages}
                    </span>
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={page <= 1 || loading}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="h-8 rounded-lg text-xs"
                        >
                            Previous
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={page >= totalPages || loading}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            className="h-8 rounded-lg text-xs"
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

