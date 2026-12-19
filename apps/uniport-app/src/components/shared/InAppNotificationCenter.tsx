import { useEffect, useState } from "react";
import {
    ArrowUpRight,
    Bell,
    CheckCheck,
    Download,
    Eye,
    FileText,
    RefreshCw,
    Search,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS, resolveAbsolutePortalUrl } from "../../lib/portalEndpoints";
import {
    markAllUniPortNotificationsRead,
    markUniPortNotificationRead,
    refreshUniPortNotificationsNow,
    subscribeUniPortNotifications,
    type PortalNotificationItem,
} from "../../lib/uniportNotificationService";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { SectionSkeleton } from "./SectionSkeleton";

interface InAppNotificationCenterProps {
    session: PortalSessionState;
    campusId?: string;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onUnreadCountChanged?: (unread: number) => void;
    onNavigateTarget?: (routeTab: string) => void;
}

export function InAppNotificationCenter({
    session,
    onOpenDocument,
    onUnreadCountChanged,
    onNavigateTarget,
}: InAppNotificationCenterProps) {
    const [notifications, setNotifications] = useState<PortalNotificationItem[]>([]);
    const [filter, setFilter] = useState<"ALL" | "UNREAD" | "ALERTS" | "NOTICES">("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [markingId, setMarkingId] = useState<string | null>(null);

    useEffect(() => {
        const unsub = subscribeUniPortNotifications((snap) => {
            setNotifications(snap.notifications);
            setLoading(snap.loading);
            setError(snap.error);
            if (snap.lastSyncedAt !== null) {
                onUnreadCountChanged?.(snap.unreadCount);
            }
        });
        void refreshUniPortNotificationsNow(true);
        return unsub;
    }, [onUnreadCountChanged]);

    const handleMarkRead = async (item: PortalNotificationItem) => {
        setMarkingId(item.id);
        try {
            await markUniPortNotificationRead(item, session);
        } finally {
            setMarkingId(null);
        }
    };

    const handleMarkAllRead = async () => {
        await markAllUniPortNotificationsRead(session);
    };

    const handleOpenAttachment = (item: PortalNotificationItem, autoDownload: boolean) => {
        if (!item.attachment) return;
        const basePath =
            item.source === "DIRECTOR_CIRCULAR"
                ? PORTAL_ENDPOINTS.DIRECTOR_ANNOUNCEMENT_DOWNLOAD(item.id, !autoDownload)
                : PORTAL_ENDPOINTS.ANNOUNCEMENT_DOWNLOAD(item.id, !autoDownload);
        const url = resolveAbsolutePortalUrl(basePath);
        if (autoDownload) armNextPreviewAutoSave();
        onOpenDocument(
            {
                title: item.title,
                subtitle: item.attachment.fileName,
                filename: item.attachment.fileName || "attachment",
                mimeType: item.attachment.mimeType || "application/octet-stream",
                offlineBlobId: `notif_att:${item.id}`,
                offlineScope: `notif:${session.user.id}`,
            },
            () => portalFetchBlob(url, { token: session.token })
        );
    };

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    const isNoticeSource = (src: string) =>
        src === "DIRECTOR_CIRCULAR" || src === "SCHOOL_ANNOUNCEMENT";
    const alertsCount = notifications.filter((n) => !isNoticeSource(n.source)).length;
    const noticesCount = notifications.filter((n) => isNoticeSource(n.source)).length;

    const filtered = notifications.filter((n) => {
        if (filter === "UNREAD" && n.isRead) return false;
        if (filter === "ALERTS" && isNoticeSource(n.source)) return false;
        if (filter === "NOTICES" && !isNoticeSource(n.source)) return false;
        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            if (!`${n.title || ""} ${n.body || ""} ${n.senderName || ""} ${n.category || ""}`.toLowerCase().includes(q)) {
                return false;
            }
        }
        return true;
    });

    const sourceBadgeLabel = (item: PortalNotificationItem) => {
        if (item.category) return item.category;
        if (item.source === "DIRECTOR_CIRCULAR") return "Director Circular";
        if (item.source === "SCHOOL_ANNOUNCEMENT") return "School Notice";
        if (item.source === "ASSESSMENT_ALERT") return "Assessment";
        if (item.source === "FINANCE_ALERT") return "Billing";
        return "Portal Alert";
    };

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 sm:p-5 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary dark:bg-sky-500/15 dark:text-sky-300 flex items-center justify-center">
                            <Bell className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                Notification Center &amp; Live Alerts
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {unreadCount > 0
                                    ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"} • System push active`
                                    : "All caught up • System push active"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {(
                            [
                                { id: "ALL", label: `All (${notifications.length})` },
                                { id: "UNREAD", label: `Unread (${unreadCount})` },
                                { id: "ALERTS", label: `Alerts (${alertsCount})` },
                                { id: "NOTICES", label: `Notices (${noticesCount})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilter(tab.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${filter === tab.id
                                        ? "bg-primary text-white border-primary"
                                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={() => void handleMarkAllRead()}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                            >
                                <CheckCheck className="w-3.5 h-3.5" />
                                Mark All Read
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => void refreshUniPortNotificationsNow(true)}
                            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                            title="Refresh"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                        </button>
                    </div>
                </div>

                <div className="relative max-w-sm">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search notifications, approvals, circulars..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                    />
                </div>
            </div>

            {loading && notifications.length === 0 ? (
                <SectionSkeleton variant="directory" label="Loading notifications" />
            ) : error && notifications.length === 0 ? (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-5 text-xs text-rose-700 dark:text-rose-200">
                    {error}
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                    No notifications found in this view.
                </div>
            ) : (
                <div className="space-y-3">
                    {filtered.map((item) => (
                        <div
                            key={item.id}
                            className={`rounded-2xl border p-4 sm:p-5 space-y-2.5 transition ${!item.isRead
                                    ? "border-primary/40 dark:border-sky-400/40 bg-primary/[0.03] dark:bg-sky-500/10"
                                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224]"
                                }`}
                        >
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {!item.isRead && (
                                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                        )}
                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                            {sourceBadgeLabel(item)}
                                        </span>
                                        {item.senderName && (
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                                {item.senderName}
                                            </span>
                                        )}
                                    </div>
                                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                        {item.title}
                                    </h4>
                                </div>
                                <span className="text-[11px] text-slate-400 shrink-0">
                                    {new Date(item.createdAt).toLocaleString()}
                                </span>
                            </div>

                            {item.body && (
                                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                                    {item.body}
                                </p>
                            )}

                            <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    {item.attachment && (
                                        <>
                                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                                                <FileText className="w-3.5 h-3.5 text-primary dark:text-sky-300" />
                                                {item.attachment.fileName}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenAttachment(item, false)}
                                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                                            >
                                                <Eye className="w-3.5 h-3.5" /> Preview
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenAttachment(item, true)}
                                                className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold inline-flex items-center gap-1"
                                            >
                                                <Download className="w-3.5 h-3.5" /> Download
                                            </button>
                                        </>
                                    )}
                                    {onNavigateTarget && item.routeTab && item.routeTab !== "notifications" && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!item.isRead) void handleMarkRead(item);
                                                onNavigateTarget(item.routeTab!);
                                            }}
                                            className="px-3 py-1.5 rounded-lg border border-primary/25 dark:border-sky-400/30 text-primary dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1 hover:bg-primary/5 dark:hover:bg-sky-500/10"
                                        >
                                            Open <ArrowUpRight className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                {!item.isRead && (
                                    <button
                                        type="button"
                                        disabled={markingId === item.id}
                                        onClick={() => void handleMarkRead(item)}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                        <CheckCheck className="w-3.5 h-3.5" />
                                        Mark Read
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
