"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Megaphone, MessageSquare, Paperclip } from "lucide-react";
import { getParentMessagesForParent } from "@/app/actions/parent-messages";

interface NewMessagePopupProps {
    role: string;
}

export function NewMessagePopup({ role }: NewMessagePopupProps) {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [unreadMessage, setUnreadMessage] = useState<any>(null);

    const isParent = role.toUpperCase() === "PARENT";

    useEffect(() => {
        if (!isParent) return;

        const checkNewMessages = async () => {
            try {
                const res = await getParentMessagesForParent();
                if (res && res.messages && res.messages.length > 0) {
                    const firstUnread = res.messages.find((m: any) => !m.isRead);
                    if (firstUnread) {
                        const sessionKey = `announcement_popup_seen_${firstUnread.id}`;
                        const alreadyDismissed = sessionStorage.getItem(sessionKey);
                        if (!alreadyDismissed) {
                            setUnreadMessage(firstUnread);
                            setIsOpen(true);
                        }
                    }
                }
            } catch (e) {
                console.error("Failed to check new messages:", e);
            }
        };

        const timer = setTimeout(checkNewMessages, 1500);
        return () => clearTimeout(timer);
    }, [isParent]);

    const handleOpenNow = () => {
        if (unreadMessage) {
            sessionStorage.setItem(`announcement_popup_seen_${unreadMessage.id}`, "true");
        }
        setIsOpen(false);
        router.push("/parent/dashboard/notifications");
    };

    const handleDismissLater = () => {
        if (unreadMessage) {
            sessionStorage.setItem(`announcement_popup_seen_${unreadMessage.id}`, "true");
        }
        setIsOpen(false);
    };

    if (!isParent || !unreadMessage) return null;

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogContent className="sm:max-w-[480px] bg-white rounded-3xl p-0 border-none shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-350">
                <div className="p-6 border-b flex items-center gap-4 bg-primary text-white">
                    <div className="p-2.5 bg-white/20 rounded-2xl shrink-0">
                        <Megaphone className="h-6 w-6 text-white" />
                    </div>
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-white/80">
                            New Announcement
                        </span>
                        <DialogTitle className="text-lg font-black text-white leading-tight mt-0.5">
                            School Administration Broadcast
                        </DialogTitle>
                    </div>
                </div>

                <div className="p-6 space-y-4">
                    <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl flex gap-3">
                        <MessageSquare className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                        <div className="min-w-0">
                            <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight">
                                {unreadMessage.title}
                            </h4>
                            {unreadMessage.content && (
                                <p className="text-xs text-slate-700 font-medium mt-1.5 line-clamp-3 leading-relaxed">
                                    {unreadMessage.content}
                                </p>
                            )}
                            {unreadMessage.attachment && (
                                <p className="text-xs font-bold text-primary mt-2 inline-flex items-center gap-1.5">
                                    <Paperclip className="h-3.5 w-3.5" />
                                    Attachment: {unreadMessage.attachment.fileName}
                                </p>
                            )}
                        </div>
                    </div>
                    <DialogDescription className="text-xs text-slate-700 font-semibold text-center">
                        Would you like to open this broadcast in your Notification Center now?
                    </DialogDescription>
                </div>

                <DialogFooter className="p-5 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row gap-2.5 justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleDismissLater}
                        className="rounded-xl h-10 px-5 font-bold text-xs border-slate-300 text-slate-800"
                    >
                        Read Later
                    </Button>
                    <Button
                        type="button"
                        onClick={handleOpenNow}
                        className="bg-primary hover:bg-primary/95 text-white rounded-xl font-bold h-10 px-5 text-xs"
                    >
                        Open Notification Center
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
