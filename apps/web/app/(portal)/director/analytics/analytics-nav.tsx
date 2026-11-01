"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap, BookOpen, Laptop, FileCheck2, Users } from "lucide-react";

export function AnalyticsNav() {
    const pathname = usePathname();

    const TABS = [
        { name: "Students & Enrollment", href: "/director/analytics/students", icon: GraduationCap },
        { name: "Academics & Sessions", href: "/director/analytics/academics", icon: BookOpen },
        { name: "CBT & Exams", href: "/director/analytics/cbt", icon: Laptop },
        { name: "Report Cards", href: "/director/analytics/reports", icon: FileCheck2 },
        { name: "Staff & Admins", href: "/director/analytics/staff", icon: Users },
    ];

    return (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-border/60">
            {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = pathname === tab.href;

                return (
                    <Link
                        key={tab.href}
                        href={tab.href}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                            isActive
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        }`}
                    >
                        <Icon className="w-3.5 h-3.5" />
                        {tab.name}
                    </Link>
                );
            })}
        </div>
    );
}

