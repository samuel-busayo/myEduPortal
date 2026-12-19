"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Megaphone, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ParentsTable } from "./parents-table";
import { CopyLinkWidget } from "./copy-link-widget";
import { PortalHeroHeader } from "@/components/portal-hero-header";

interface ParentsDashboardProps {
    schoolName: string;
    themePrimary?: string;
    parents: any[];
    parentRegUrl: string;
    broadcasts: any[];
}

export function ParentsDashboard({
    schoolName,
    themePrimary = "#1d4ed8",
    parents,
    parentRegUrl,
    broadcasts,
}: ParentsDashboardProps) {
    // Directory search & filter state
    const [parentSearch, setParentSearch] = useState("");
    const [linkFilter, setLinkFilter] = useState<"ALL" | "LINKED" | "UNLINKED">("ALL");

    const stats = useMemo(() => {
        const linkedParents = parents.filter((p) => (p.students || []).length > 0).length;
        const unlinkedParents = parents.length - linkedParents;
        const totalLinkedChildren = parents.reduce(
            (sum, p) => sum + (p.students?.length || 0),
            0
        );
        return {
            totalParents: parents.length,
            linkedParents,
            unlinkedParents,
            totalLinkedChildren,
            totalBroadcasts: broadcasts.length,
        };
    }, [parents, broadcasts]);

    const filteredParents = useMemo(() => {
        const q = parentSearch.trim().toLowerCase();
        return parents.filter((p) => {
            const children: any[] = p.students || [];
            if (linkFilter === "LINKED" && children.length === 0) return false;
            if (linkFilter === "UNLINKED" && children.length > 0) return false;

            if (q) {
                const childrenText = children
                    .map(
                        (s) =>
                            `${s.firstName} ${s.lastName} ${s.admissionNumber} ${s.class?.name || ""
                            }`
                    )
                    .join(" ");
                const hay = `${p.user?.name || ""} ${p.user?.email || ""
                    } ${childrenText}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [parents, parentSearch, linkFilter]);

    return (
        <div className="space-y-6">
            {/* Hero Banner */}
            <PortalHeroHeader
                badge="School Guardians & Family Links"
                title="Parent & Guardian Directory"
                subtitle={
                    <>
                        Manage registered parent portal accounts, student-guardian links, and onboarding links for{" "}
                        <span className="font-bold text-primary">{schoolName}</span>.
                    </>
                }
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Registered Parents: {stats.totalParents}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                            Linked Wards: {stats.totalLinkedChildren}
                        </span>
                    </>
                }
                actions={
                    <Button
                        asChild
                        size="sm"
                        className="rounded-xl font-bold uppercase tracking-wider text-xs h-10 px-4 gap-2 text-white shadow-sm"
                        style={{ backgroundColor: themePrimary }}
                    >
                        <Link href="/admin/announcements">
                            <Megaphone className="h-4 w-4" />
                            <span>Announcements Hub</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                    </Button>
                }
            />

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Registered Parents</p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                        {stats.totalParents}
                    </p>
                    <p className="text-xs font-semibold text-primary mt-1">Verified guardians</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Linked Wards</p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-2 tabular-nums">
                        {stats.totalLinkedChildren}
                    </p>
                    <p className="text-xs font-semibold text-slate-700 mt-1">Students linked to parents</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Unlinked Accounts</p>
                    <p className="text-2xl sm:text-3xl font-black text-amber-800 mt-2 tabular-nums">
                        {stats.unlinkedParents}
                    </p>
                    <p className="text-xs font-semibold text-slate-700 mt-1">Require ward connection</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">Published Notices</p>
                    <p className="text-2xl sm:text-3xl font-black text-violet-900 mt-2 tabular-nums">
                        {stats.totalBroadcasts}
                    </p>
                    <p className="text-xs font-semibold text-slate-700 mt-1">School broadcasts</p>
                </div>
            </div>

            {/* PARENT DIRECTORY */}
            <div className="space-y-4">
                {/* Onboarding Link Card */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="max-w-xl">
                        <h2 className="text-sm font-black text-slate-900">
                            Parent Self-Onboarding Portal Link
                        </h2>
                        <p className="text-xs text-slate-700 font-medium mt-0.5">
                            Share this URL with guardians so they can create their Parent Portal account and connect their children&apos;s admission numbers.
                        </p>
                    </div>
                    <div className="w-full lg:w-[460px] shrink-0">
                        <CopyLinkWidget link={parentRegUrl} themePrimary={themePrimary} />
                    </div>
                </div>

                {/* Search & Filter Toolbar */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 self-start">
                        {(
                            [
                                { key: "ALL", label: `All (${stats.totalParents})` },
                                { key: "LINKED", label: `Linked (${stats.linkedParents})` },
                                {
                                    key: "UNLINKED",
                                    label: `Unlinked (${stats.unlinkedParents})`,
                                },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setLinkFilter(tab.key)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${linkFilter === tab.key
                                        ? "bg-white text-slate-900 shadow-xs"
                                        : "text-slate-700 hover:text-slate-900"
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full md:w-80">
                        <Input
                            value={parentSearch}
                            onChange={(e) => setParentSearch(e.target.value)}
                            placeholder="Search parent, email, or student..."
                            className="h-9 bg-white border-slate-300 rounded-xl text-xs font-medium text-slate-900 pr-12"
                        />
                        {parentSearch && (
                            <button
                                type="button"
                                onClick={() => setParentSearch("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-600 hover:text-slate-900"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                {/* Parents Directory Table */}
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-black text-slate-900">
                                Registered Parents Directory
                            </h2>
                            <p className="text-xs text-slate-700 font-medium mt-0.5">
                                Showing {filteredParents.length} of {parents.length} parent account
                                {parents.length === 1 ? "" : "s"}
                            </p>
                        </div>
                    </div>

                    <ParentsTable
                        parents={filteredParents}
                        totalRegistered={parents.length}
                        themePrimary={themePrimary}
                    />
                </div>
            </div>
        </div>
    );
}
