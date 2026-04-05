import { Sidebar } from "@/components/sidebar";
import { MobileSidebar } from "@/components/mobile-sidebar";
import { ChevronDown, Bell } from "lucide-react";

export default function PortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // In a real app, role is derived from session/JWT. Hardcoded to 'admin' for UI scaffolding.
    const userRole = "admin" as const;

    return (
        <div className="flex h-screen overflow-hidden bg-slate-50">
            <div className="hidden md:flex">
                <Sidebar role={userRole} />
            </div>
            <div className="flex flex-col flex-1 overflow-hidden">
                <header className="flex h-16 items-center justify-between border-b bg-white px-4 md:px-6 shrink-0 transition-all">
                    <div className="flex items-center gap-4">
                        <MobileSidebar role={userRole} />
                        <div className="flex items-center gap-2 text-slate-800 hidden sm:flex">
                            <span className="font-semibold text-lg">Bright Future Academy</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <button className="text-slate-400 hover:text-slate-600 relative">
                            <Bell className="h-5 w-5" />
                            <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-rose-500"></span>
                        </button>
                        <div className="flex items-center gap-3 border-l pl-6">
                            <div className="flex flex-col items-end hidden sm:flex">
                                <span className="text-sm font-semibold text-slate-900">Principal Adams</span>
                                <span className="text-xs font-medium text-slate-500 uppercase tracking-widest">{userRole}</span>
                            </div>
                            <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
                                <div className="h-9 w-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold shadow-sm">
                                    PA
                                </div>
                                <ChevronDown className="h-4 w-4 text-slate-400" />
                            </div>
                        </div>
                    </div>
                </header>
                <main className="flex-1 overflow-y-auto p-4 md:p-8">
                    <div className="mx-auto max-w-6xl">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
