"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    Megaphone,
    MessageSquare,
    Calendar,
    Loader2,
    MailOpen,
    ArrowLeft,
    Paperclip,
    Download,
    Search,
    CheckCircle2,
    UserCheck,
    FileText,
    X,
} from "lucide-react";
import {
    getParentMessagesForParent,
    markMessageAsRead,
} from "@/app/actions/parent-messages";
import { formatBytes } from "@/lib/announcements";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function ParentNotificationsPage() {
    const router = useRouter();
    const [messages, setMessages] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedMessage, setSelectedMessage] = useState<any>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [filterTab, setFilterTab] = useState<"ALL" | "UNREAD" | "ATTACHMENTS">("ALL");
    const [searchQuery, setSearchQuery] = useState("");

    const loadNotifications = async () => {
        setLoading(true);
        try {
            const res = await getParentMessagesForParent();
            if (res.error) {
                toast.error(res.error);
            } else if (res.messages) {
                setMessages(res.messages);
            }
        } catch (e) {
            console.error("Failed to load notifications:", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadNotifications();
    }, []);

    const handleOpenMessage = async (msg: any) => {
        setSelectedMessage(msg);
        setIsDialogOpen(true);

        if (!msg.isRead) {
            setMessages((prev) =>
                prev.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m))
            );

            try {
                await markMessageAsRead(msg.id);
                router.refresh();
            } catch (e) {
                console.error("Failed to mark message read on server:", e);
            }
        }
    };

    const handleMarkAllRead = async () => {
        const unread = messages.filter((m) => !m.isRead);
        if (unread.length === 0) return;
        setMessages((prev) => prev.map((m) => ({ ...m, isRead: true })));
        await Promise.all(unread.map((m) => markMessageAsRead(m.id).catch(() => {})));
        toast.success("All announcements marked as read.");
        router.refresh();
    };

    const stats = useMemo(() => {
        const unread = messages.filter((m) => !m.isRead).length;
        const withAttachments = messages.filter((m) => Boolean(m.attachment)).length;
        return {
            total: messages.length,
            unread,
            read: messages.length - unread,
            withAttachments,
        };
    }, [messages]);

    const filteredMessages = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return messages.filter((msg) => {
            if (filterTab === "UNREAD" && msg.isRead) return false;
            if (filterTab === "ATTACHMENTS" && !msg.attachment) return false;
            if (q) {
                const hay = `${msg.title} ${msg.content || ""} ${
                    msg.attachment?.fileName || ""
                }`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [messages, filterTab, searchQuery]);

    return (
        <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500 pb-12">
            {/* Hero Header */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary font-black text-[11px] uppercase tracking-wider border border-primary/20">
                            <Megaphone className="h-3.5 w-3.5" /> School Communications
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                        Parent Notification Center
                    </h1>
                    <p className="text-slate-700 font-medium text-xs sm:text-sm">
                        Read official school announcements, circulars, and download attached documents sent by the administration.
                    </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                    {stats.unread > 0 && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleMarkAllRead}
                            className="rounded-xl font-bold text-xs h-10 px-3.5 border-slate-300 text-slate-800"
                        >
                            <CheckCircle2 className="h-4 w-4 mr-1.5 text-emerald-600" />
                            Mark All Read
                        </Button>
                    )}
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-10 px-4 gap-2 border-slate-300 text-slate-800"
                    >
                        <Link href="/parent/dashboard">
                            <ArrowLeft className="h-4 w-4" /> Dashboard
                        </Link>
                    </Button>
                </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary p-4 sm:p-5 shadow-xs">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Total Notices</p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{stats.total}</p>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">School broadcasts</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-rose-600 p-4 sm:p-5 shadow-xs">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Unread</p>
                    <p className="text-2xl sm:text-3xl font-black text-rose-600 mt-1">{stats.unread}</p>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">Awaiting review</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 p-4 sm:p-5 shadow-xs">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Read</p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">{stats.read}</p>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">Acknowledged</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 p-4 sm:p-5 shadow-xs">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Attachments</p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{stats.withAttachments}</p>
                    <p className="text-xs font-semibold text-amber-700 mt-0.5">Downloadable files</p>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-1.5">
                    {(
                        [
                            { id: "ALL", label: `All (${stats.total})` },
                            { id: "UNREAD", label: `Unread (${stats.unread})` },
                            { id: "ATTACHMENTS", label: `With Files (${stats.withAttachments})` },
                        ] as const
                    ).map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setFilterTab(tab.id)}
                            className={cn(
                                "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border",
                                filterTab === tab.id
                                    ? "bg-slate-900 text-white border-slate-900"
                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="relative w-full sm:w-72">
                    <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search announcements..."
                        className="pl-9 pr-8 h-9 rounded-xl border-slate-300 text-xs font-medium text-slate-900"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="text-center py-20 space-y-3 bg-white rounded-3xl border border-slate-200">
                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                    <p className="text-sm font-black text-slate-800 uppercase tracking-wider">
                        Loading Announcements...
                    </p>
                </div>
            ) : filteredMessages.length > 0 ? (
                <div className="space-y-3.5">
                    {filteredMessages.map((msg) => (
                        <div
                            key={msg.id}
                            onClick={() => handleOpenMessage(msg)}
                            className={cn(
                                "cursor-pointer p-5 rounded-3xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-md",
                                msg.isRead
                                    ? "bg-white border-slate-200"
                                    : "bg-primary/[0.04] border-primary/30 shadow-xs"
                            )}
                        >
                            <div className="flex items-start gap-4 min-w-0">
                                <div
                                    className={cn(
                                        "h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 border",
                                        msg.isRead
                                            ? "bg-slate-100 text-slate-700 border-slate-200"
                                            : "bg-primary/10 text-primary border-primary/20"
                                    )}
                                >
                                    <MessageSquare className="h-5 w-5" />
                                </div>
                                <div className="space-y-1.5 min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {!msg.isRead && (
                                            <Badge className="bg-rose-600 text-white font-black text-[10px] uppercase px-2 py-0.5 rounded-md">
                                                New
                                            </Badge>
                                        )}
                                        {msg.attachment && (
                                            <Badge className="bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px] uppercase px-2.5 py-0.5 rounded-md flex items-center gap-1">
                                                <Paperclip className="h-3 w-3" /> {msg.attachment.fileName}
                                            </Badge>
                                        )}
                                        <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                                            <Calendar className="h-3.5 w-3.5" />
                                            {new Date(msg.createdAt).toLocaleDateString("en-GB", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            })}
                                        </span>
                                    </div>

                                    <h3 className="font-black text-slate-900 text-base leading-snug">
                                        {msg.title}
                                    </h3>

                                    {msg.content ? (
                                        <p className="text-xs sm:text-sm text-slate-700 font-medium line-clamp-2 leading-relaxed">
                                            {msg.content}
                                        </p>
                                    ) : (
                                        msg.attachment && (
                                            <p className="text-xs sm:text-sm text-slate-700 font-medium italic">
                                                Attached file: {msg.attachment.fileName} ({formatBytes(msg.attachment.fileSize)})
                                            </p>
                                        )
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                {msg.attachment && (
                                    <a
                                        href={`/api/announcements/${msg.id}/download`}
                                        download={msg.attachment.fileName}
                                        onClick={(e) => e.stopPropagation()}
                                        className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 shadow-2xs"
                                    >
                                        <Download className="h-3.5 w-3.5" />
                                        Download
                                    </a>
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="rounded-xl font-bold text-xs h-9 px-3.5 border-slate-300 text-slate-800"
                                >
                                    Read Full Notice
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="rounded-3xl bg-white border-2 border-dashed border-slate-300 p-14 text-center space-y-2">
                    <div className="h-12 w-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center mx-auto">
                        <Megaphone className="h-6 w-6" />
                    </div>
                    <p className="font-black text-slate-900 text-base">No announcements found</p>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium">
                        You have no announcements matching the current filter.
                    </p>
                </div>
            )}

            {/* Notification Details Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                {selectedMessage && (
                    <DialogContent className="sm:max-w-[580px] bg-white rounded-3xl p-0 border-none shadow-2xl overflow-hidden">
                        <div className="p-6 border-b flex items-center gap-4 bg-primary text-white">
                            <div className="p-2.5 bg-white/20 rounded-2xl shrink-0">
                                <Megaphone className="h-6 w-6 text-white" />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[11px] font-black uppercase tracking-widest text-white/80">
                                    Official School Announcement
                                </span>
                                <DialogTitle className="text-lg sm:text-xl font-black text-white leading-tight mt-0.5">
                                    {selectedMessage.title}
                                </DialogTitle>
                                <DialogDescription className="sr-only">
                                    Announcement details and attachment
                                </DialogDescription>
                            </div>
                        </div>

                        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 pb-3 border-b border-slate-200">
                                <span className="inline-flex items-center gap-1.5 text-slate-900">
                                    <UserCheck className="h-4 w-4 text-primary" />
                                    {selectedMessage.senderName || "School Administration"}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <Calendar className="h-4 w-4 text-slate-500" />
                                    {new Date(selectedMessage.createdAt).toLocaleDateString("en-GB", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </span>
                            </div>

                            {selectedMessage.content && (
                                <p className="text-sm font-medium text-slate-900 whitespace-pre-line leading-relaxed">
                                    {selectedMessage.content}
                                </p>
                            )}

                            {selectedMessage.attachment && (
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                                            <FileText className="h-5 w-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs sm:text-sm font-black text-slate-900 truncate">
                                                {selectedMessage.attachment.fileName}
                                            </p>
                                            <p className="text-xs font-bold text-slate-700">
                                                {formatBytes(selectedMessage.attachment.fileSize)} • Attached Document
                                            </p>
                                        </div>
                                    </div>

                                    <a
                                        href={`/api/announcements/${selectedMessage.id}/download`}
                                        download={selectedMessage.attachment.fileName}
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
                                onClick={() => setIsDialogOpen(false)}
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
