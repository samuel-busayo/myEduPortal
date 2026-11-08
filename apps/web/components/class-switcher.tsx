"use client";

import { useState, useTransition, useRef } from "react";
import { switchActiveClass } from "@/app/actions/switch-class";
import { ChevronDown, Check, Loader2 } from "lucide-react";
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
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [dropdownStyle, setDropdownStyle] = useState<{ top: number; left: number } | null>(null);

    if (assignments.length <= 1) return null; // Only render for 2+ classes

    const active = assignments.find((a) => a.id === activeId) ?? assignments[0];
    if (!active) return null;

    const activeLabel = active.classArm
        ? `${active.class.name} ${active.classArm.name}`
        : active.class.name;

    function openDropdown() {
        if (!buttonRef.current) return;
        const rect = buttonRef.current.getBoundingClientRect();
        const dropdownWidth = Math.min(260, window.innerWidth - 24);
        // Clamp left coordinate so dropdown always remains safely inside viewport on any screen width
        const preferredLeft = rect.right - dropdownWidth;
        const clampedLeft = Math.max(12, Math.min(window.innerWidth - dropdownWidth - 12, preferredLeft));
        setDropdownStyle({
            top: Math.min(window.innerHeight - 160, rect.bottom + 8),
            left: clampedLeft,
        });
        setOpen(true);
    }

    function handleSwitch(id: string) {
        if (id === activeId) {
            setOpen(false);
            return;
        }
        startTransition(async () => {
            await switchActiveClass(id);
            setOpen(false);
            router.refresh();
        });
    }

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={() => (open ? setOpen(false) : openDropdown())}
                className="inline-flex items-center gap-2 h-10 px-4 bg-primary/10 hover:bg-primary/15 border border-primary/25 text-primary rounded-xl text-xs font-bold tracking-wide transition-colors"
                aria-haspopup="listbox"
                aria-expanded={open}
            >
                <span className="truncate max-w-[140px] sm:max-w-none">{activeLabel}</span>
                {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                    <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition-transform", open && "rotate-180")} />
                )}
            </button>

            {open && dropdownStyle && (
                <>
                    {/* Full-screen backdrop */}
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

                    {/* Dropdown rendered at clamped fixed position --- escapes overflow:hidden ancestors safely */}
                    <div
                        style={{
                            position: "fixed",
                            top: dropdownStyle.top,
                            left: dropdownStyle.left,
                            width: "min(260px, calc(100vw - 24px))",
                        }}
                        className="z-50 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
                    >
                        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                            <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                Switch Active Class Arm
                            </p>
                        </div>
                        <ul role="listbox" className="py-1.5 max-h-[60vh] overflow-y-auto">
                            {assignments.map((a) => {
                                const label = a.classArm
                                    ? `${a.class.name} ${a.classArm.name}`
                                    : a.class.name;
                                const isActive = a.id === activeId;
                                return (
                                    <li key={a.id} role="option" aria-selected={isActive}>
                                        <button
                                            type="button"
                                            onClick={() => handleSwitch(a.id)}
                                            disabled={isPending}
                                            className={cn(
                                                "w-full flex items-center justify-between gap-3 px-4 py-2.5 text-xs sm:text-sm font-bold text-left transition-colors",
                                                isActive
                                                    ? "bg-primary/10 text-primary"
                                                    : "text-slate-700 hover:bg-slate-50"
                                            )}
                                        >
                                            <span className="truncate">{label}</span>
                                            {isActive && <Check className="h-4 w-4 text-primary shrink-0" />}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </>
            )}
        </>
    );
}
