"use client";

import { useState, useTransition } from "react";
import { switchActiveClass } from "@/app/actions/switch-class";
import { ChevronDown, GraduationCap, Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface ClassAssignment {
    id: string;
    class: { id: string; name: string };
    classArm: { id: string; name: string } | null;
}

interface ClassSwitcherProps {
    assignments: ClassAssignment[];
    activeId: string;
}

export function ClassSwitcher({ assignments, activeId }: ClassSwitcherProps) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    if (assignments.length <= 1) return null; // Only show if 2+ classes

    const active = assignments.find((a) => a.id === activeId) ?? assignments[0];
    if (!active) return null;

    const activeLabel = active.classArm
        ? `${active.class.name} ${active.classArm.name}`
        : active.class.name;

    function handleSwitch(id: string) {
        if (id === activeId) { setOpen(false); return; }
        startTransition(async () => {
            await switchActiveClass(id);
            setOpen(false);
            router.refresh();
        });
    }

    return (
        <div className="relative">
            <button
                onClick={() => setOpen((v) => !v)}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-xl text-xs font-black uppercase tracking-wider transition-colors"
                aria-haspopup="listbox"
                aria-expanded={open}
            >
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{activeLabel}</span>
                <span className="sm:hidden">Switch Class</span>
                {isPending
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin ml-0.5" />
                    : <ChevronDown className={cn("h-3.5 w-3.5 ml-0.5 transition-transform", open && "rotate-180")} />
                }
            </button>

            {open && (
                <>
                    {/* Backdrop */}
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

                    {/* Dropdown */}
                    <div className="absolute right-0 top-full mt-2 z-50 min-w-[220px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                        <div className="px-4 py-3 border-b border-slate-100">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Your Class Assignments</p>
                        </div>
                        <ul role="listbox" className="py-2">
                            {assignments.map((a) => {
                                const label = a.classArm
                                    ? `${a.class.name} ${a.classArm.name}`
                                    : a.class.name;
                                const isActive = a.id === activeId;
                                return (
                                    <li key={a.id} role="option" aria-selected={isActive}>
                                        <button
                                            onClick={() => handleSwitch(a.id)}
                                            disabled={isPending}
                                            className={cn(
                                                "w-full flex items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-left transition-colors",
                                                isActive
                                                    ? "bg-indigo-50 text-indigo-700"
                                                    : "text-slate-700 hover:bg-slate-50"
                                            )}
                                        >
                                            <span className="flex items-center gap-2">
                                                <GraduationCap className={cn("h-4 w-4 shrink-0", isActive ? "text-indigo-500" : "text-slate-400")} />
                                                {label}
                                            </span>
                                            {isActive && <Check className="h-4 w-4 text-indigo-500 shrink-0" />}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </>
            )}
        </div>
    );
}
