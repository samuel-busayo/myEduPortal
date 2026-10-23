import { useEffect } from "react";
import { RotateCcw, Award, X, Play, ArrowRight, AlertTriangle } from "lucide-react";
import { AssessmentNotification } from "../lib/sync";

interface NotificationToastProps {
  toasts: AssessmentNotification[];
  onDismiss: (id: string) => void;
  onRetake: (examId: string) => void;
  onViewHistory: (examId?: string) => void;
}

export function NotificationToast({
  toasts,
  onDismiss,
  onRetake,
  onViewHistory,
}: NotificationToastProps) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed top-6 right-6 z-50 flex flex-col gap-3 max-w-md w-[calc(100vw-3rem)] pointer-events-none select-none">
      {toasts.map((toast) => (
        <SingleToastItem
          key={toast.id || `${toast.type}_${toast.examId}_${toast.createdAt}`}
          toast={toast}
          onDismiss={onDismiss}
          onRetake={onRetake}
          onViewHistory={onViewHistory}
        />
      ))}
    </div>
  );
}

function SingleToastItem({
  toast,
  onDismiss,
  onRetake,
  onViewHistory,
}: {
  toast: AssessmentNotification;
  onDismiss: (id: string) => void;
  onRetake: (examId: string) => void;
  onViewHistory: (examId?: string) => void;
}) {
  const isRetake = toast.type === "RETAKE_RESET";
  const toastId = toast.id || `${toast.type}_${toast.examId}`;

  // Auto-dismiss after 9 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toastId);
    }, 9000);
    return () => clearTimeout(timer);
  }, [toastId, onDismiss]);

  return (
    <div className="pointer-events-auto bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden animate-in slide-in-from-top-4 duration-300 transition-all hover:scale-[1.01]">
      {/* Top accent indicator stripe */}
      <div
        className={`h-1.5 w-full ${
          isRetake
            ? "bg-gradient-to-r from-amber-500 via-orange-500 to-red-500"
            : "bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"
        }`}
      />

      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          {/* Icon Badge */}
          <div
            className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs ${
              isRetake
                ? "bg-amber-50 border-amber-200 text-amber-600 animate-pulse"
                : "bg-emerald-50 border-emerald-200 text-emerald-600"
            }`}
          >
            {isRetake ? <RotateCcw className="h-5 w-5" /> : <Award className="h-5 w-5" />}
          </div>

          {/* Text Content */}
          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  isRetake
                    ? "bg-amber-100/70 border-amber-200 text-amber-800"
                    : "bg-emerald-100/70 border-emerald-200 text-emerald-800"
                }`}
              >
                {isRetake ? "Retake Required" : "Assessment Graded"}
              </span>

              <button
                onClick={() => onDismiss(toastId)}
                className="h-6 w-6 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors"
                title="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <h4 className="text-sm font-black text-slate-900 mt-1 line-clamp-1">
              {toast.title}
            </h4>

            {isRetake && toast.reason ? (
              <div className="mt-1.5 p-2 bg-amber-50/80 rounded-xl border border-amber-200/60 text-[11px] text-amber-900 leading-snug">
                <span className="font-bold flex items-center gap-1 text-[10px] uppercase tracking-wider text-amber-700 mb-0.5">
                  <AlertTriangle className="h-3 w-3" /> Examiner Note:
                </span>
                &ldquo;{toast.reason}&rdquo;
              </div>
            ) : (
              <p className="text-xs text-slate-600 mt-1 font-medium leading-relaxed">
                {toast.message}
              </p>
            )}

            {/* Action Buttons */}
            <div className="mt-3.5 flex items-center gap-2">
              {isRetake ? (
                <button
                  onClick={() => {
                    onDismiss(toastId);
                    if (toast.examId) {
                      onRetake(toast.examId);
                    }
                  }}
                  className="flex-1 h-9 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md shadow-amber-600/20 active:scale-95 transition-all"
                >
                  <Play className="h-3 w-3 fill-white" /> Retake Now
                </button>
              ) : (
                <button
                  onClick={() => {
                    onDismiss(toastId);
                    onViewHistory(toast.examId || undefined);
                  }}
                  className="flex-1 h-9 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-95 transition-all"
                >
                  View in History <ArrowRight className="h-3 w-3" />
                </button>
              )}

              <button
                onClick={() => onDismiss(toastId)}
                className="h-9 px-3 text-slate-400 hover:text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-100 transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
