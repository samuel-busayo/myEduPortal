"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Users, Table2 } from "lucide-react";

const tabs = [
    { name: "Student Scores", href: "/class/scores/students", icon: Users },
    { name: "Class Broadsheet", href: "/class/scores/broadsheet", icon: Table2 },
];

export default function ClassScoresLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Tab Bar */}
            <div className="flex gap-1 bg-slate-100 p-1 rounded-2xl w-fit">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = pathname === tab.href || pathname?.startsWith(`${tab.href}/`);
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={cn(
                                "flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all",
                                isActive
                                    ? "bg-white text-primary shadow-sm shadow-slate-200"
                                    : "text-slate-400 hover:text-slate-700"
                            )}
                        >
                            <Icon className="h-4 w-4" />
                            {tab.name}
                        </Link>
                    );
                })}
            </div>

            {children}
        </div>
    );
}
