"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { SchoolLogo } from "./school-logo";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Users,
    GraduationCap,
    FileText,
    Settings,
    LogOut,
    ChevronLeft,
    ChevronDown,
    BookOpen,
    BarChart3,
    CreditCard,
    Receipt,
    Building2,
    Megaphone,
    Bell,
    ShieldCheck,
    Activity,
    Database,
} from "lucide-react";

interface SubMenuItem {
    name: string;
    href: string;
}

interface NavItem {
    name: string;
    icon: any;
    href?: string;
    children?: SubMenuItem[];
}

// Statically defined outside component to prevent re-creation and infinite re-render loops
const NAV_ITEMS: Record<string, NavItem[]> = {
    director: [
        { name: "Executive Overview", href: "/director", icon: LayoutDashboard },
        { name: "Announcements", href: "/director/announcements", icon: Megaphone },
        { name: "Campuses", href: "/director/campuses", icon: Building2 },
        {
            name: "Campus Personnel",
            icon: Users,
            children: [
                { name: "Campus Administrators", href: "/director/administrators" },
                { name: "Teachers & Class Teachers", href: "/director/teachers" },
                { name: "Co-Admin Approvals", href: "/director/approvals" },
            ]
        },
        {
            name: "Academic Oversight",
            icon: BookOpen,
            children: [
                { name: "Exams & CBT Hub", href: "/director/exams" },
                { name: "Curriculum & Schemes", href: "/director/curriculum" },
                { name: "Lesson Notes", href: "/director/lesson-notes" },
                { name: "E-Notes Oversight", href: "/director/e-notes" },
                { name: "Master Broadsheets", href: "/director/broadsheet" },
                { name: "Report Cards", href: "/director/report-cards" },
            ]
        },
        {
            name: "Campus Analytics",
            icon: BarChart3,
            children: [
                { name: "Students & Enrollment", href: "/director/analytics/students" },
                { name: "Academic Progress", href: "/director/analytics/academics" },
                { name: "CBT & Exams", href: "/director/analytics/cbt" },
                { name: "Report Cards", href: "/director/analytics/reports" },
                { name: "Staff & Admins", href: "/director/analytics/staff" },
            ]
        },
        {
            name: "Institution",
            icon: Settings,
            children: [
                { name: "Audit Logs", href: "/director/audit-logs" },
                { name: "Platform Settings", href: "/director/settings" },
            ]
        },
    ],
    admin: [
        { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
        { name: "Announcements", href: "/admin/announcements", icon: Megaphone },
        {
            name: "School Personnel",
            icon: Users,
            children: [
                { name: "Students", href: "/admin/students" },
                { name: "Teachers", href: "/admin/teachers" },
                { name: "Parents", href: "/admin/parents" },
                { name: "Administrators", href: "/admin/administrators" },
            ]
        },
        {
            name: "Academics",
            icon: BookOpen,
            children: [
                { name: "Academic Setup", href: "/admin/academics" },
                { name: "Curriculum & Schemes", href: "/admin/curriculum" },
                { name: "Assessment Hub", href: "/admin/cbt" },
                { name: "Lesson Notes", href: "/admin/lesson-notes" },
                { name: "E-Notes", href: "/admin/e-notes" },
            ]
        },
        {
            name: "Grades & Reports",
            icon: FileText,
            children: [
                { name: "Score Approvals", href: "/admin/submissions" },
                { name: "Broadsheet", href: "/admin/broadsheet" },
                { name: "Report Cards", href: "/admin/report-sheets" },
                { name: "Management Comments", href: "/admin/management-comments" },
                { name: "Grading Logic", href: "/admin/reports" },
            ]
        },
        {
            name: "Management",
            icon: Settings,
            children: [
                { name: "School Bills", href: "/admin/bills" },
                { name: "Audit Logs", href: "/admin/audit-logs" },
                { name: "Notifications", href: "/admin/notifications" },
                { name: "Portal Settings", href: "/admin/settings" },
            ]
        },
    ],
    "class-teacher": [
        { name: "Dashboard", href: "/class", icon: LayoutDashboard },
        {
            name: "Class Room",
            icon: GraduationCap,
            children: [
                { name: "Students", href: "/class/students" },
                { name: "Subjects", href: "/class/subjects" },
                { name: "Class Scores", href: "/class/scores" },
                { name: "Report Sheets", href: "/class/report-sheet" },
            ]
        },
        {
            name: "Subject Teaching",
            icon: BookOpen,
            children: [
                { name: "My Classes", href: "/teacher/classes" },
                { name: "Upload Scores", href: "/teacher/scores" },
                { name: "Assessment Hub", href: "/teacher/cbt" },
                { name: "Curriculum & Schemes", href: "/teacher/curriculum" },
                { name: "Lesson Notes", href: "/teacher/lesson-notes" },
                { name: "E-Notes", href: "/teacher/e-notes" },
            ]
        },
        { name: "Notifications", href: "/teacher/notifications", icon: Bell },
    ],
    teacher: [
        { name: "Dashboard", href: "/teacher", icon: LayoutDashboard },
        {
            name: "Teaching Hub",
            icon: BookOpen,
            children: [
                { name: "My Classes", href: "/teacher/classes" },
                { name: "Upload Scores", href: "/teacher/scores" },
                { name: "Assessment Hub", href: "/teacher/cbt" },
                { name: "Curriculum & Schemes", href: "/teacher/curriculum" },
                { name: "Lesson Notes", href: "/teacher/lesson-notes" },
                { name: "E-Notes", href: "/teacher/e-notes" },
            ]
        },
        { name: "Notifications", href: "/teacher/notifications", icon: Bell },
    ],
    student: [
        { name: "Dashboard", href: "/student", icon: LayoutDashboard },
        {
            name: "Academic Hub",
            icon: BookOpen,
            children: [
                { name: "Assessment / CBT", href: "/student/cbt" },
                { name: "Curriculum & Syllabus", href: "/student/curriculum" },
                { name: "E-Notes", href: "/student/e-notes" },
                { name: "Report Cards", href: "/student/reports" },
                { name: "Notifications", href: "/student/notifications" },
            ]
        },
    ],
    parent: [
        { name: "Dashboard", href: "/parent/dashboard", icon: LayoutDashboard },
        {
            name: "Child Progress",
            icon: BarChart3,
            children: [
                { name: "Performance", href: "/parent/dashboard/performance" },
                { name: "Curriculum & Syllabus", href: "/parent/dashboard/curriculum" },
                { name: "Report Sheets", href: "/parent/dashboard/reports" },
                { name: "E-Notes", href: "/parent/dashboard/e-notes" },
            ]
        },
        { name: "School Bills", href: "/parent/dashboard/bills", icon: Receipt },
        { name: "Notifications", href: "/parent/dashboard/notifications", icon: Bell },
        { name: "Privacy & Consents", href: "/parent/dashboard/consents", icon: ShieldCheck },
    ],
    super: [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { name: "Client Analytics", href: "/analytics", icon: BarChart3 },
        { name: "Trials & Billing", href: "/billing", icon: CreditCard },
        { name: "System Checkups", href: "/health", icon: Activity },
        { name: "Storage & Quotas", href: "/storage", icon: Database },
        { name: "Security & Purge", href: "/security", icon: ShieldCheck },
    ],
    guest: [
        { name: "Profile", href: "/profile", icon: Settings },
    ]
};

export function Sidebar({
    role = "admin",
    schoolLogoUrl = null,
    showSubscriptionMenu = false,
}: {
    role?: "admin" | "director" | "teacher" | "student" | "super" | "class-teacher" | "guest" | "parent" | string;
    schoolLogoUrl?: string | null;
    showSubscriptionMenu?: boolean;
}) {
    const pathname = usePathname();
    const [isCollapsed, setIsCollapsed] = useState(false);

    const baseNav: NavItem[] = NAV_ITEMS[role] ?? NAV_ITEMS.guest ?? [];
    const currentNav: NavItem[] = showSubscriptionMenu && role === "director"
        ? [
            ...baseNav,
            { name: "Subscription & Invoices", href: "/director/subscription", icon: CreditCard },
        ]
        : showSubscriptionMenu && role === "admin"
          ? [
              ...baseNav,
              { name: "Subscription & Invoices", href: "/admin/subscription", icon: CreditCard },
          ]
          : baseNav;

    // Initialize open submenus based on current pathname
    const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>(() => {
        const initial: Record<string, boolean> = {};
        if (pathname) {
            for (const item of currentNav) {
                if (item.children?.some((c) => pathname === c.href || pathname.startsWith(`${c.href}/`))) {
                    initial[item.name] = true;
                }
            }
        }
        return initial;
    });

    // Auto-expand any submenu containing the active pathname, avoiding state recreation if already opened
    useEffect(() => {
        if (!pathname) return;
        for (const item of currentNav) {
            if (item.children) {
                const hasActiveChild = item.children.some((child) =>
                    pathname === child.href || pathname.startsWith(`${child.href}/`)
                );
                if (hasActiveChild) {
                    setOpenSubmenus((prev) => {
                        if (prev[item.name]) return prev; // Do not trigger state update if already open
                        return { ...prev, [item.name]: true };
                    });
                }
            }
        }
    }, [pathname, role]);

    const toggleSubmenu = (name: string) => {
        setOpenSubmenus((prev) => ({ ...prev, [name]: !prev[name] }));
    };

    return (
        <div className={cn(
            "flex h-full flex-col bg-primary text-slate-50 transition-all duration-300 relative shadow-lg z-20 select-none",
            isCollapsed ? "w-[70px]" : "w-[260px]"
        )}>
            {/* Collapse Toggle Button */}
            <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="absolute -right-3 top-5 flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-md hover:bg-secondary/90 z-30 ring-2 ring-primary"
                title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
                {isCollapsed ? <ChevronLeft className="h-3.5 w-3.5 rotate-180" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>

            {/* School Brand Header */}
            <div className="flex h-14 items-center border-b border-white/10 px-4">
                <Link
                    href={role === "super" ? "/dashboard" : "/"}
                    className="flex items-center gap-2 font-bold tracking-tight text-white hover:text-secondary transition-colors w-full overflow-hidden"
                >
                    {role === "super" ? (
                        <>
                            <Image
                                src="/schmgt_logo.png"
                                alt="SchMgtPortal Logo"
                                width={32}
                                height={32}
                                className="min-w-[32px] object-contain"
                                style={{ height: "32px", width: "auto" }}
                            />
                            {!isCollapsed && <span className="truncate text-lg font-black tracking-tight">SchMgtPortal</span>}
                        </>
                    ) : (
                        <>
                            <SchoolLogo src={schoolLogoUrl} variant="sidebar" />
                            {!isCollapsed && <span className="truncate text-sm ml-1.5 font-black tracking-wide">SchMgtPortal</span>}
                        </>
                    )}
                </Link>
            </div>

            {/* Navigation Menus & Submenus */}
            <div className="flex-1 overflow-x-hidden overflow-y-auto py-3">
                <nav className="grid gap-1 px-3">
                    {currentNav.map((item) => {
                        const Icon = item.icon;

                        // Case 1: Item has sub-menus (accordion group)
                        if (item.children && item.children.length > 0) {
                            const isChildActive = item.children.some((child) =>
                                pathname === child.href || pathname?.startsWith(`${child.href}/`)
                            );
                            const isOpen = !!openSubmenus[item.name];

                            return (
                                <div key={item.name} className="space-y-0.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (isCollapsed) {
                                                setIsCollapsed(false);
                                                setOpenSubmenus((prev) => ({ ...prev, [item.name]: true }));
                                            } else {
                                                toggleSubmenu(item.name);
                                            }
                                        }}
                                        className={cn(
                                            "w-full flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors",
                                            isChildActive
                                                ? "bg-white/15 text-white"
                                                : "text-slate-200 hover:bg-white/10 hover:text-white"
                                        )}
                                        title={isCollapsed ? item.name : undefined}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Icon className={cn("h-[18px] w-[18px] min-w-[18px]", isChildActive ? "text-secondary" : "text-slate-300")} />
                                            {!isCollapsed && <span className="truncate">{item.name}</span>}
                                        </div>
                                        {!isCollapsed && (
                                            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200 text-slate-300 shrink-0", isOpen ? "rotate-180" : "")} />
                                        )}
                                    </button>

                                    {/* Submenu Children Links */}
                                    {!isCollapsed && isOpen && (
                                        <div className="ml-5 pl-3 border-l-2 border-white/15 space-y-0.5 py-1">
                                            {item.children.map((child) => {
                                                const isActive = pathname === child.href || pathname?.startsWith(`${child.href}/`);
                                                return (
                                                    <Link
                                                        key={child.href}
                                                        href={child.href}
                                                        prefetch={false}
                                                        className={cn(
                                                            "flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                                                            isActive
                                                                ? "bg-secondary text-secondary-foreground font-bold shadow-xs"
                                                                : "text-slate-300 hover:bg-white/10 hover:text-white"
                                                        )}
                                                    >
                                                        <span className="truncate">{child.name}</span>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        // Case 2: Standalone direct link
                        const isDirectActive = item.href === `/${role}` || item.href === "/class" || item.href === "/teacher" || item.href === "/admin" || item.href === "/student" || (role === "super" && item.href === "/dashboard") || item.href === "/parent/dashboard"
                            ? pathname === item.href
                            : pathname === item.href || (item.href && pathname?.startsWith(`${item.href}/`));

                        return (
                            <Link
                                key={item.name}
                                href={item.href || "#"}
                                prefetch={role === "super" ? undefined : false}
                                className={cn(
                                    "flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors",
                                    isDirectActive
                                        ? "bg-secondary text-secondary-foreground shadow-xs font-bold"
                                        : "text-slate-200 hover:bg-white/10 hover:text-white"
                                )}
                                title={isCollapsed ? item.name : undefined}
                            >
                                <Icon className={cn("h-[18px] w-[18px] min-w-[18px]", isDirectActive ? "text-secondary-foreground" : "text-slate-300")} />
                                {!isCollapsed && <span className="truncate">{item.name}</span>}
                            </Link>
                        );
                    })}
                </nav>
            </div>

            {/* Logout Footer */}
            <div className="p-3 border-t border-white/10 mb-1">
                <button
                    type="button"
                    onClick={async () => {
                        await signOut({ redirect: false });
                        window.location.href = role === "super" ? "/" : "/login";
                    }}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                    title={isCollapsed ? "Log out" : undefined}
                >
                    <LogOut className="h-[18px] w-[18px] min-w-[18px]" />
                    {!isCollapsed && <span>Log out</span>}
                </button>
            </div>
        </div>
    );
}
