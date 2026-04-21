import { Sidebar } from "@/components/sidebar";
import { MobileSidebar } from "@/components/mobile-sidebar";
import { ChevronDown, Bell, ShieldAlert } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getPortalRole } from "@/app/actions/user-role";

export default async function PortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
        redirect("/login");
    }

    const user = session.user as any;
    const userRole = await getPortalRole(user.id, user.role);
    
    let schoolName = "myEduPortal System";
    let schoolLogoUrl: string | null = null;
    let mustChangePassword = false;

    let themePrimary: string | null = null;
    let themeSecondary: string | null = null;

    if (user.id) {
        const dbUser = await (prisma as any).user.findUnique({
            where: { id: user.id },
            select: { 
                mustChangePassword: true,
                school: { select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true } }
            }
        });
        if (dbUser) {
            mustChangePassword = dbUser.mustChangePassword;
            if (dbUser.school) {
                schoolName = dbUser.school.name;
                schoolLogoUrl = dbUser.school.logoUrl;
                themePrimary = dbUser.school.themePrimary;
                themeSecondary = dbUser.school.themeSecondary;
            }
        }
    }

    // Helper to inject native hex -> HSL override string natively.
    const getThemeStyles = () => {
        if (!themePrimary && !themeSecondary) return null;
        const { hexToHsl } = require("@/lib/utils");
        
        let styles = "";
        // Overwrite tailwind space-separated `H S L` properties implicitly.
        if (themePrimary) styles += `--primary: ${hexToHsl(themePrimary)};\n--ring: ${hexToHsl(themePrimary)};\n`;
        if (themeSecondary) styles += `--secondary: ${hexToHsl(themeSecondary)};\n--accent: ${hexToHsl(themeSecondary)};\n`;
        
        return (
            <style dangerouslySetInnerHTML={{ __html: `
                :root {
                    ${styles}
                }
                .dark {
                    ${styles}
                }
            ` }} />
        );
    };

    return (
        <div className="flex h-screen overflow-hidden bg-slate-50">
            {getThemeStyles()}
            <div className="hidden md:flex">
                <Sidebar role={userRole} schoolLogoUrl={schoolLogoUrl} />
            </div>
            <div className="flex flex-col flex-1 overflow-hidden min-w-0">
                <header className="flex h-14 items-center justify-between border-b bg-white px-3 md:px-5 shrink-0 transition-all min-w-0">
                    <div className="flex items-center gap-4">
                        <MobileSidebar role={userRole} schoolLogoUrl={schoolLogoUrl} />
                        <div className="flex items-center gap-2 hidden sm:flex">
                            <span className="font-black text-secondary text-xl tracking-tight">{schoolName}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <button className="text-slate-400 hover:text-slate-600 relative">
                            <Bell className="h-5 w-5" />
                            <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-rose-500"></span>
                        </button>
                        <div className="flex items-center gap-3 border-l pl-6">
                            <div className="flex flex-col items-end hidden sm:flex">
                                <span className="text-sm font-semibold text-slate-900">{user.name}</span>
                                <span className="text-xs font-medium text-slate-500 uppercase tracking-widest">{userRole}</span>
                            </div>
                            <Link href="/profile" className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity group">
                                <div className="h-9 w-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold shadow-sm uppercase group-hover:bg-primary group-hover:text-white transition-colors duration-300">
                                    {user.name?.substring(0, 2) || "U"}
                                </div>
                                <ChevronDown className="h-4 w-4 text-slate-400 group-hover:text-slate-800 transition-colors duration-300" />
                            </Link>
                        </div>
                    </div>
                </header>
                
                {mustChangePassword && (
                    <div className="bg-amber-600 text-white px-6 py-2.5 flex items-center justify-between animate-in slide-in-from-top duration-500">
                        <div className="flex items-center gap-3">
                            <div className="bg-white/20 p-1.5 rounded-lg">
                                <ShieldAlert className="h-4 w-4" />
                            </div>
                            <span className="text-sm font-black uppercase tracking-tight">Security Action Required:</span>
                            <span className="text-sm font-medium opacity-90">Please change your temporary password to secure your account.</span>
                        </div>
                        <Button asChild size="sm" variant="secondary" className="h-8 rounded-lg font-black text-[10px] uppercase tracking-widest bg-white text-amber-700 hover:bg-slate-50 shadow-sm transition-all active:scale-95">
                            <Link href="/profile">Change Now</Link>
                        </Button>
                    </div>
                )}

                <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 md:p-6">
                    <div className="w-full max-w-7xl mx-auto">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
