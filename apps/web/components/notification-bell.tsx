"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { getUnreadParentMessagesCount } from "@/app/actions/parent-messages";
import { getAdminNotifications } from "@/app/actions/admin-notifications";
import { getStudentNotifications } from "@/app/actions/student-notifications";
import { getTeacherNotifications } from "@/app/actions/teacher-notifications";
import {
    ADMIN_NOTIF_SYNC_EVENT,
    getReadAdminNotificationIds,
} from "@/lib/admin-notification-read-state";
import {
    STUDENT_NOTIF_SYNC_EVENT,
    getReadStudentNotificationIds,
} from "@/lib/student-notification-read-state";
import {
    TEACHER_NOTIF_SYNC_EVENT,
    getReadTeacherNotificationIds,
} from "@/lib/teacher-notification-read-state";
import { cn } from "@/lib/utils";

interface NotificationBellProps {
    role: string;
}

export function NotificationBell({ role }: NotificationBellProps) {
    const pathname = usePathname();
    const [unreadCount, setUnreadCount] = useState(0);
    const [adminNotificationIds, setAdminNotificationIds] = useState<string[]>([]);
    const [studentNotificationIds, setStudentNotificationIds] = useState<string[]>([]);
    const [teacherNotificationIds, setTeacherNotificationIds] = useState<string[]>([]);

    const upperRole = role.toUpperCase();
    const isParent = upperRole === "PARENT";
    const isAdmin =
        upperRole === "ADMIN" || upperRole === "SUPER" || upperRole === "SUPERADMIN";
    const isStudent = upperRole === "STUDENT";
    const isTeacher = upperRole === "TEACHER" || upperRole === "CLASS-TEACHER";

    const recomputeAdminUnread = useCallback((ids: string[]) => {
        const readSet = getReadAdminNotificationIds();
        const unread = ids.filter((id) => !readSet.has(id)).length;
        setUnreadCount(unread);
    }, []);

    const recomputeStudentUnread = useCallback((ids: string[]) => {
        const readSet = getReadStudentNotificationIds();
        const unread = ids.filter((id) => !readSet.has(id)).length;
        setUnreadCount(unread);
    }, []);

    const recomputeTeacherUnread = useCallback((ids: string[]) => {
        const readSet = getReadTeacherNotificationIds();
        const unread = ids.filter((id) => !readSet.has(id)).length;
        setUnreadCount(unread);
    }, []);

    useEffect(() => {
        if (isParent) {
            const checkParentUnread = async () => {
                try {
                    const res = await getUnreadParentMessagesCount();
                    if (res && typeof res.count === "number") {
                        setUnreadCount(res.count);
                    }
                } catch {
                    // Ignore transient network errors
                }
            };
            checkParentUnread();
            const interval = setInterval(checkParentUnread, 60000);
            return () => clearInterval(interval);
        }

        if (isAdmin) {
            const fetchAdminNotifs = async () => {
                try {
                    const res = await getAdminNotifications();
                    if (res.success) {
                        const ids = res.notifications.map((n) => n.id);
                        setAdminNotificationIds(ids);
                        recomputeAdminUnread(ids);
                    }
                } catch {
                    // Ignore transient network errors
                }
            };

            fetchAdminNotifs();
            const interval = setInterval(fetchAdminNotifs, 60000);
            return () => clearInterval(interval);
        }

        if (isStudent) {
            const fetchStudentNotifs = async () => {
                try {
                    const res = await getStudentNotifications();
                    if (res.success) {
                        const ids = res.notifications.map((n) => n.id);
                        setStudentNotificationIds(ids);
                        recomputeStudentUnread(ids);
                    }
                } catch {
                    // Ignore transient network errors
                }
            };

            fetchStudentNotifs();
            const interval = setInterval(fetchStudentNotifs, 60000);
            return () => clearInterval(interval);
        }

        if (isTeacher) {
            const fetchTeacherNotifs = async () => {
                try {
                    const res = await getTeacherNotifications();
                    if (res.success) {
                        const ids = res.notifications.map((n) => n.id);
                        setTeacherNotificationIds(ids);
                        recomputeTeacherUnread(ids);
                    }
                } catch {
                    // Ignore transient network errors
                }
            };

            fetchTeacherNotifs();
            const interval = setInterval(fetchTeacherNotifs, 60000);
            return () => clearInterval(interval);
        }
    }, [
        isParent,
        isAdmin,
        isStudent,
        isTeacher,
        pathname,
        recomputeAdminUnread,
        recomputeStudentUnread,
        recomputeTeacherUnread,
    ]);

    // Sync immediately whenever notifications are marked read/unread on the page
    useEffect(() => {
        if (!isAdmin && !isStudent && !isTeacher) return;
        const onSync = () => {
            if (isAdmin) recomputeAdminUnread(adminNotificationIds);
            if (isStudent) recomputeStudentUnread(studentNotificationIds);
            if (isTeacher) recomputeTeacherUnread(teacherNotificationIds);
        };
        if (isAdmin) window.addEventListener(ADMIN_NOTIF_SYNC_EVENT, onSync);
        if (isStudent) window.addEventListener(STUDENT_NOTIF_SYNC_EVENT, onSync);
        if (isTeacher) window.addEventListener(TEACHER_NOTIF_SYNC_EVENT, onSync);
        window.addEventListener("storage", onSync);
        return () => {
            if (isAdmin) window.removeEventListener(ADMIN_NOTIF_SYNC_EVENT, onSync);
            if (isStudent) window.removeEventListener(STUDENT_NOTIF_SYNC_EVENT, onSync);
            if (isTeacher) window.removeEventListener(TEACHER_NOTIF_SYNC_EVENT, onSync);
            window.removeEventListener("storage", onSync);
        };
    }, [
        isAdmin,
        isStudent,
        isTeacher,
        adminNotificationIds,
        studentNotificationIds,
        teacherNotificationIds,
        recomputeAdminUnread,
        recomputeStudentUnread,
        recomputeTeacherUnread,
    ]);

    if (isAdmin) {
        const isActive = pathname === "/admin/notifications";
        return (
            <Link
                href="/admin/notifications"
                title={
                    unreadCount > 0
                        ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                        : "Notifications"
                }
                aria-label="School Admin Notifications"
                className={cn(
                    "relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0",
                    isActive
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
            >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center border border-white tabular-nums">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </Link>
        );
    }

    if (isTeacher) {
        const isActive = pathname === "/teacher/notifications";
        return (
            <Link
                href="/teacher/notifications"
                title={
                    unreadCount > 0
                        ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                        : "Teacher Notifications"
                }
                aria-label="Teacher Notifications"
                className={cn(
                    "relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0",
                    isActive
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
            >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center border border-white tabular-nums">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </Link>
        );
    }

    if (isStudent) {
        const isActive = pathname === "/student/notifications";
        return (
            <Link
                href="/student/notifications"
                title={
                    unreadCount > 0
                        ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                        : "Student Notifications"
                }
                aria-label="Student Notifications"
                className={cn(
                    "relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0",
                    isActive
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
            >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center border border-white tabular-nums">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </Link>
        );
    }

    if (isParent) {
        const isActive = pathname === "/parent/dashboard/notifications";
        return (
            <Link
                href="/parent/dashboard/notifications"
                title="Notifications"
                aria-label="Parent Notifications"
                className={cn(
                    "relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0",
                    isActive
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
            >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center border border-white tabular-nums">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </Link>
        );
    }

    return (
        <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400">
            <Bell className="h-4 w-4" />
        </div>
    );
}
