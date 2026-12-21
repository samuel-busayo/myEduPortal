export default function ControlRoomLoading() {
    return (
        <div
            className="w-full space-y-6 pb-12 select-none"
            aria-busy="true"
            aria-label="Loading Control Room"
        >
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <div className="flex items-center gap-3">
                    <span
                        className="h-5 w-5 rounded-full border-[2.5px] border-primary/20 border-t-primary animate-spin shrink-0"
                        aria-hidden="true"
                    />
                    <span className="text-xs font-bold tracking-wide text-slate-700">
                        Loading Control Room telemetry...
                    </span>
                </div>
                <span className="h-2.5 w-16 rounded-full bg-slate-200 animate-pulse" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 animate-pulse">
                {[0, 1, 2, 3].map((idx) => (
                    <div
                        key={idx}
                        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
                    >
                        <div className="h-3.5 w-24 rounded bg-slate-200" />
                        <div className="h-7 w-16 rounded-lg bg-slate-200" />
                        <div className="h-3 w-32 rounded bg-slate-100" />
                    </div>
                ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs animate-pulse p-5 space-y-3">
                {[0, 1, 2, 3, 4].map((row) => (
                    <div key={row} className="h-12 rounded-xl bg-slate-100" />
                ))}
            </div>
        </div>
    );
}

