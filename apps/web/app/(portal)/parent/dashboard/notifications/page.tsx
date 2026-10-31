"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Megaphone, MessageSquare, Calendar, Loader2, MailOpen, AlertCircle, ArrowLeft } from "lucide-react";
import { getParentMessagesForParent, markMessageAsRead } from "@/app/actions/parent-messages";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function ParentNotificationsPage() {
    const router = useRouter();
    const [messages, setMessages] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedMessage, setSelectedMessage] = useState<any>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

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
            // Optimistically update local state
            setMessages(prev =>
                prev.map(m => (m.id === msg.id ? { ...m, isRead: true } : m))
            );
            
            // Mark read on server
            try {
                await markMessageAsRead(msg.id);
                // Trigger refresh so the layout bell count updates
                router.refresh();
            } catch (e) {
                console.error("Failed to mark message read on server:", e);
            }
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            {/* Header banner */}
            <div className="relative overflow-hidden rounded-2xl bg-white shadow-sm border border-slate-200 p-5 sm:p-6 flex items-center gap-4">
                <Button size="icon" variant="ghost" className="h-10 w-10 rounded-xl shrink-0" asChild>
                    <Link href="/parent/dashboard">
                        <ArrowLeft className="h-5 w-5 text-slate-600" />
                    </Link>
                </Button>
                <div>
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                        <Megaphone className="h-3.5 w-3.5" /> Communications
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                        Notifications Center
                    </h1>
                    <p className="text-slate-500 mt-1 font-medium text-xs">Read announcements, directives, and notifications sent from the school administration.</p>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-20 space-y-4">
                    <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                        <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                    <h4 className="text-xl font-bold text-slate-800 uppercase tracking-tight">Fetching Notifications...</h4>
                </div>
            ) : messages.length > 0 ? (
                <div className="max-w-4xl mx-auto space-y-4">
                    {messages.map((msg) => (
                        <button
                            key={msg.id}
                            onClick={() => handleOpenMessage(msg)}
                            className={`w-full text-left p-5 border rounded-3xl transition-all duration-300 flex items-start gap-4 hover:shadow-md ${
                                msg.isRead 
                                    ? "bg-white border-slate-150 text-slate-700" 
                                    : "bg-primary/5 border-primary/20 text-slate-900 shadow-sm ring-1 ring-primary/5"
                            }`}
                        >
                            <div className={`p-3 rounded-2xl shrink-0 ${
                                msg.isRead ? "bg-slate-100 text-slate-400" : "bg-primary/10 text-primary"
                            }`}>
                                <MessageSquare className="h-5 w-5" />
                            </div>
                            <div className="flex-1 space-y-1.5 min-w-0">
                                <div className="flex items-center justify-between gap-3">
                                    <h3 className="font-extrabold text-sm sm:text-base truncate">{msg.title}</h3>
                                    {!msg.isRead && (
                                        <span className="h-2 w-2 rounded-full bg-primary shrink-0 animate-ping"></span>
                                    )}
                                </div>
                                <p className="text-xs sm:text-sm text-slate-500 font-semibold line-clamp-2 leading-relaxed">
                                    {msg.content}
                                </p>
                                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">
                                    <Calendar className="h-3.5 w-3.5" />
                                    {new Date(msg.createdAt).toLocaleDateString(undefined, {
                                        month: "long",
                                        day: "numeric",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit"
                                    })}
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            ) : (
                <Card className="rounded-[2rem] border-slate-150 shadow-sm p-12 text-center text-slate-500 italic max-w-xl mx-auto mt-6">
                    <div className="flex flex-col items-center justify-center space-y-4">
                        <div className="p-4 bg-slate-100 rounded-full text-slate-400">
                            <AlertCircle className="h-10 w-10" />
                        </div>
                        <div>
                            <p className="font-bold text-slate-700 text-lg">Inbox is Empty</p>
                            <p className="text-xs text-slate-400 font-medium mt-1">You have not received any school announcements or broadcasts yet.</p>
                        </div>
                    </div>
                </Card>
            )}

            {/* Notification Details Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                {selectedMessage && (
                    <DialogContent className="sm:max-w-[550px] bg-white rounded-3xl p-0 border-none shadow-2xl overflow-hidden animate-in fade-in duration-300">
                        {/* Header Banner */}
                        <div className="p-6 border-b flex items-center gap-4 bg-primary text-white">
                            <div className="p-2.5 bg-white/20 rounded-2xl shrink-0">
                                <Megaphone className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-primary-foreground/60">Announcements</span>
                                <DialogTitle className="text-lg font-black text-white leading-tight mt-0.5">{selectedMessage.title}</DialogTitle>
                            </div>
                        </div>

                        {/* Content Body */}
                        <div className="p-6 space-y-4 max-h-[350px] overflow-y-auto custom-scrollbar">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                <Calendar className="h-3.5 w-3.5" />
                                {new Date(selectedMessage.createdAt).toLocaleDateString(undefined, {
                                    month: "long",
                                    day: "numeric",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit"
                                })}
                            </div>
                            <p className="text-sm font-semibold text-slate-700 whitespace-pre-line leading-relaxed">
                                {selectedMessage.content}
                            </p>
                        </div>

                        {/* Footer Controls */}
                        <DialogFooter className="p-4 bg-slate-50 border-t flex justify-end shrink-0">
                            <Button
                                type="button"
                                onClick={() => setIsDialogOpen(false)}
                                className="rounded-xl h-10 px-6 font-bold"
                            >
                                <MailOpen className="mr-2 h-4 w-4" /> Close Announcement
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
