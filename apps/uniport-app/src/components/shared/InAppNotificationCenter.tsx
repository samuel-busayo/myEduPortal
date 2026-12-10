import { useCallback, useEffect, useState } from "react";
import {
    Bell,
    CheckCheck,
    Download,
    Eye,
    FileText,
    Loader2,
    RefreshCw,
    Search,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { portalFetch, portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS, resolveAbsolutePortalUrl } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";

interface InAppNotificationCenterProps {
    session: PortalSessionState;
    campusId?: string;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onUnreadCountChanged?: (unread: number) => void;
}

export function InAppNotificationCenter({
    session,
    campusId,
    onOpenDocument,
    onUnreadCountChanged,
}: InAppNotificationCenterProps) {
    const [notifications, setNotifications] = useState<any[]>([]);
    const [filter, setFilter] = useState<"ALL" | "UNREAD" | "DIRECTOR" | "SCHOOL">("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [markingId, setMarkingId] = useState<string | null>(null);

    const loadNotifications = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetch<{ notifications: any[]; unreadCount: number }>(
                PORTAL_ENDPOINTS.NOTIFICATIONS(campusId),
                { token: session.token, campusId }
            );
            const list = res?.notifications || [];
            setNotifications(list);
            onUnreadCountChanged?.(res?.unreadCount ?? list.filter((n) => !n.isRead).length);
        } catch (err: any) {
            setError(err?.message || "Failed to load notifications.");
        } finally {
            setLoading(false);
        }
    }, [campusId, onUnreadCountChanged, session.token]);

    useEffect(() => {
        void loadNotifications();
    }, [loadNotifications]);

    const handleMarkRead = async (item: any) => {
        setMarkingId(item.id);
        try {
            await portalFetch(PORTAL_ENDPOINTS.NOTIFICATIONS(campusId), {
                method: "POST",
                token: session.token,
                body: JSON.stringify(
                    item.source === "DIRECTOR_CIRCULAR"
                        ? { action: "MARK_DIRECTOR_READ", announcementId: item.id }
                        : { messageId: item.id }
                ),
            });
            setNotifications((prev) => {
                const updated = prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n));
                onUnreadCountChanged?.(updated.filter((n) => !n.isRead).length);
                return updated;
            });
        } catch {
            // Non-blocking
        } finally {
            setMarkingId(null);
        }
    };

    const handleMarkAllParentRead = async () => {
        try {
            await portalFetch(PORTAL_ENDPOINTS.NOTIFICATIONS(campusId), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({ markAll: true }),
            });
            setNotifications((prev) => {
                const updated = prev.map((n) =>
                    n.source === "SCHOOL_ANNOUNCEMENT" ? { ...n, isRead: true } : n
                );
                onUnreadCountChanged?.(updated.filter((n) => !n.isRead).length);
                return updated;
            });
        } catch {
            // Ignore offline
        }
    };

    const handleOpenAttachment = (item: any, autoDownload: boolean) => {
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
            },
            () => portalFetchBlob(url, { token: session.token })
        );
    };

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    const directorCount = notifications.filter((n) => n.source === "DIRECTOR_CIRCULAR").length;
    const schoolCount = notifications.length - directorCount;
    const filtered = notifications.filter((n) => {
        if (filter === "UNREAD" && n.isRead) return false;
        if (filter === "DIRECTOR" && n.source !== "DIRECTOR_CIRCULAR") return false;
        if (filter === "SCHOOL" && n.source === "DIRECTOR_CIRCULAR") return false;
        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            if (!`${n.title || ""} ${n.body || ""} ${n.senderName || ""}`.toLowerCase().includes(q)) {
                return false;
            }
        }
        return true;
    });

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center">
                            <Bell className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                School Notifications &amp; Circulars
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {unreadCount > 0
                                    ? `${unreadCount} unread message${unreadCount === 1 ? "" : "s"}`
                                    : "All caught up"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {(
                            [
                                { id: "ALL", label: `All (${notifications.length})` },
                                { id: "UNREAD", label: `Unread (${unreadCount})` },
                                { id: "DIRECTOR", label: `Directives (${directorCount})` },
                                { id: "SCHOOL", label: `Notices (${schoolCount})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilter(tab.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                    filter === tab.id
                                        ? "bg-primary text-white border-primary"
                                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                        {unreadCount > 0 && session.user.role === "PARENT" && (
                            <button
                                type="button"
                                onClick={() => void handleMarkAllParentRead()}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                            >
                                <CheckCheck className="w-3.5 h-3.5" />
                                Mark All Read
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => void loadNotifications()}
                            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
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
                        placeholder="Search notifications, circulars, senders..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                    />
                </div>
            </div>

            {loading && notifications.length === 0 ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading notifications...
                </div>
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
                            className={`rounded-2xl border p-4 sm:p-5 space-y-2.5 transition ${
                                !item.isRead
                                    ? "border-primary/40 dark:border-primary-accent/50 bg-primary/[0.03] dark:bg-primary/15"
                                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                            }`}
                        >
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {!item.isRead && (
                                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                        )}
                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                            {item.source === "DIRECTOR_CIRCULAR"
                                                ? "Director Circular"
                                                : "School Notice"}
                                        </span>
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                            {item.senderName}
                                        </span>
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
                                {item.attachment ? (
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                                            <FileText className="w-3.5 h-3.5 text-primary dark:text-primary-accent" />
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
                                    </div>
                                ) : (
                                    <div />
                                )}

                                {!item.isRead && (
                                    <button
                                        type="button"
                                        disabled={markingId === item.id}
                                        onClick={() => void handleMarkRead(item)}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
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

