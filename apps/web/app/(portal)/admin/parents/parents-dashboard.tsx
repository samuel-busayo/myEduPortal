"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ParentsTable } from "./parents-table";
import { CopyLinkWidget } from "./copy-link-widget";
import { sendParentMessage } from "@/app/actions/parent-messages";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface ParentsDashboardProps {
    schoolName: string;
    themePrimary?: string;
    parents: any[];
    parentRegUrl: string;
    broadcasts: any[];
}

const QUICK_TEMPLATES = [
    {
        label: "PTA Meeting",
        title: "Notice of General PTA Meeting",
        body: "Dear Parents/Guardians,\n\nYou are cordially invited to our upcoming Parent-Teacher Association (PTA) meeting. Your attendance and input are vital to our students' continued progress.\n\nDate: \nTime: \nVenue: School Hall\n\nThank you for your continued cooperation.",
    },
    {
        label: "Fee Reminder",
        title: "Termly School Fees Reminder",
        body: "Dear Parents/Guardians,\n\nKindly review your ward's termly bill on the Parent Portal and ensure outstanding balances are settled before the deadline.\n\nThank you for your prompt attention.",
    },
    {
        label: "Mid-Term Break",
        title: "Mid-Term Break Schedule",
        body: "Dear Parents/Guardians,\n\nPlease be informed that the school will observe its Mid-Term Break starting from [Start Date] and academic activities will resume on [Resumption Date].\n\nWarm regards,\nSchool Management",
    },
    {
        label: "Results Published",
        title: "Termly Assessment Results Now Available",
        body: "Dear Parents/Guardians,\n\nTermly report cards have been published. Please log in to your Parent Dashboard to view and download your child's academic performance sheet.",
    },
];

export function ParentsDashboard({
    schoolName,
    themePrimary = "#1d4ed8",
    parents,
    parentRegUrl,
    broadcasts,
}: ParentsDashboardProps) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<"directory" | "broadcast">("directory");

    // Directory search & filter state
    const [parentSearch, setParentSearch] = useState("");
    const [linkFilter, setLinkFilter] = useState<"ALL" | "LINKED" | "UNLINKED">("ALL");

    // Broadcast compose & search state
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [broadcastSearch, setBroadcastSearch] = useState("");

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
                            `${s.firstName} ${s.lastName} ${s.admissionNumber} ${
                                s.class?.name || ""
                            }`
                    )
                    .join(" ");
                const hay = `${p.user?.name || ""} ${
                    p.user?.email || ""
                } ${childrenText}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [parents, parentSearch, linkFilter]);

    const filteredBroadcasts = useMemo(() => {
        const q = broadcastSearch.trim().toLowerCase();
        if (!q) return broadcasts;
        return broadcasts.filter((b) =>
            `${b.title} ${b.content}`.toLowerCase().includes(q)
        );
    }, [broadcasts, broadcastSearch]);

    const handleSendBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !content.trim()) {
            toast.error("Please enter both an announcement title and message body.");
            return;
        }

        setIsSending(true);
        const res = await sendParentMessage({ title: title.trim(), content: content.trim() });
        setIsSending(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Announcement published to all parent dashboards.");
            setTitle("");
            setContent("");
            router.refresh();
        }
    };

    return (
        <div className="space-y-6">
            {/* Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-6 md:p-8 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2">
                    <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        School Communications &amp; Guardians
                    </span>
                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-black tracking-tight text-slate-900">
                        Parent Portal &amp; Announcements
                    </h1>
                    <p className="text-sm md:text-base text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Manage registered parent accounts, student-guardian links, and school-wide announcements for{" "}
                        <span className="font-bold text-primary">{schoolName}</span>.
                    </p>
                </div>

                {/* Sub-Tab Segmented Switcher */}
                <div className="inline-flex items-center p-1 rounded-xl bg-primary/[0.06] border border-primary/15 self-start lg:self-auto shrink-0">
                    <button
                        type="button"
                        onClick={() => setActiveTab("directory")}
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                            activeTab === "directory"
                                ? "bg-primary text-white shadow-sm"
                                : "text-slate-700 hover:text-primary hover:bg-white/80"
                        }`}
                    >
                        Parent Directory ({stats.totalParents})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("broadcast")}
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                            activeTab === "broadcast"
                                ? "bg-primary text-white shadow-sm"
                                : "text-slate-700 hover:text-primary hover:bg-white/80"
                        }`}
                    >
                        Announcements ({stats.totalBroadcasts})
                    </button>
                </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600">Registered Parents</p>
                    <p className="text-3xl sm:text-4xl font-black text-slate-900 mt-2 tabular-nums">
                        {stats.totalParents}
                    </p>
                    <p className="text-xs font-semibold text-primary mt-1">Verified guardians</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-700">Linked Wards</p>
                    <p className="text-3xl sm:text-4xl font-black text-emerald-900 mt-2 tabular-nums">
                        {stats.totalLinkedChildren}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">Students linked to parents</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-700">Unlinked Accounts</p>
                    <p className="text-3xl sm:text-4xl font-black text-amber-800 mt-2 tabular-nums">
                        {stats.unlinkedParents}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">Require ward connection</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-violet-700">Published Notices</p>
                    <p className="text-3xl sm:text-4xl font-black text-violet-900 mt-2 tabular-nums">
                        {stats.totalBroadcasts}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">School broadcasts</p>
                </div>
            </div>

            {/* SUB-TAB 1: PARENT DIRECTORY */}
            {activeTab === "directory" && (
                <div className="space-y-4">
                    {/* Onboarding Link Card */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="max-w-xl">
                            <h2 className="text-sm font-bold text-slate-900">
                                Parent Self-Onboarding Portal Link
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Share this URL with guardians so they can create their Parent Portal account and connect their children&apos;s admission numbers.
                            </p>
                        </div>
                        <div className="w-full lg:w-[460px] shrink-0">
                            <CopyLinkWidget link={parentRegUrl} themePrimary={themePrimary} />
                        </div>
                    </div>

                    {/* Search & Filter Toolbar */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 self-start">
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
                                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                                        linkFilter === tab.key
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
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
                                className="h-9 bg-white border-slate-200 rounded-lg text-xs pr-12"
                            />
                            {parentSearch && (
                                <button
                                    type="button"
                                    onClick={() => setParentSearch("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400 hover:text-slate-700"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Parents Directory Table */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Registered Parents Directory
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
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
            )}

            {/* SUB-TAB 2: ANNOUNCEMENTS */}
            {activeTab === "broadcast" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Compose Announcement Form */}
                    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200">
                            <h2 className="text-base font-bold text-slate-900">
                                Compose Announcement
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Delivered immediately to all {stats.totalParents} registered parent portal accounts.
                            </p>
                        </div>

                        <form onSubmit={handleSendBroadcast} className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Quick Templates
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {QUICK_TEMPLATES.map((tpl) => (
                                        <button
                                            key={tpl.label}
                                            type="button"
                                            onClick={() => {
                                                setTitle(tpl.title);
                                                setContent(tpl.body);
                                            }}
                                            className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
                                        >
                                            {tpl.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold text-slate-700">
                                    Subject / Headline <span className="text-rose-500">*</span>
                                </Label>
                                <Input
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="e.g. Notice of Mid-Term Assessment"
                                    className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    disabled={isSending}
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Announcement Body <span className="text-rose-500">*</span>
                                    </Label>
                                    <span className="text-[11px] text-slate-400 tabular-nums">
                                        {content.length} chars
                                    </span>
                                </div>
                                <textarea
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    placeholder="Write clear details for parents and guardians..."
                                    className="w-full min-h-[180px] p-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-slate-50 disabled:text-slate-500 leading-relaxed"
                                    disabled={isSending}
                                    required
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                {(title || content) && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={isSending}
                                        onClick={() => {
                                            setTitle("");
                                            setContent("");
                                        }}
                                        className="h-10 px-3 text-xs font-semibold text-slate-500"
                                    >
                                        Clear
                                    </Button>
                                )}
                                <Button
                                    type="submit"
                                    disabled={isSending}
                                    className="h-10 px-5 rounded-lg text-xs font-semibold text-white"
                                    style={{ backgroundColor: themePrimary }}
                                >
                                    {isSending ? "Publishing..." : "Publish Announcement"}
                                </Button>
                            </div>
                        </form>
                    </div>

                    {/* Published Announcements History */}
                    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Published Announcements
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Archive of school notices and parent read receipts.
                                </p>
                            </div>

                            {broadcasts.length > 0 && (
                                <div className="w-full sm:w-56">
                                    <Input
                                        value={broadcastSearch}
                                        onChange={(e) => setBroadcastSearch(e.target.value)}
                                        placeholder="Filter announcements..."
                                        className="h-9 bg-white border-slate-200 rounded-lg text-xs"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                            {filteredBroadcasts.length === 0 ? (
                                <div className="py-16 px-6 text-center">
                                    <p className="text-sm font-semibold text-slate-700">
                                        {broadcasts.length === 0
                                            ? "No announcements published yet"
                                            : "No announcements match your search"}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        {broadcasts.length === 0
                                            ? "Use the composer on the left to send your first school-wide parent notice."
                                            : "Try clearing the filter keyword above."}
                                    </p>
                                </div>
                            ) : (
                                filteredBroadcasts.map((msg) => {
                                    const readCount = msg._count?.reads ?? 0;
                                    const readPct =
                                        stats.totalParents > 0
                                            ? Math.min(
                                                  100,
                                                  Math.round(
                                                      (readCount / stats.totalParents) * 100
                                                  )
                                              )
                                            : 0;

                                    return (
                                        <div
                                            key={msg.id}
                                            className="p-6 hover:bg-slate-50/50 transition-colors space-y-2.5"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    {msg.title}
                                                </h3>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums">
                                                        Read by {readCount}/{stats.totalParents} (
                                                        {readPct}%)
                                                    </span>
                                                    <span className="text-xs text-slate-400">
                                                        {new Date(
                                                            msg.createdAt
                                                        ).toLocaleDateString(undefined, {
                                                            month: "short",
                                                            day: "numeric",
                                                            year: "numeric",
                                                        })}
                                                    </span>
                                                </div>
                                            </div>
                                            <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                                                {msg.content}
                                            </p>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
