"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    const message = error?.message || "";
    const isStaleAction =
      message.includes("Failed to find Server Action") ||
      message.includes("Server Action");

    if (isStaleAction && typeof window !== "undefined") {
      const reloadKey = "schmgt_stale_action_reloaded";
      const lastReload = Number(sessionStorage.getItem(reloadKey) || "0");
      if (Date.now() - lastReload > 15_000) {
        sessionStorage.setItem(reloadKey, String(Date.now()));
        window.location.reload();
      }
    }
  }, [error]);

  const handleRetry = () => {
    reset();
    router.refresh();
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
          <AlertTriangle className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Temporary Connection Issue
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            The portal could not complete this request due to a brief server or
            network interruption. Please try again.
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-primary text-white text-xs font-bold uppercase tracking-wider hover:bg-primary/90 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold uppercase tracking-wider hover:bg-slate-50 transition-colors"
          >
            Full Reload
          </button>
        </div>

        {error?.digest && (
          <p className="text-[11px] font-mono text-slate-400">
            Ref: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}

