export default function PortalLoading() {
    return (
        <div
            className="w-full space-y-6 pb-12 select-none"
            aria-busy="true"
            aria-label="Loading portal workspace"
        >
            {/* Branded Circular Spinner Pill */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-xs">
                <div className="flex items-center gap-3">
                    <span
                        className="h-5 w-5 rounded-full border-[2.5px] border-primary/20 border-t-primary animate-spin shrink-0"
                        aria-hidden="true"
                    />
                    <span className="text-xs font-bold tracking-wide text-slate-700">
                        Loading workspace...
                    </span>
                </div>
                <span className="h-2.5 w-16 rounded-full bg-slate-200 animate-pulse" />
            </div>

            {/* Hero Outline Skeleton */}
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 space-y-4 shadow-xs animate-pulse">
                <div className="h-5 w-32 rounded-full bg-slate-200" />
                <div className="h-8 w-72 max-w-full rounded-xl bg-slate-200" />
                <div className="h-4 w-96 max-w-full rounded-lg bg-slate-100" />
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-2">
                        <div className="h-8 w-28 rounded-xl bg-slate-100" />
                        <div className="h-8 w-28 rounded-xl bg-slate-100" />
                    </div>
                    <div className="flex gap-2">
                        <div className="h-9 w-28 rounded-xl bg-slate-200" />
                        <div className="h-9 w-32 rounded-xl bg-slate-200" />
                    </div>
                </div>
            </div>

            {/* KPI Strip Skeleton */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 animate-pulse">
                {[0, 1, 2, 3].map((idx) => (
                    <div
                        key={idx}
                        className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3 shadow-xs"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-3.5 w-20 rounded bg-slate-200" />
                            <div className="h-8 w-8 rounded-xl bg-slate-100" />
                        </div>
                        <div className="h-7 w-16 rounded-lg bg-slate-200" />
                        <div className="h-3 w-28 rounded bg-slate-100" />
                    </div>
                ))}
            </div>

            {/* Directory Rows Skeleton */}
            <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs animate-pulse">
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3">
                    <div className="h-5 w-44 rounded-lg bg-slate-200" />
                    <div className="h-8 w-24 rounded-xl bg-slate-200" />
                </div>
                <div className="divide-y divide-slate-100">
                    {[0, 1, 2, 3, 4].map((row) => (
                        <div key={row} className="px-5 py-3.5 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="h-10 w-10 rounded-full bg-slate-200 shrink-0" />
                                <div className="space-y-1.5 flex-1">
                                    <div className="h-4 w-44 max-w-full rounded bg-slate-200" />
                                    <div className="h-3 w-28 max-w-full rounded bg-slate-100" />
                                </div>
                            </div>
                            <div className="h-6 w-20 rounded-full bg-slate-100 hidden sm:block" />
                            <div className="h-8 w-20 rounded-lg bg-slate-200 shrink-0" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
