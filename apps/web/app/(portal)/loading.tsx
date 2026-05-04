export default function PortalLoading() {
    return (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 z-50">
            <div className="h-10 w-10 rounded-full border-4 border-slate-100 border-t-primary animate-spin" />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                Loading...
            </p>
        </div>
    );
}
