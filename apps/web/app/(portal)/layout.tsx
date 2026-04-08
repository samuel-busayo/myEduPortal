import { Sidebar } from "@/components/sidebar";
import { MobileSidebar } from "@/components/mobile-sidebar";
import { ChevronDown, Bell } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";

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
    const userRole = user.role?.toLowerCase() || "admin";
    
    let schoolName = "myEduPortal System";
    if (user.schoolId) {
        const school = await prisma.school.findUnique({
            where: { id: user.schoolId },
            select: { name: true }
        });
        if (school) schoolName = school.name;
    }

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
                            <span className="font-semibold text-lg">{schoolName}</span>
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
                <main className="flex-1 overflow-y-auto p-4 md:p-8">
                    <div className="mx-auto max-w-6xl">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
