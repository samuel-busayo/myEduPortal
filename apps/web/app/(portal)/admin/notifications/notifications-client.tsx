"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    AdminNotificationCategory,
    AdminNotificationItem,
    AdminNotificationPriority,
    markDirectorAnnouncementReadByAdmin,
} from "@/app/actions/admin-notifications";
import { formatBytes } from "@/lib/announcements";
import { Download, FileText, Megaphone, X } from "lucide-react";
import {
    ADMIN_NOTIF_SYNC_EVENT,
    getReadAdminNotificationIds,
    markAdminNotificationRead,
    markAllAdminNotificationsRead,
    toggleAdminNotificationRead,
} from "@/lib/admin-notification-read-state";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
    schoolName: string;
    themePrimary?: string;
    initialNotifications: AdminNotificationItem[];
}

function formatRelativeDate(iso: string): string {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

export function AdminNotificationsClient({
    schoolName,
    themePrimary = "#1d4ed8",
    initialNotifications,
}: Props) {
    const router = useRouter();
    const [isRefreshing, startTransition] = useTransition();
    const [readIds, setReadIds] = useState<Set<string>>(new Set());
    const [activeFilter, setActiveFilter] = useState<
        "ALL" | "UNREAD" | AdminNotificationCategory
    >("ALL");
    const [priorityFilter, setPriorityFilter] = useState<"ALL" | AdminNotificationPriority>(
        "ALL"
    );
    const [searchQuery, setSearchQuery] = useState("");
    const [activeDirective, setActiveDirective] = useState<AdminNotificationItem | null>(null);

    useEffect(() => {
        const sync = () => setReadIds(getReadAdminNotificationIds());
        sync();
        window.addEventListener(ADMIN_NOTIF_SYNC_EVENT, sync);
        return () => window.removeEventListener(ADMIN_NOTIF_SYNC_EVENT, sync);
    }, []);

    const summary = useMemo(() => {
        const unreadCount = initialNotifications.filter((n) => !readIds.has(n.id)).length;
        const urgentCount = initialNotifications.filter(
            (n) => n.priority === "urgent"
        ).length;
        const approvalsCount = initialNotifications.filter(
            (n) => n.category === "Approvals"
        ).length;
        return {
            total: initialNotifications.length,
            unreadCount,
            urgentCount,
            approvalsCount,
        };
    }, [initialNotifications, readIds]);

    const filteredNotifications = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return initialNotifications.filter((n) => {
            const isRead = readIds.has(n.id);
            if (activeFilter === "UNREAD" && isRead) return false;
            if (
                activeFilter !== "ALL" &&
                activeFilter !== "UNREAD" &&
                n.category !== activeFilter
            ) {
                return false;
            }
            if (priorityFilter !== "ALL" && n.priority !== priorityFilter) return false;
            if (q) {
                const hay = `${n.title} ${n.description} ${n.announcementBody || ""} ${
                    n.senderName || ""
                } ${n.category}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [initialNotifications, readIds, activeFilter, priorityFilter, searchQuery]);

    const openDirectiveModal = (notif: AdminNotificationItem) => {
        markAdminNotificationRead(notif.id);
        setReadIds(getReadAdminNotificationIds());
        void markDirectorAnnouncementReadByAdmin(notif.id);
        setActiveDirective(notif);
    };

    const handleMarkAllRead = () => {
        const allIds = initialNotifications.map((n) => n.id);
        markAllAdminNotificationsRead(allIds);
        setReadIds(getReadAdminNotificationIds());
        initialNotifications
            .filter((n) => n.category === "Director Directives")
            .forEach((n) => void markDirectorAnnouncementReadByAdmin(n.id));
        toast.success("All notifications marked as read.");
    };

    const handleToggleRead = (id: string) => {
        const wasRead = readIds.has(id);
        toggleAdminNotificationRead(id);
        setReadIds(getReadAdminNotificationIds());
        if (!wasRead && id.startsWith("director-announcement-")) {
            void markDirectorAnnouncementReadByAdmin(id);
        }
    };

    const handleRefresh = () => {
        startTransition(() => {
            router.refresh();
        });
    };

    const priorityStyle = (priority: AdminNotificationPriority) => {
        if (priority === "urgent") {
            return {
                label: "Action Required",
                className: "bg-rose-50 text-rose-700 border-rose-200",
            };
        }
        if (priority === "attention") {
            return {
                label: "Needs Attention",
                className: "bg-amber-50 text-amber-700 border-amber-200",
            };
        }
        return {
            label: "Activity",
            className: "bg-slate-100 text-slate-600 border-slate-200",
        };
    };

    return (
        <div className="space-y-6 pb-14 max-w-5xl mx-auto">
            {/* Hero Page Header */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Operational Feed &amp; Approvals
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        Notifications Center
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Operational alerts, score &amp; report approvals, parent onboarding notices, and academic calendar reminders for{" "}
                        <span className="font-bold text-primary">{schoolName}</span>.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="h-10 px-4 rounded-xl text-xs font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50"
                    >
                        {isRefreshing ? "Refreshing..." : "Refresh Feed"}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={summary.unreadCount === 0}
                        className="h-10 px-4 rounded-xl text-xs font-bold text-white bg-primary hover:bg-primary/90 shadow-sm disabled:opacity-50"
                    >
                        Mark All as Read
                    </Button>
                </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Unread Notices</p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                        {summary.unreadCount}
                    </p>
                    <p className="text-xs font-semibold text-primary mt-1">Awaiting review</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-rose-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Action Required</p>
                    <p className="text-2xl sm:text-3xl font-black text-rose-900 mt-2 tabular-nums">
                        {summary.urgentCount}
                    </p>
                    <p className="text-xs font-semibold text-rose-700 mt-1">High priority tasks</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Pending Approvals</p>
                    <p className="text-2xl sm:text-3xl font-black text-amber-800 mt-2 tabular-nums">
                        {summary.approvalsCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">Teacher score submissions</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Total Feed Items</p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-2 tabular-nums">
                        {summary.total}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">Recent 7-day activity</p>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Category Tabs */}
                    <div className="inline-flex flex-wrap items-center rounded-xl bg-primary/[0.06] border border-primary/15 p-1 gap-1">
                        {(
                            [
                                { key: "ALL", label: "All" },
                                { key: "UNREAD", label: `Unread (${summary.unreadCount})` },
                                { key: "Approvals", label: "Approvals" },
                                { key: "Director Directives", label: "Director Directives" },
                                { key: "Academics", label: "Academics" },
                                { key: "Parents & Billing", label: "Parents & Billing" },
                                { key: "System", label: "System" },
                            ] as const
                        ).map((tab) => {
                            const active = activeFilter === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveFilter(tab.key)}
                                    className={cn(
                                        "px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors",
                                        active
                                            ? "bg-primary text-white shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80 font-semibold"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Priority + Search */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <select
                            value={priorityFilter}
                            onChange={(e) => setPriorityFilter(e.target.value as any)}
                            className="h-11 bg-white border border-slate-200 rounded-xl px-3.5 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        >
                            <option value="ALL">All Priorities</option>
                            <option value="urgent">Action Required</option>
                            <option value="attention">Needs Attention</option>
                            <option value="info">Activity &amp; Updates</option>
                        </select>

                        <div className="relative w-full sm:w-64">
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter notifications..."
                                className="h-11 bg-white border-slate-200 focus:border-primary rounded-xl text-sm font-medium pr-12"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 hover:text-slate-800"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Notifications List */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 shadow-xs">
                {filteredNotifications.length === 0 ? (
                    <div className="py-16 px-6 text-center">
                        <p className="text-base font-bold text-slate-800">
                            {initialNotifications.length === 0
                                ? "You are all caught up"
                                : "No notifications match your current filter"}
                        </p>
                        <p className="text-sm text-slate-600 mt-1">
                            {initialNotifications.length === 0
                                ? "There are no pending score approvals, ungraded scripts, or calendar alerts right now."
                                : "Try switching back to All notifications or clearing your search query."}
                        </p>
                    </div>
                ) : (
                    filteredNotifications.map((notif) => {
                        const isRead = readIds.has(notif.id);
                        const pBadge = priorityStyle(notif.priority);

                        return (
                            <div
                                key={notif.id}
                                className={cn(
                                    "p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors",
                                    isRead ? "bg-white hover:bg-slate-50/60" : "bg-primary/[0.03] hover:bg-primary/[0.06]"
                                )}
                            >
                                <div className="flex items-start gap-3.5 min-w-0">
                                    {/* Unread indicator dot */}
                                    <span
                                        className={cn(
                                            "mt-1.5 h-2.5 w-2.5 rounded-full shrink-0",
                                            isRead ? "bg-slate-300" : "bg-primary"
                                        )}
                                    />

                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span
                                                className={cn(
                                                    "inline-block px-2.5 py-0.5 rounded-md text-xs font-bold border",
                                                    pBadge.className
                                                )}
                                            >
                                                {pBadge.label}
                                            </span>
                                            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                                {notif.category}
                                            </span>
                                            <span className="text-xs font-semibold text-slate-500">
                                                &bull; {formatRelativeDate(notif.createdAt)}
                                            </span>
                                        </div>

                                        <h3
                                            className={cn(
                                                "text-sm sm:text-base leading-snug",
                                                isRead
                                                    ? "font-semibold text-slate-700"
                                                    : "font-black text-slate-900"
                                            )}
                                        >
                                            {notif.title}
                                        </h3>

                                        <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
                                            {notif.description}
                                        </p>

                                        {notif.senderName && (
                                            <p className="text-xs font-semibold text-indigo-700">
                                                From: {notif.senderName}
                                            </p>
                                        )}

                                        {notif.attachment && (
                                            <div className="pt-1 flex flex-wrap items-center gap-2">
                                                <a
                                                    href={notif.attachment.downloadUrl}
                                                    download={notif.attachment.fileName}
                                                    onClick={() => {
                                                        markAdminNotificationRead(notif.id);
                                                        setReadIds(getReadAdminNotificationIds());
                                                        if (notif.id.startsWith("director-announcement-")) {
                                                            void markDirectorAnnouncementReadByAdmin(notif.id);
                                                        }
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors"
                                                >
                                                    <Download className="w-3.5 h-3.5" />
                                                    <span>{notif.attachment.fileName}</span>
                                                    <span className="opacity-75">
                                                        ({formatBytes(notif.attachment.fileSize)})
                                                    </span>
                                                </a>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0 pl-6 sm:pl-0">
                                    <button
                                        type="button"
                                        onClick={() => handleToggleRead(notif.id)}
                                        className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                    >
                                        {isRead ? "Mark unread" : "Mark read"}
                                    </button>
                                    {notif.category === "Director Directives" ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => openDirectiveModal(notif)}
                                            className="h-9 px-4 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 shadow-xs"
                                        >
                                            {notif.actionLabel}
                                        </Button>
                                    ) : (
                                        <Button
                                            asChild
                                            variant="outline"
                                            size="sm"
                                            onClick={() => markAdminNotificationRead(notif.id)}
                                            className="h-9 px-4 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 shadow-xs"
                                        >
                                            <Link href={notif.href}>{notif.actionLabel}</Link>
                                        </Button>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Director Directive Detail Modal */}
            {activeDirective && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                    <Megaphone className="w-5 h-5" />
                                </div>
                                <div>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                                        Director Directive
                                    </span>
                                    <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1.5">
                                        {activeDirective.title}
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        From{" "}
                                        <span className="font-bold text-slate-700">
                                            {activeDirective.senderName || "School Director"}
                                        </span>{" "}
                                        &bull;{" "}
                                        {new Date(activeDirective.createdAt).toLocaleString(undefined, {
                                            dateStyle: "medium",
                                            timeStyle: "short",
                                        })}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveDirective(null)}
                                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                                aria-label="Close directive dialog"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {activeDirective.announcementBody ? (
                            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 sm:p-5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                                {activeDirective.announcementBody}
                            </div>
                        ) : (
                            <p className="text-sm text-slate-600 italic">
                                This directive contains an attached briefing document below.
                            </p>
                        )}

                        {activeDirective.attachment && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                        <FileText className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-900 truncate">
                                            {activeDirective.attachment.fileName}
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            {formatBytes(activeDirective.attachment.fileSize)}
                                        </p>
                                    </div>
                                </div>
                                <a
                                    href={activeDirective.attachment.downloadUrl}
                                    download={activeDirective.attachment.fileName}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm shrink-0"
                                >
                                    <Download className="w-4 h-4" />
                                    Download Attachment
                                </a>
                            </div>
                        )}

                        <div className="flex justify-end pt-1">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setActiveDirective(null)}
                                className="rounded-xl text-xs font-bold"
                            >
                                Close
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

