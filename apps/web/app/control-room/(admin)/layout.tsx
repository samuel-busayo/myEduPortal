import { Metadata } from "next";
import { headers } from "next/headers";
import { Sidebar } from "@/components/sidebar";
import { MobileSidebar } from "@/components/mobile-sidebar";
import { ChevronDown, ShieldAlert, ShieldCheck } from "lucide-react";
import { getCachedSession } from "@/lib/server-session";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { isControlRoomHost } from "@/lib/control-room-host";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
    title: "Control Room | SchMgtPortal",
    robots: { index: false, follow: false },
};

export default async function ControlRoomLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
    if (!isControlRoomHost(host)) {
        notFound();
    }

    const session = await getCachedSession();

    if (!session || !session.user) {
        redirect("/");
    }

    const user = session.user as { id?: string; role?: string; name?: string | null };

    // Ensure only SUPERADMIN can access this layout
    if (user.role !== "SUPERADMIN") {
        redirect("/");
    }

    let mustChangePassword = false;

    if (user.id) {
        const dbUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { mustChangePassword: true },
        });
        if (dbUser) {
            mustChangePassword = dbUser.mustChangePassword;
        }
    }

    const openAlertCount = await prisma.systemAlert
        .count({ where: { status: "OPEN" } })
        .catch(() => 0);

    const initials = (user.name || "Super Admin")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("") || "SA";

    return (
        <div className="flex h-screen overflow-hidden bg-slate-50/80">
            {/* Control Room has a fixed dark-slate executive theme distinct from tenant portals */}
            <style
                dangerouslySetInnerHTML={{
                    __html: `
                        :root {
                            --primary: 222 47% 11%;
                            --ring: 222 47% 11%;
                            --secondary: 47 100% 60%;
                            --accent: 47 100% 60%;
                        }
                    `,
                }}
            />

            <div className="hidden md:flex">
                <Sidebar role="super" schoolLogoUrl={null} />
            </div>

            <div className="flex flex-col flex-1 overflow-hidden min-w-0">
                <header className="flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 md:px-6 shrink-0 z-10 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <MobileSidebar role="super" schoolLogoUrl={null} />
                        <div className="hidden sm:flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shadow-xs shrink-0">
                                <ShieldCheck className="h-5 w-5" />
                            </div>
                            <div className="leading-tight">
                                <span className="font-black text-slate-900 text-base tracking-tight block">
                                    System Control Room
                                </span>
                                <span className="text-[11px] font-medium text-slate-500 block">
                                    Multi-Tenant SaaS Administration
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        {openAlertCount > 0 && (
                            <Link
                                href="/dashboard#infra-alerts"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-[11px] font-bold transition-colors"
                            >
                                <ShieldAlert className="h-3.5 w-3.5 animate-pulse" />
                                {openAlertCount} Infra {openAlertCount === 1 ? "Alert" : "Alerts"}
                            </Link>
                        )}
                        <div className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
                            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                            Control Plane Active
                        </div>

                        <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
                            <div className="hidden sm:flex flex-col items-end">
                                <span className="text-sm font-bold text-slate-900 leading-tight">
                                    {user.name || "Super Admin"}
                                </span>
                                <span className="text-[10px] font-extrabold text-emerald-600 uppercase tracking-widest">
                                    Global SuperAdmin
                                </span>
                            </div>
                            <Link
                                href="/profile"
                                className="flex items-center gap-1.5 cursor-pointer group focus:outline-none"
                                title="Account Settings & Profile"
                            >
                                <div className="h-9 w-9 rounded-xl bg-slate-900 text-white border border-slate-800 flex items-center justify-center text-xs font-black shadow-xs uppercase group-hover:bg-slate-800 transition-colors">
                                    {initials}
                                </div>
                                <ChevronDown className="h-4 w-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
                            </Link>
                        </div>
                    </div>
                </header>

                {mustChangePassword && (
                    <div className="bg-amber-600 text-white px-4 md:px-6 py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="bg-white/20 p-1.5 rounded-lg shrink-0">
                                <ShieldAlert className="h-4 w-4" />
                            </div>
                            <p className="text-xs sm:text-sm font-medium truncate">
                                <strong className="font-black uppercase tracking-tight mr-1.5">
                                    Security Action Required:
                                </strong>
                                Please change your default system password to secure the Control Room.
                            </p>
                        </div>
                        <Button
                            asChild
                            size="sm"
                            variant="secondary"
                            className="h-8 rounded-lg font-black text-[10px] uppercase tracking-widest bg-white text-amber-700 hover:bg-slate-50 shadow-xs shrink-0"
                        >
                            <Link href="/profile">Change Now</Link>
                        </Button>
                    </div>
                )}

                <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 bg-slate-50/70">
                    <div className="w-full max-w-7xl mx-auto space-y-6">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
