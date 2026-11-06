"use client";

import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface AdminRow {
    id: string;
    name: string;
    email: string;
    roleTitle: string;
    isApproved: boolean;
    mustChangePassword: boolean;
    createdAt: string;
}

export function AdministratorsTable({
    admins,
    currentUserId,
    isMultiCampus,
    themePrimary = "#1d4ed8",
}: {
    admins: AdminRow[];
    currentUserId: string;
    isMultiCampus: boolean;
    themePrimary?: string;
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "APPROVED" | "PENDING">("ALL");

    const filteredAdmins = useMemo(() => {
        return admins.filter((admin) => {
            if (statusFilter === "APPROVED" && !admin.isApproved) return false;
            if (statusFilter === "PENDING" && admin.isApproved) return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchName = admin.name.toLowerCase().includes(q);
                const matchEmail = admin.email.toLowerCase().includes(q);
                const matchRole = admin.roleTitle.toLowerCase().includes(q);
                if (!matchName && !matchEmail && !matchRole) return false;
            }

            return true;
        });
    }, [admins, searchQuery, statusFilter]);

    const copyEmail = async (email: string) => {
        await navigator.clipboard.writeText(email);
        toast.success(`Copied ${email}`);
    };

    return (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Section Header + Filters */}
            <div className="px-6 py-4 border-b border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-base font-bold text-slate-900">
                            Administrative Directory
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Showing {filteredAdmins.length} of {admins.length} administrator
                            {admins.length === 1 ? "" : "s"}
                        </p>
                    </div>

                    {isMultiCampus && (
                        <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
                            {[
                                { key: "ALL" as const, label: "All" },
                                { key: "APPROVED" as const, label: "Approved" },
                                { key: "PENDING" as const, label: "Pending" },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setStatusFilter(tab.key)}
                                    className={cn(
                                        "px-3 py-1 rounded-md text-xs font-semibold transition-colors",
                                        statusFilter === tab.key
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by administrator name, email, or designation..."
                        className="h-9 rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-medium"
                    />
                    {(searchQuery || statusFilter !== "ALL") && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("");
                                setStatusFilter("ALL");
                            }}
                            className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-2.5 py-1.5 shrink-0"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                            <TableHead className="py-3 px-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Administrator
                            </TableHead>
                            <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Designation
                            </TableHead>
                            <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Access &amp; Security
                            </TableHead>
                            <TableHead className="py-3 px-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                Date Added
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-slate-100 bg-white">
                        {filteredAdmins.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="py-14 text-center">
                                    <p className="text-sm font-semibold text-slate-700">
                                        No matching administrators found
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Try clearing your search filter or add a new administrator on the left.
                                    </p>
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredAdmins.map((admin) => {
                                const initials = admin.name
                                    .split(" ")
                                    .filter(Boolean)
                                    .slice(0, 2)
                                    .map((p) => p[0]?.toUpperCase() || "")
                                    .join("") || "AD";
                                const isSelf = admin.id === currentUserId;

                                return (
                                    <TableRow
                                        key={admin.id}
                                        className="hover:bg-slate-50/70 transition-colors"
                                    >
                                        <TableCell className="px-6 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="h-9 w-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 border border-slate-200 bg-slate-100 text-slate-700"
                                                    style={
                                                        isSelf
                                                            ? {
                                                                  backgroundColor: themePrimary,
                                                                  color: "#ffffff",
                                                                  borderColor: themePrimary,
                                                              }
                                                            : undefined
                                                    }
                                                >
                                                    {initials}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-semibold text-slate-900 truncate">
                                                            {admin.name}
                                                        </span>
                                                        {isSelf && (
                                                            <span className="text-[10px] font-semibold bg-slate-900 text-white px-1.5 py-0.5 rounded">
                                                                You
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-0.5">
                                                        <span className="text-xs text-slate-500 truncate">
                                                            {admin.email}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => copyEmail(admin.email)}
                                                            className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                                                        >
                                                            Copy
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5">
                                            <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                                {admin.roleTitle}
                                            </span>
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {admin.isApproved ? (
                                                    <span className="inline-flex items-center rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                                        Approved
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                                                        Pending Approval
                                                    </span>
                                                )}

                                                {admin.mustChangePassword && (
                                                    <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                                        Temp Password
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>

                                        <TableCell className="px-6 py-3.5 text-right text-xs font-medium text-slate-500 tabular-nums">
                                            {new Date(admin.createdAt).toLocaleDateString("en-GB", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            })}
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

