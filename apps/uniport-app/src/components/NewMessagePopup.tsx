import { Bell, CheckCheck, FileText, X } from "lucide-react";

interface PopupMessage {
    id: string;
    title: string;
    body: string;
    senderName?: string;
    createdAt: string;
    attachment?: { fileName: string } | null;
}

interface NewMessagePopupProps {
    message: PopupMessage | null;
    unreadCount: number;
    onViewMessages: () => void;
    onMarkRead: (id: string) => void;
    onDismiss: () => void;
}

/**
 * Mirrors Web Portal's startup NewMessagePopup when a Parent signs in with unread school announcements.
 */
export function NewMessagePopup({
    message,
    unreadCount,
    onViewMessages,
    onMarkRead,
    onDismiss,
}: NewMessagePopupProps) {
    if (!message) return null;

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border-2 border-primary/30 dark:border-primary/40 shadow-2xl overflow-hidden">
                <div className="px-5 py-4 bg-primary text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Bell className="w-4 h-4 shrink-0 text-secondary" />
                        <span className="text-xs font-bold uppercase tracking-wider truncate">
                            New School Announcement {unreadCount > 1 ? `(+${unreadCount - 1} more)` : ""}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onDismiss}
                        className="p-1 rounded-lg hover:bg-white/10"
                        aria-label="Close popup"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-5 space-y-3">
                    <div>
                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                            {message.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {message.senderName || "School Administration"} •{" "}
                            {new Date(message.createdAt).toLocaleDateString()}
                        </p>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {message.body}
                    </p>

                    {message.attachment && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                            <FileText className="w-3.5 h-3.5 text-primary dark:text-primary-accent shrink-0" />
                            <span className="truncate">{message.attachment.fileName}</span>
                        </div>
                    )}

                    <div className="pt-2 flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                onMarkRead(message.id);
                                onDismiss();
                            }}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5"
                        >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Mark Read
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onMarkRead(message.id);
                                onDismiss();
                                onViewMessages();
                            }}
                            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold"
                        >
                            Open Announcements
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

