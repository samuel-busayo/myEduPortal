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
        "w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 disabled:bg-slate-50 disabled:text-slate-400 transition-colors";

    return (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 hide-print">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        Broadsheet Scope &amp; Cohort Selector
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Choose the academic session, term, target class, and arm to inspect compiled subject scores.
                    </p>
                </div>

                {isNavigating && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading Broadsheet...
                    </span>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {sessions.length > 0 && (
                    <div>
                        <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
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
                        <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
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
                    <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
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
                    <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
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
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400 mr-1">
                        Quick switch:
                    </span>
                    {classes.map((c) => {
                        const active = c.id === selectedClassId;
                        return (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => handleClassChange(c.id)}
                                className={cn(
                                    "px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors",
                                    active
                                        ? "bg-slate-900 text-white border-slate-900"
                                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                )}
                            >
                                {c.name}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
