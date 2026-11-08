"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
    { name: "Student Scores", href: "/class/scores/students" },
    { name: "Class Broadsheet", href: "/class/scores/broadsheet" },
];

export default function ClassScoresLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    return (
        <div className="space-y-6 pb-10">
            {/* Segmented Sub-Navigation */}
            <div className="inline-flex flex-wrap items-center gap-1 bg-primary/[0.06] border border-primary/15 p-1 rounded-xl w-fit max-w-full">
                {tabs.map((tab) => {
                    const isActive = pathname === tab.href || pathname?.startsWith(`${tab.href}/`);
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={cn(
                                "h-9 px-4 inline-flex items-center rounded-lg text-xs font-bold transition-colors whitespace-nowrap",
                                isActive
                                    ? "bg-primary text-white shadow-xs"
                                    : "text-slate-700 hover:text-primary hover:bg-white/80"
                            )}
                        >
                            {tab.name}
                        </Link>
                    );
                })}
            </div>

            {children}
        </div>
    );
}
