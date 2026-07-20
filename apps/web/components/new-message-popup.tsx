"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Megaphone, MessageSquare } from "lucide-react";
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
                    // Find the most recent unread message
                    const firstUnread = res.messages.find(m => !m.isRead);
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

        // Delay checking slightly to let the page load nicely
        const timer = setTimeout(checkNewMessages, 1500);
        return () => clearTimeout(timer);
    }, [isParent]);

    const handleOpenNow = () => {
        if (unreadMessage) {
            // Dismiss popup for current session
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
                {/* Header Banner */}
                <div className="p-6 border-b flex items-center gap-4 bg-primary text-white">
                    <div className="p-2.5 bg-white/20 rounded-2xl shrink-0">
                        <Megaphone className="h-6 w-6 text-white" />
                    </div>
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-primary-foreground/60">New Announcement</span>
                        <DialogTitle className="text-lg font-black text-white leading-tight mt-0.5">School Administration Broadcast</DialogTitle>
                    </div>
                </div>

                {/* Announcement Info */}
                <div className="p-6 space-y-4">
                    <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex gap-3">
                        <MessageSquare className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                        <div>
                            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-tight">{unreadMessage.title}</h4>
                            <p className="text-xs text-slate-500 font-semibold mt-1.5 line-clamp-3 leading-relaxed">
                                {unreadMessage.content}
                            </p>
                        </div>
                    </div>
                    <DialogDescription className="text-xs text-slate-400 font-semibold italic text-center">
                        Would you like to open this broadcast to read the details now or check it later?
                    </DialogDescription>
                </div>

                {/* Footer Controls */}
                <DialogFooter className="p-6 bg-slate-50 border-t flex flex-col-reverse sm:flex-row gap-3 justify-end">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={handleDismissLater}
                        className="rounded-xl h-11 px-6 font-bold"
                    >
                        Read Later
                    </Button>
                    <Button
                        type="button"
                        onClick={handleOpenNow}
                        className="bg-primary hover:bg-primary/95 text-white rounded-xl font-bold h-11 px-6"
                    >
                        Open Message Now
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
