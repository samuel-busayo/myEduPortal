export default function PortalLoading() {
    return (
        <div className="w-full space-y-6 animate-pulse pb-10 select-none">
            {/* Header banner skeleton */}
            <div className="h-32 rounded-3xl bg-slate-200/70 border border-slate-200/80" />

            {/* Quick Metrics / Grid skeleton */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {[...Array(6)].map((_, i) => (
                    <div key={i} className="h-28 rounded-2xl bg-slate-200/60 border border-slate-200/70" />
                ))}
            </div>

            {/* Content cards / Table skeleton */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 h-80 rounded-3xl bg-slate-200/50 border border-slate-200/60" />
                <div className="h-80 rounded-3xl bg-slate-200/50 border border-slate-200/60" />
            </div>
        </div>
    );
}
