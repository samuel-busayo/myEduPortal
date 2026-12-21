export default function StudentsLoading() {
    return (
        <div className="w-full space-y-6 pb-12 select-none" aria-busy="true" aria-label="Loading students">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <span
                    className="h-5 w-5 rounded-full border-[2.5px] border-primary/20 border-t-primary animate-spin shrink-0"
                    aria-hidden="true"
                />
                <span className="text-xs font-bold tracking-wide text-slate-700">
                    Loading student directory...
                </span>
            </div>
            {/* Header outline skeleton */}
            <div className="h-32 rounded-3xl bg-slate-100 border-2 border-slate-200 animate-pulse" />

            {/* Filter controls skeleton */}
            <div className="h-16 rounded-2xl bg-slate-100 border border-slate-200" />

            {/* Directory table skeleton */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                <div className="h-16 border-b border-slate-100 bg-slate-50/50 px-6 flex items-center justify-between">
                    <div className="h-6 w-48 bg-slate-200 rounded-lg" />
                    <div className="h-4 w-28 bg-slate-200 rounded-lg" />
                </div>
                <div className="divide-y divide-slate-100">
                    {[...Array(10)].map((_, i) => (
                        <div key={i} className="px-6 py-4 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-slate-200 shrink-0" />
                                <div className="space-y-1.5">
                                    <div className="h-4 w-36 bg-slate-200 rounded" />
                                    <div className="h-3 w-24 bg-slate-100 rounded" />
                                </div>
                            </div>
                            <div className="space-y-1.5 flex flex-col items-center">
                                <div className="h-4 w-24 bg-slate-200 rounded" />
                                <div className="h-3 w-16 bg-slate-100 rounded" />
                            </div>
                            <div className="h-6 w-16 bg-slate-200 rounded-full" />
                            <div className="flex items-center gap-2">
                                <div className="h-8 w-8 bg-slate-200 rounded-lg" />
                                <div className="h-8 w-8 bg-slate-200 rounded-lg" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
