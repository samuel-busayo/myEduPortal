"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    Bell,
    Calendar,
    CheckCheck,
    Download,
    FileText,
    MailOpen,
    Megaphone,
    Paperclip,
    RefreshCw,
    Search,
    UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    StudentNotificationCategory,
    StudentNotificationItem,
    StudentNotificationPriority,
} from "@/app/actions/student-notifications";
import {
    STUDENT_NOTIF_SYNC_EVENT,
    getReadStudentNotificationIds,
    markAllStudentNotificationsRead,
    markStudentNotificationRead,
    toggleStudentNotificationRead,
} from "@/lib/student-notification-read-state";
import { formatBytes } from "@/lib/announcements";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
    schoolName: string;
    studentName: string;
    className: string;
    themePrimary?: string;
    initialNotifications: StudentNotificationItem[];
}

function formatRelativeDate(iso: string): string {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    if (diffMs < 0) {
        return date.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    }
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

export function StudentNotificationsClient({
    schoolName,
    studentName,
    className,
    initialNotifications,
}: Props) {
    const router = useRouter();
    const [isRefreshing, startTransition] = useTransition();
    const [readIds, setReadIds] = useState<Set<string>>(new Set());
    const [activeFilter, setActiveFilter] = useState<
        "ALL" | "UNREAD" | StudentNotificationCategory
    >("ALL");
    const [priorityFilter, setPriorityFilter] = useState<"ALL" | StudentNotificationPriority>(
        "ALL"
    );
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedAnnouncement, setSelectedAnnouncement] =
        useState<StudentNotificationItem | null>(null);

    useEffect(() => {
        const sync = () => setReadIds(getReadStudentNotificationIds());
        sync();
        window.addEventListener(STUDENT_NOTIF_SYNC_EVENT, sync);
        return () => window.removeEventListener(STUDENT_NOTIF_SYNC_EVENT, sync);
    }, []);

    const summary = useMemo(() => {
        const unreadCount = initialNotifications.filter((n) => !readIds.has(n.id)).length;
        const urgentCount = initialNotifications.filter(
            (n) => n.priority === "urgent"
        ).length;
        const resultsCount = initialNotifications.filter(
            (n) => n.category === "Results & Grading" || n.category === "Reports & Calendar"
        ).length;
        const announcementsCount = initialNotifications.filter(
            (n) => n.category === "Announcements"
        ).length;
        return {
            total: initialNotifications.length,
            unreadCount,
            urgentCount,
            resultsCount,
            announcementsCount,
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
                const hay = `${n.title} ${n.description} ${n.category} ${
                    n.attachment?.fileName || ""
                }`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [initialNotifications, readIds, activeFilter, priorityFilter, searchQuery]);

    const handleMarkAllRead = () => {
        const allIds = initialNotifications.map((n) => n.id);
        markAllStudentNotificationsRead(allIds);
        setReadIds(getReadStudentNotificationIds());
        toast.success("All notifications marked as read.");
    };

    const handleToggleRead = (id: string) => {
        toggleStudentNotificationRead(id);
        setReadIds(getReadStudentNotificationIds());
    };

    const handleOpenAnnouncement = (notif: StudentNotificationItem) => {
        markStudentNotificationRead(notif.id);
        setReadIds(getReadStudentNotificationIds());
        setSelectedAnnouncement(notif);
    };

    const handleRefresh = () => {
        startTransition(() => {
            router.refresh();
        });
    };

    const priorityStyle = (priority: StudentNotificationPriority) => {
        if (priority === "urgent") {
            return {
                label: "Action Required",
                className: "bg-rose-50 text-rose-700 border-rose-200",
            };
        }
        if (priority === "attention") {
            return {
                label: "Important",
                className: "bg-amber-50 text-amber-800 border-amber-200",
            };
        }
        return {
            label: "Update",
            className: "bg-indigo-50 text-indigo-700 border-indigo-200",
        };
    };

    return (
        <div className="space-y-6 pb-14 max-w-6xl mx-auto animate-in fade-in duration-300">
            {/* Hero Page Header */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            <Bell className="h-3 w-3" /> Student Activity Feed
                        </span>
                        {className && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {className}
                            </span>
                        )}
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                        Student Notifications Center
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Stay on top of school announcements, live CBT examinations, assignment deadlines, graded results, study e-notes, and official report card releases for{" "}
                        <span className="font-bold text-slate-900">{studentName}</span> at{" "}
                        <span className="font-bold text-primary">{schoolName}</span>.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                        asChild
                        variant="outline"
                        className="h-10 px-3.5 rounded-xl text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                        <Link href="/student">
                            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Dashboard
                        </Link>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="h-10 px-4 rounded-xl text-xs font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50"
                    >
                        <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", isRefreshing && "animate-spin")} />
                        {isRefreshing ? "Refreshing..." : "Refresh Feed"}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={summary.unreadCount === 0}
                        className="h-10 px-4 rounded-xl text-xs font-bold text-white bg-primary hover:bg-primary/90 shadow-sm disabled:opacity-50"
                    >
                        <CheckCheck className="h-3.5 w-3.5 mr-1.5" />
                        Mark All as Read
                    </Button>
                </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Unread Alerts
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5 tabular-nums">
                        {summary.unreadCount}
                    </p>
                    <p className="text-xs font-semibold text-primary mt-1">New updates for you</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-rose-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                        Action Required
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-rose-900 mt-1.5 tabular-nums">
                        {summary.urgentCount}
                    </p>
                    <p className="text-xs font-semibold text-rose-700 mt-1">
                        Live exams, retakes &amp; deadlines
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        School Notices
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1.5 tabular-nums">
                        {summary.announcementsCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-700 mt-1">
                        Admin announcements &amp; files
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                        Total Activity
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-1.5 tabular-nums">
                        {summary.total}
                    </p>
                    <p className="text-xs font-semibold text-slate-700 mt-1">
                        Recent academic updates
                    </p>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    {/* Category Tabs */}
                    <div className="inline-flex flex-wrap items-center rounded-xl bg-primary/[0.06] border border-primary/15 p-1 gap-1">
                        {(
                            [
                                { key: "ALL", label: "All" },
                                { key: "UNREAD", label: `Unread (${summary.unreadCount})` },
                                { key: "Announcements", label: `Announcements (${summary.announcementsCount})` },
                                { key: "Assessments", label: "Assessments" },
                                { key: "Results & Grading", label: "Results & Grading" },
                                { key: "E-Notes & Study", label: "E-Notes & Study" },
                                { key: "Reports & Calendar", label: "Reports & Calendar" },
                            ] as const
                        ).map((tab) => {
                            const active = activeFilter === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveFilter(tab.key)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-bold transition-colors",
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
                            className="h-10 bg-white border border-slate-200 rounded-xl px-3.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        >
                            <option value="ALL">All Priorities</option>
                            <option value="urgent">Action Required</option>
                            <option value="attention">Important</option>
                            <option value="info">Updates &amp; Study</option>
                        </select>

                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search notifications..."
                                className="h-10 pl-9 pr-12 bg-white border-slate-200 focus:border-primary rounded-xl text-xs sm:text-sm font-medium text-slate-900"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 hover:text-slate-900"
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
                                ? "You are all caught up!"
                                : "No notifications match your current filter"}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1">
                            {initialNotifications.length === 0
                                ? "There are no pending exams, assignment deadlines, or new announcements right now."
                                : "Try switching back to All notifications or clearing your search query."}
                        </p>
                    </div>
                ) : (
                    filteredNotifications.map((notif) => {
                        const isRead = readIds.has(notif.id);
                        const pBadge = priorityStyle(notif.priority);
                        const isAnnouncement = notif.category === "Announcements";

                        return (
                            <div
                                key={notif.id}
                                className={cn(
                                    "p-4 sm:p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors",
                                    isRead
                                        ? "bg-white hover:bg-slate-50/70"
                                        : "bg-primary/[0.03] hover:bg-primary/[0.06]"
                                )}
                            >
                                <div className="flex items-start gap-3.5 min-w-0">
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
                                                    "inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold border",
                                                    pBadge.className
                                                )}
                                            >
                                                {pBadge.label}
                                            </span>
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                                                {notif.category}
                                            </span>
                                            {notif.attachment && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                    <Paperclip className="h-3 w-3" />{" "}
                                                    {notif.attachment.fileName}
                                                </span>
                                            )}
                                            <span className="text-xs font-semibold text-slate-600">
                                                &bull; {formatRelativeDate(notif.createdAt)}
                                            </span>
                                        </div>

                                        <h3
                                            className={cn(
                                                "text-sm sm:text-base leading-snug",
                                                isRead
                                                    ? "font-semibold text-slate-800"
                                                    : "font-black text-slate-900"
                                            )}
                                        >
                                            {notif.title}
                                        </h3>

                                        <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
                                            {notif.description}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0 flex-wrap">
                                    <button
                                        type="button"
                                        onClick={() => handleToggleRead(notif.id)}
                                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                    >
                                        {isRead ? "Mark unread" : "Mark read"}
                                    </button>

                                    {notif.attachment && (
                                        <a
                                            href={notif.attachment.downloadUrl}
                                            download={notif.attachment.fileName}
                                            onClick={() => markStudentNotificationRead(notif.id)}
                                            className="h-9 px-3.5 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white inline-flex items-center gap-1.5 shadow-2xs"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            Download File
                                        </a>
                                    )}

                                    {isAnnouncement ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleOpenAnnouncement(notif)}
                                            className="h-9 px-4 rounded-xl text-xs font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 shadow-xs"
                                        >
                                            {notif.actionLabel}
                                        </Button>
                                    ) : (
                                        <Button
                                            asChild
                                            variant="outline"
                                            size="sm"
                                            onClick={() => markStudentNotificationRead(notif.id)}
                                            className="h-9 px-4 rounded-xl text-xs font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 shadow-xs"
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

            {/* Announcement Details Modal */}
            <Dialog
                open={Boolean(selectedAnnouncement)}
                onOpenChange={(open) => !open && setSelectedAnnouncement(null)}
            >
                {selectedAnnouncement && (
                    <DialogContent className="sm:max-w-[560px] bg-white rounded-3xl p-0 border-none shadow-2xl overflow-hidden">
                        <div className="p-6 border-b flex items-center gap-4 bg-primary text-white">
                            <div className="p-2.5 bg-white/20 rounded-2xl shrink-0">
                                <Megaphone className="h-6 w-6 text-white" />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[11px] font-black uppercase tracking-widest text-white/80">
                                    Official School Announcement
                                </span>
                                <DialogTitle className="text-lg sm:text-xl font-black text-white leading-tight mt-0.5">
                                    {selectedAnnouncement.title}
                                </DialogTitle>
                                <DialogDescription className="sr-only">
                                    School announcement details
                                </DialogDescription>
                            </div>
                        </div>

                        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 pb-3 border-b border-slate-200">
                                <span className="inline-flex items-center gap-1.5 text-slate-900">
                                    <UserCheck className="h-4 w-4 text-primary" />
                                    {selectedAnnouncement.senderName || "School Administration"}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <Calendar className="h-4 w-4 text-slate-500" />
                                    {new Date(selectedAnnouncement.createdAt).toLocaleDateString(
                                        "en-GB",
                                        {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                        }
                                    )}
                                </span>
                            </div>

                            {selectedAnnouncement.announcementBody && (
                                <p className="text-sm font-medium text-slate-900 whitespace-pre-line leading-relaxed">
                                    {selectedAnnouncement.announcementBody}
                                </p>
                            )}

                            {selectedAnnouncement.attachment && (
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                                            <FileText className="h-5 w-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs sm:text-sm font-black text-slate-900 truncate">
                                                {selectedAnnouncement.attachment.fileName}
                                            </p>
                                            <p className="text-xs font-bold text-slate-700">
                                                {formatBytes(selectedAnnouncement.attachment.fileSize)}{" "}
                                                • Attached Document
                                            </p>
                                        </div>
                                    </div>

                                    <a
                                        href={selectedAnnouncement.attachment.downloadUrl}
                                        download={selectedAnnouncement.attachment.fileName}
                                        className="h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
                                    >
                                        <Download className="h-3.5 w-3.5" />
                                        Download File
                                    </a>
                                </div>
                            )}
                        </div>

                        <DialogFooter className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
                            <Button
                                type="button"
                                onClick={() => setSelectedAnnouncement(null)}
                                className="rounded-xl h-10 px-6 font-bold text-xs"
                            >
                                <MailOpen className="mr-2 h-4 w-4" /> Close Notice
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
