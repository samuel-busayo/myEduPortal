"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
    Database,
    HardDrive,
    Loader2,
    Search,
    Sparkles,
    Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { purgeOrphanStoredAssetsAction } from "@/app/actions/control-room";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface SchoolStorageRow {
    schoolId: string;
    name: string;
    subdomain: string;
    campusName: string | null;
    storedAssetBytes: number;
    storedAssetCount: number;
    eNoteCount: number;
    passportCount: number;
    passportInlineCount: number;
    signatureCount: number;
    legacyInlineAnswers: number;
    logoProvider: string;
}

function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StorageClient({
    rows,
    summary,
}: {
    rows: SchoolStorageRow[];
    summary: {
        totalStoredAssets: number;
        totalStoredBytes: number;
        orphanCount: number;
        orphanBytes: number;
        unscopedBytes: number;
        unscopedCount: number;
    };
}) {
    const router = useRouter();
    const [search, setSearch] = useState("");
    const [purgingOrphans, setPurgingOrphans] = useState(false);

    const filteredRows = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter(
            (r) =>
                r.name.toLowerCase().includes(q) ||
                r.subdomain.toLowerCase().includes(q) ||
                (r.campusName && r.campusName.toLowerCase().includes(q))
        );
    }, [rows, search]);

    const handlePurgeOrphans = async () => {
        if (summary.orphanCount === 0) return;
        setPurgingOrphans(true);
        const res = await purgeOrphanStoredAssetsAction();
        setPurgingOrphans(false);
        if (res.success) {
            toast.success(
                `Cleaned ${res.deletedCount} orphaned DB asset(s) (${formatBytes(res.freedBytes)} reclaimed).`
            );
            router.refresh();
        } else {
            toast.error(res.error || "Orphan cleanup failed.");
        }
    };

    const totalLegacyInlineAnswers = rows.reduce((sum, r) => sum + r.legacyInlineAnswers, 0);
    const totalInlinePassports = rows.reduce((sum, r) => sum + r.passportInlineCount, 0);

    return (
        <div className="space-y-6 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                        Storage Attribution &amp; Asset Quotas
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Track per-school `StoredAsset` consumption, image optimization footprint, and reclaimable orphaned binaries.
                    </p>
                </div>

                <Button
                    type="button"
                    variant="outline"
                    disabled={purgingOrphans || summary.orphanCount === 0}
                    onClick={handlePurgeOrphans}
                    className="rounded-xl h-10 px-4 font-bold border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                    {purgingOrphans ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Reclaiming...
                        </>
                    ) : (
                        <>
                            <Trash2 className="h-4 w-4 mr-2" />
                            Clean {summary.orphanCount} Orphaned Asset(s)
                        </>
                    )}
                </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            StoredAsset Pool
                        </CardTitle>
                        <Database className="h-4 w-4 text-indigo-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {formatBytes(summary.totalStoredBytes)}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {summary.totalStoredAssets.toLocaleString()} binary object(s) in Postgres
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Orphaned Assets
                        </CardTitle>
                        <Trash2 className="h-4 w-4 text-rose-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {formatBytes(summary.orphanBytes)}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {summary.orphanCount} unreferenced row(s) safe to purge
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Hybrid Image Pipeline
                        </CardTitle>
                        <Sparkles className="h-4 w-4 text-emerald-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            480px JPEG · PNG
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {totalInlinePassports} legacy base64 passport(s) remaining
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Legacy Inline CBT
                        </CardTitle>
                        <HardDrive className="h-4 w-4 text-amber-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {totalLegacyInlineAnswers}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {summary.unscopedCount} platform/group asset(s) ({formatBytes(summary.unscopedBytes)})
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-slate-50/40 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <CardTitle className="text-base font-bold text-slate-900">
                            Per-School Asset Breakdown
                        </CardTitle>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Sorted by database binary usage across {filteredRows.length} schools
                        </p>
                    </div>
                    <div className="relative w-full sm:w-72">
                        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                            placeholder="Search school or subdomain..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9 h-9 bg-white rounded-xl text-sm"
                        />
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader className="bg-slate-50/80">
                                <TableRow>
                                    <TableHead className="text-[11px] font-bold uppercase text-slate-500">
                                        School
                                    </TableHead>
                                    <TableHead className="text-[11px] font-bold uppercase text-slate-500">
                                        DB Binary Usage
                                    </TableHead>
                                    <TableHead className="text-[11px] font-bold uppercase text-slate-500">
                                        Passports
                                    </TableHead>
                                    <TableHead className="text-[11px] font-bold uppercase text-slate-500">
                                        E-Notes
                                    </TableHead>
                                    <TableHead className="text-[11px] font-bold uppercase text-slate-500">
                                        Signatures
                                    </TableHead>
                                    <TableHead className="text-[11px] font-bold uppercase text-slate-500">
                                        Logo Host
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredRows.map((row) => (
                                    <TableRow key={row.schoolId}>
                                        <TableCell className="py-3">
                                            <div className="font-bold text-sm text-slate-900">
                                                {row.name}
                                                {row.campusName ? (
                                                    <span className="ml-1.5 text-xs font-medium text-indigo-700">
                                                        ({row.campusName})
                                                    </span>
                                                ) : null}
                                            </div>
                                            <div className="text-[11px] font-mono text-slate-400">
                                                {row.subdomain}.schmgtportal.com
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-3">
                                            <span className="font-mono text-xs font-bold text-slate-900">
                                                {formatBytes(row.storedAssetBytes)}
                                            </span>
                                            <span className="block text-[11px] text-slate-400">
                                                {row.storedAssetCount} DB asset(s)
                                            </span>
                                        </TableCell>
                                        <TableCell className="py-3 text-xs font-semibold text-slate-700">
                                            {row.passportCount}
                                            {row.passportInlineCount > 0 && (
                                                <span className="ml-1.5 text-[10px] font-bold text-amber-700">
                                                    ({row.passportInlineCount} legacy)
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="py-3 text-xs font-semibold text-slate-700">
                                            {row.eNoteCount}
                                        </TableCell>
                                        <TableCell className="py-3 text-xs font-semibold text-slate-700">
                                            {row.signatureCount}
                                        </TableCell>
                                        <TableCell className="py-3">
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                                {row.logoProvider}
                                            </span>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

