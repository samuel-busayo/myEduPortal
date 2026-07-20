"use client";

import React, { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { getUnreadParentMessagesCount } from "@/app/actions/parent-messages";
import Link from "next/link";

interface NotificationBellProps {
    role: string;
}

export function NotificationBell({ role }: NotificationBellProps) {
    const [unreadCount, setUnreadCount] = useState(0);

    const isParent = role.toUpperCase() === "PARENT";

    useEffect(() => {
        if (!isParent) return;

        const checkUnread = async () => {
            try {
                const res = await getUnreadParentMessagesCount();
                if (res && typeof res.count === "number") {
                    setUnreadCount(res.count);
                }
            } catch (e) {
                console.error("Failed to check unread count:", e);
            }
        };

        checkUnread();

        // Check every 60 seconds for live updates
        const interval = setInterval(checkUnread, 60000);
        return () => clearInterval(interval);
    }, [isParent]);

    if (!isParent) {
        return (
            <div className="text-slate-350 relative">
                <Bell className="h-5 w-5" />
            </div>
        );
    }

    return (
        <Link 
            href="/parent/dashboard/notifications" 
            className="text-slate-400 hover:text-slate-600 relative p-1.5 hover:bg-slate-100 rounded-full transition-all duration-300 active:scale-95 shrink-0"
        >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center border-2 border-white animate-pulse">
                    {unreadCount}
                </span>
            )}
        </Link>
    );
}
