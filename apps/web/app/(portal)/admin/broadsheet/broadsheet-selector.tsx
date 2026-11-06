"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface BroadsheetSelectorProps {
    classes: any[];
    sessions?: any[];
    defaultSessionId?: string;
    defaultTermId?: string;
}

export function BroadsheetSelector({
    classes,
    sessions = [],
    defaultSessionId = "",
    defaultTermId = "",
}: BroadsheetSelectorProps) {
    const router = useRouter();
    const searchParams = useSearchParams();

    const initialClassId = searchParams?.get("classId") || "";
    const initialArmId = searchParams?.get("armId") || "all";
    const initialSessionId = searchParams?.get("sessionId") || defaultSessionId;
    const initialTermId = searchParams?.get("termId") || defaultTermId;

    const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId);
    const [selectedTermId, setSelectedTermId] = useState(initialTermId);
    const [selectedClassId, setSelectedClassId] = useState(initialClassId);
    const [selectedArmId, setSelectedArmId] = useState(initialArmId);
    const [isNavigating, setIsNavigating] = useState(false);

    useEffect(() => {
        setSelectedClassId(searchParams?.get("classId") || "");
        setSelectedArmId(searchParams?.get("armId") || "all");
        setSelectedSessionId(searchParams?.get("sessionId") || defaultSessionId);
        setSelectedTermId(searchParams?.get("termId") || defaultTermId);
        setIsNavigating(false);
    }, [searchParams, defaultSessionId, defaultTermId]);

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const availableArms = selectedClass?.arms || [];

    const selectedSession = sessions.find((s) => s.id === selectedSessionId);
    const availableTerms = selectedSession?.terms || [];

    const navigateTo = (
        cId: string,
        aId: string,
        sId: string,
        tId: string
    ) => {
        setIsNavigating(true);
        const params = new URLSearchParams();
        if (cId) params.set("classId", cId);
        if (aId && aId !== "all") params.set("armId", aId);
        if (sId && sId !== defaultSessionId) params.set("sessionId", sId);
        if (tId && tId !== defaultTermId) params.set("termId", tId);
        router.push(`/admin/broadsheet?${params.toString()}`);
    };

    const handleSessionChange = (sId: string) => {
        const sess = sessions.find((s) => s.id === sId);
        const nextTerm =
            sess?.terms?.find((t: any) => t.isActive)?.id ||
            sess?.terms?.[0]?.id ||
            "";
        setSelectedSessionId(sId);
        setSelectedTermId(nextTerm);
        if (selectedClassId) {
            navigateTo(selectedClassId, selectedArmId, sId, nextTerm);
        }
    };

    const handleTermChange = (tId: string) => {
        setSelectedTermId(tId);
        if (selectedClassId) {
            navigateTo(selectedClassId, selectedArmId, selectedSessionId, tId);
        }
    };

    const handleClassChange = (cId: string) => {
        setSelectedClassId(cId);
        setSelectedArmId("all");
        navigateTo(cId, "all", selectedSessionId, selectedTermId);
    };

    const handleArmChange = (aId: string) => {
        setSelectedArmId(aId);
        navigateTo(selectedClassId, aId, selectedSessionId, selectedTermId);
    };

    const selectClassName =
        "w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-slate-50 disabled:text-slate-500 transition-colors";

    return (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 space-y-5 shadow-sm hide-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                        Broadsheet Scope &amp; Cohort Selector
                    </h2>
                    <p className="text-sm font-medium text-slate-700 mt-0.5">
                        Choose the academic session, term, target class, and arm to inspect compiled subject scores.
                    </p>
                </div>

                {isNavigating && (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary/10 text-primary border border-primary/20 text-xs font-bold">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading Broadsheet...
                    </span>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {sessions.length > 0 && (
                    <div>
                        <label className="text-sm font-bold text-slate-800 mb-1.5 block">
                            Academic Session
                        </label>
                        <select
                            value={selectedSessionId}
                            onChange={(e) => handleSessionChange(e.target.value)}
                            className={selectClassName}
                        >
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name} {s.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {sessions.length > 0 && (
                    <div>
                        <label className="text-sm font-bold text-slate-800 mb-1.5 block">
                            Academic Term
                        </label>
                        <select
                            value={selectedTermId}
                            onChange={(e) => handleTermChange(e.target.value)}
                            disabled={availableTerms.length === 0}
                            className={selectClassName}
                        >
                            {availableTerms.map((t: any) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} {t.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <div>
                    <label className="text-sm font-bold text-slate-800 mb-1.5 block">
                        Class Level
                    </label>
                    <select
                        value={selectedClassId}
                        onChange={(e) => handleClassChange(e.target.value)}
                        className={selectClassName}
                    >
                        <option value="">Select class...</option>
                        {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="text-sm font-bold text-slate-800 mb-1.5 block">
                        Class Arm Scope
                    </label>
                    <select
                        value={selectedArmId}
                        onChange={(e) => handleArmChange(e.target.value)}
                        disabled={!selectedClassId || availableArms.length === 0}
                        className={selectClassName}
                    >
                        <option value="all">
                            {availableArms.length > 0
                                ? `All Arms (${availableArms.length})`
                                : "General (No Sub-Arms)"}
                        </option>
                        {availableArms.map((a: any) => (
                            <option key={a.id} value={a.id}>
                                {selectedClass?.name} — {a.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Quick Class Switcher Pills */}
            {classes.length > 0 && (
                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 mr-1">
                        Quick switch:
                    </span>
                    <div className="inline-flex flex-wrap items-center gap-1.5 bg-primary/[0.06] border border-primary/15 p-1 rounded-xl">
                        {classes.map((c) => {
                            const active = c.id === selectedClassId;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => handleClassChange(c.id)}
                                    className={cn(
                                        "px-3.5 h-9 rounded-lg text-sm transition-all",
                                        active
                                            ? "bg-primary text-white font-bold shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80 font-semibold"
                                    )}
                                >
                                    {c.name}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
