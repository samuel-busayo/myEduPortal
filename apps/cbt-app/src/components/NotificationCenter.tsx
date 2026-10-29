import { useState, useMemo } from "react";
import {
  Bell,
  X,
  RotateCcw,
  Award,
  CheckCheck,
  Trash2,
  Clock,
  Play,
  ArrowRight,
  AlertTriangle,
  BellOff,
} from "lucide-react";

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: any[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onMarkRead: (id: string) => void;
  onDelete?: (id: string) => void;
  onRetake: (examId: string) => void;
  onViewHistory: (examId?: string) => void;
}

export function NotificationCenter({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  onMarkAllRead,
  onClearAll,
  onMarkRead,
  onDelete,
  onRetake,
  onViewHistory,
}: NotificationCenterProps) {
  const [filter, setFilter] = useState<"ALL" | "RETAKES" | "GRADES">("ALL");

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      if (filter === "RETAKES") return notif.type === "RETAKE_RESET";
      if (filter === "GRADES") return notif.type === "GRADED";
      return true;
    });
  }, [notifications, filter]);

  const retakeCount = useMemo(
    () => notifications.filter((n) => n.type === "RETAKE_RESET").length,
    [notifications]
  );
  const gradeCount = useMemo(
    () => notifications.filter((n) => n.type === "GRADED").length,
    [notifications]
  );

  const formatTime = (isoString?: string) => {
    if (!isoString) return "Recently";
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recently";
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300 border-l border-slate-100">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900 tracking-tight">
                  Notification Center
                </h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-500 text-white shadow-xs">
                    {unreadCount} New
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-semibold mt-0.5">
                Assessment resets, retakes & grading alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                onClick={onMarkAllRead}
                title="Mark all as read"
                className="h-8 px-2.5 rounded-xl text-[10px] font-bold text-slate-500 hover:text-indigo-600 hover:bg-white transition-all flex items-center gap-1 border border-transparent hover:border-slate-200"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mark read</span>
              </button>
            )}

            {notifications.length > 0 && (
              <button
                onClick={onClearAll}
                title="Clear all notifications"
                className="h-8 w-8 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all flex items-center justify-center"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}

            <button
              onClick={onClose}
              className="h-8 w-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 flex items-center justify-center transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="px-6 py-3 border-b border-slate-100 flex gap-2 shrink-0 bg-white">
          <button
            onClick={() => setFilter("ALL")}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              filter === "ALL"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-50 text-slate-500 hover:bg-slate-100"
            }`}
          >
            All <span>({notifications.length})</span>
          </button>
          <button
            onClick={() => setFilter("RETAKES")}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              filter === "RETAKES"
                ? "bg-amber-600 text-white shadow-xs"
                : "bg-amber-50 text-amber-700 hover:bg-amber-100/70"
            }`}
          >
            Retakes <span>({retakeCount})</span>
          </button>
          <button
            onClick={() => setFilter("GRADES")}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
              filter === "GRADES"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70"
            }`}
          >
            Graded <span>({gradeCount})</span>
          </button>
        </div>

        {/* Notification Items List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {filteredNotifications.length > 0 ? (
            filteredNotifications.map((notif) => {
              const isRetake = notif.type === "RETAKE_RESET";
              const isUnread = !notif.isRead;

              return (
                <div
                  key={notif.id}
                  onClick={() => onMarkRead(notif.id)}
                  className={`relative p-5 rounded-2xl border transition-all duration-200 ${
                    isUnread
                      ? isRetake
                        ? "bg-amber-50/40 border-amber-200/90 shadow-sm"
                        : "bg-emerald-50/40 border-emerald-200/90 shadow-sm"
                      : "bg-white border-slate-200/70 hover:border-slate-300"
                  }`}
                >
                  {/* Unread blue dot */}
                  {isUnread && (
                    <span className="absolute top-4 right-4 h-2.5 w-2.5 rounded-full bg-indigo-600 ring-4 ring-indigo-100" />
                  )}

                  {/* Top Bar inside card */}
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider ${
                        isRetake
                          ? "bg-amber-100 text-amber-800 border border-amber-200"
                          : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      }`}
                    >
                      {isRetake ? (
                        <>
                          <RotateCcw className="h-3 w-3" /> Retake Required
                        </>
                      ) : (
                        <>
                          <Award className="h-3 w-3" /> Graded
                        </>
                      )}
                    </span>

                    <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {formatTime(notif.createdAt)}
                    </span>
                  </div>

                  {/* Title */}
                  <h4 className="text-sm font-black text-slate-800 tracking-tight leading-snug">
                    {notif.title}
                  </h4>

                  {/* Message / Reason */}
                  {isRetake && notif.reason ? (
                    <div className="mt-2.5 p-3 bg-white/90 rounded-xl border border-amber-200/70 text-xs text-amber-950 space-y-1">
                      <p className="font-bold text-[10px] uppercase tracking-wider text-amber-700 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Reason for Retake
                      </p>
                      <p className="italic leading-relaxed">&ldquo;{notif.reason}&rdquo;</p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
                      {notif.message}
                    </p>
                  )}

                  {/* Score breakdown if Graded */}
                  {!isRetake && notif.score !== null && notif.score !== undefined && (
                    <div className="mt-2.5 p-3 bg-white/90 rounded-xl border border-emerald-200/70 flex items-center justify-between text-xs font-bold text-emerald-900">
                      <span>Score Obtained</span>
                      <span className="text-sm font-black text-emerald-700">
                        {notif.score} / {notif.maxScore ?? 100} ({notif.percentage ?? 0}%)
                      </span>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    {isRetake ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onMarkRead(notif.id);
                          onClose();
                          if (notif.examId) {
                            onRetake(notif.examId);
                          }
                        }}
                        className="flex-1 h-9 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      >
                        <Play className="h-3 w-3 fill-white" /> Retake Assessment
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onMarkRead(notif.id);
                          onClose();
                          onViewHistory(notif.examId || undefined);
                        }}
                        className="flex-1 h-9 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      >
                        View in History <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        title="Delete notification"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(notif.id);
                        }}
                        className="h-9 w-9 shrink-0 flex items-center justify-center rounded-xl border border-red-200 text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                </div>
              );
            })
          ) : (
            <div className="h-96 flex flex-col items-center justify-center text-center p-8">
              <div className="h-16 w-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-300 border border-slate-100 mb-4">
                <BellOff className="h-8 w-8" />
              </div>
              <h4 className="text-base font-black text-slate-700 uppercase tracking-tight">
                No Notifications
              </h4>
              <p className="text-xs text-slate-400 mt-1.5 max-w-xs leading-relaxed">
                {filter === "ALL"
                  ? "You're all caught up! Updates regarding assessment retakes and published grades will appear here."
                  : filter === "RETAKES"
                  ? "No assessment retakes are currently required."
                  : "No new graded assessment updates."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
