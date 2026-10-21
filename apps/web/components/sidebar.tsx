"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Users,
    GraduationCap,
    FileText,
    Settings,
    LogOut,
    UploadCloud,
    ChevronLeft,
    Menu,
    BookOpen,
    BarChart3,
    ClipboardList,
    TableProperties,
    BookMarked,
    Printer,
    Settings2,
    Monitor,
    BookOpenText,
    UserCheck,
    ShieldCheck,
    Receipt,
} from "lucide-react";

export function Sidebar({ role = "admin", schoolLogoUrl = null }: { role?: "admin" | "teacher" | "student" | "super" | "class-teacher" | "guest" | "parent", schoolLogoUrl?: string | null }) {
    const pathname = usePathname();
    const [isCollapsed, setIsCollapsed] = useState(false);

    const navItems = {
        admin: [
            { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
            { name: "Academics", href: "/admin/academics", icon: BookOpen },
            { name: "Administrators", href: "/admin/administrators", icon: ShieldCheck },
            { name: "Students", href: "/admin/students", icon: GraduationCap },
            { name: "Teachers", href: "/admin/teachers", icon: Users },
            { name: "Parent Management", href: "/admin/parents", icon: UserCheck },
            { name: "Score Submission", href: "/admin/submissions", icon: UploadCloud },
            { name: "Assessment Hub", href: "/admin/cbt", icon: Monitor },
            { name: "E-Notes", href: "/admin/e-notes", icon: BookOpenText },
            { name: "Broadsheet", href: "/admin/broadsheet", icon: TableProperties },
            { name: "Report Sheet Management", href: "/admin/report-sheets", icon: Printer },
            { name: "Academic Logic Settings", href: "/admin/reports", icon: Settings2 },
            { name: "School Bills", href: "/admin/bills", icon: Receipt },
            { name: "Settings", href: "/admin/settings", icon: Settings },
        ],
        teacher: [
            { name: "Dashboard", href: "/teacher", icon: LayoutDashboard },
            { name: "My Subjects", href: "/teacher/classes", icon: GraduationCap },
            { name: "Upload Scores", href: "/teacher/scores", icon: UploadCloud },
            { name: "Assessment Hub", href: "/teacher/cbt", icon: Monitor },
            { name: "E-Notes", href: "/teacher/e-notes", icon: BookOpenText },
        ],
        "class-teacher": [
            { name: "Dashboard", href: "/class", icon: LayoutDashboard },
            { name: "Class Management", href: "/class/students", icon: GraduationCap },
            { name: "Class Subject Management", href: "/class/subjects", icon: BarChart3 },
            { name: "Class Scores Management", href: "/class/scores", icon: ClipboardList },
            { name: "Report Sheet", href: "/class/report-sheet", icon: BookMarked },
            { name: "My Subjects", href: "/teacher/classes", icon: BookOpen },
            { name: "Upload Scores", href: "/teacher/scores", icon: UploadCloud },
            { name: "Assessment Hub", href: "/teacher/cbt", icon: Monitor },
            { name: "E-Notes", href: "/teacher/e-notes", icon: BookOpenText },
        ],
        student: [
            { name: "Dashboard", href: "/student", icon: LayoutDashboard },
            { name: "My Reports", href: "/student/reports", icon: FileText },
            { name: "Assessment Hub", href: "/student/cbt", icon: Monitor },
            { name: "E-Notes", href: "/student/e-notes", icon: BookOpenText },
        ],
        parent: [
            { name: "Dashboard", href: "/parent/dashboard", icon: LayoutDashboard },
            { name: "E-Notes", href: "/parent/dashboard/e-notes", icon: BookOpenText },
            { name: "Academic Performance", href: "/parent/dashboard/performance", icon: BarChart3 },
            { name: "Report Sheets", href: "/parent/dashboard/reports", icon: FileText },
            { name: "School Bills", href: "/parent/dashboard/bills", icon: Receipt },
        ],
        super: [
            { name: "Dashboard", href: "/control-room/dashboard", icon: LayoutDashboard },
            { name: "Client Analytics", href: "/control-room/analytics", icon: BarChart3 },
        ],
        guest: [
            { name: "Profile", href: "/profile", icon: Settings },
        ]
    };

    const currentNav = navItems[role as keyof typeof navItems] || navItems.guest;

    return (
        <div className={cn(
            "flex h-full flex-col bg-primary text-slate-50 transition-all duration-300 relative shadow-xl z-20",
            isCollapsed ? "w-[70px]" : "w-[250px]"
        )}>
            {/* Collapse Toggle */}
            <button 
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="absolute -right-3 top-5 flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-md hover:bg-secondary/90 z-30 ring-2 ring-primary"
            >
                {isCollapsed ? <ChevronLeft className="h-3.5 w-3.5 rotate-180" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>

            <div className="flex h-14 items-center border-b border-white/10 px-4">
                <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-white hover:text-secondary transition-colors w-full overflow-hidden">
                    {role === "super" ? (
                        <>
                            <Image src="/schmgt_logo.png" alt="SchMgtPortal Logo" width={32} height={32} className="min-w-[32px] object-contain" style={{ height: '32px', width: 'auto' }} />
                            {!isCollapsed && <span className="truncate text-xl">SchMgtPortal</span>}
                        </>
                    ) : (
                        <>
                            {schoolLogoUrl ? (
                                <div className="min-w-[26px] h-6 w-6 relative bg-white/5 rounded-md overflow-hidden flex items-center justify-center p-0.5">
                                    <Image src={schoolLogoUrl} alt="School Logo" fill className="object-contain" sizes="26px" />
                                </div>
                            ) : (
                                <div className="min-w-[26px] h-6 w-6 flex items-center justify-center bg-white/10 rounded-md">
                                    <GraduationCap className="h-4 w-4 text-secondary" />
                                </div>
                            )}
                            {!isCollapsed && <span className="truncate text-sm ml-1 font-extrabold tracking-wider">SchMgtPortal</span>}
                        </>
                    )}
                </Link>
            </div>

            <div className="flex-1 overflow-x-hidden overflow-y-auto py-3">
                <nav className="grid gap-1 px-3">
                    {currentNav.map((item, index) => {
                        const Icon = item.icon;
                        const isActive = item.href === `/${role}` || item.href === "/class" || item.href === "/teacher" || item.href === "/admin" || item.href === "/student" || item.href === "/control-room/dashboard" || item.href === "/parent/dashboard"
                            ? pathname === item.href 
                            : pathname === item.href || pathname?.startsWith(`${item.href}/`);
                        return (
                            <Link
                                key={index}
                                href={item.href}
                                prefetch={true}
                                className={cn(
                                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors hover:bg-white/10",
                                    isActive ? "bg-secondary text-secondary-foreground shadow hover:bg-secondary/90 font-semibold" : "text-slate-200"
                                )}
                                title={isCollapsed ? item.name : undefined}
                            >
                                <Icon className={cn("h-[18px] w-[18px] min-w-[18px]", isActive ? "text-secondary-foreground" : "text-slate-300")} />
                                {!isCollapsed && <span className="truncate">{item.name}</span>}
                            </Link>
                        );
                    })}
                </nav>
            </div>

            <div className="p-3 border-t border-white/10 mb-1">
                <button 
                    onClick={async () => {
                        await signOut({ redirect: false });
                        window.location.href = role === "super" ? "/" : "/login";
                    }}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white" 
                    title={isCollapsed ? "Log out" : undefined}
                >
                    <LogOut className="h-[18px] w-[18px] min-w-[18px]" />
                    {!isCollapsed && <span>Log out</span>}
                </button>
            </div>
        </div>
    );
}
