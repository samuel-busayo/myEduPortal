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
} from "@/app/actions/admin-notifications";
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
                const hay = `${n.title} ${n.description} ${n.category}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [initialNotifications, readIds, activeFilter, priorityFilter, searchQuery]);

    const handleMarkAllRead = () => {
        const allIds = initialNotifications.map((n) => n.id);
        markAllAdminNotificationsRead(allIds);
        setReadIds(getReadAdminNotificationIds());
        toast.success("All notifications marked as read.");
    };

    const handleToggleRead = (id: string) => {
        toggleAdminNotificationRead(id);
        setReadIds(getReadAdminNotificationIds());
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
            {/* Page Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        School Administration
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                        Notifications Center
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Operational alerts, score &amp; report approvals, parent onboarding notices, and academic calendar reminders for{" "}
                        <span className="font-semibold text-slate-700">{schoolName}</span>.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="h-9 px-3.5 rounded-lg text-xs font-semibold border-slate-200 text-slate-700 bg-white"
                    >
                        {isRefreshing ? "Refreshing..." : "Refresh"}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={summary.unreadCount === 0}
                        className="h-9 px-4 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                        style={{ backgroundColor: themePrimary }}
                    >
                        Mark All as Read
                    </Button>
                </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Unread Notices</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {summary.unreadCount}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Action Required</p>
                    <p className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
                        {summary.urgentCount}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Pending Approvals</p>
                    <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                        {summary.approvalsCount}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Total Feed Items</p>
                    <p className="text-2xl font-bold text-slate-700 mt-1 tabular-nums">
                        {summary.total}
                    </p>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Category Tabs */}
                    <div className="inline-flex flex-wrap items-center rounded-lg bg-slate-100 p-1 gap-0.5">
                        {(
                            [
                                { key: "ALL", label: "All" },
                                { key: "UNREAD", label: `Unread (${summary.unreadCount})` },
                                { key: "Approvals", label: "Approvals" },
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
                                        "px-3 py-1.5 rounded-md text-xs font-semibold transition-colors",
                                        active
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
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
                            className="h-9 bg-white border border-slate-200 rounded-lg px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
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
                                className="h-9 bg-white border-slate-200 rounded-lg text-xs pr-12"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400 hover:text-slate-700"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Notifications List */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                {filteredNotifications.length === 0 ? (
                    <div className="py-16 px-6 text-center">
                        <p className="text-sm font-semibold text-slate-800">
                            {initialNotifications.length === 0
                                ? "You are all caught up"
                                : "No notifications match your current filter"}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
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
                                    isRead ? "bg-white hover:bg-slate-50/60" : "bg-slate-50/50 hover:bg-slate-50"
                                )}
                            >
                                <div className="flex items-start gap-3.5 min-w-0">
                                    {/* Unread indicator dot */}
                                    <span
                                        className={cn(
                                            "mt-1.5 h-2 w-2 rounded-full shrink-0",
                                            isRead ? "bg-slate-200" : "bg-primary"
                                        )}
                                        style={
                                            !isRead
                                                ? { backgroundColor: themePrimary }
                                                : undefined
                                        }
                                    />

                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span
                                                className={cn(
                                                    "inline-block px-2 py-0.5 rounded text-[11px] font-semibold border",
                                                    pBadge.className
                                                )}
                                            >
                                                {pBadge.label}
                                            </span>
                                            <span className="text-[11px] font-semibold text-slate-500">
                                                {notif.category}
                                            </span>
                                            <span className="text-[11px] text-slate-400">
                                                &bull; {formatRelativeDate(notif.createdAt)}
                                            </span>
                                        </div>

                                        <h3
                                            className={cn(
                                                "text-sm leading-snug",
                                                isRead
                                                    ? "font-semibold text-slate-700"
                                                    : "font-bold text-slate-900"
                                            )}
                                        >
                                            {notif.title}
                                        </h3>

                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            {notif.description}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0">
                                    <button
                                        type="button"
                                        onClick={() => handleToggleRead(notif.id)}
                                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                    >
                                        {isRead ? "Mark unread" : "Mark read"}
                                    </button>
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        onClick={() => markAdminNotificationRead(notif.id)}
                                        className="h-8 px-3.5 rounded-lg text-xs font-semibold border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                                    >
                                        <Link href={notif.href}>{notif.actionLabel}</Link>
                                    </Button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}

