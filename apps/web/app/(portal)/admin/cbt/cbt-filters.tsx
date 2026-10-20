"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Filter, CalendarIcon, X } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useState, useEffect } from "react";

interface CBTFiltersProps {
    classes: { id: string; name: string }[];
    sessions: { id: string; name: string; startDate: Date; endDate: Date }[];
    terms: { id: string; name: string; sessionId: string; startDate: Date; endDate: Date }[];
    baseUrl: string;
}

export function CBTFilters({ classes, sessions, terms, baseUrl }: CBTFiltersProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    
    const currentClassId = searchParams.get("classId") || "all";
    const currentSessionId = searchParams.get("sessionId") || "all";
    const currentTermId = searchParams.get("termId") || "all";
    const currentType = searchParams.get("type") || "all";
    const currentStartDate = searchParams.get("startDate") || "";
    const currentEndDate = searchParams.get("endDate") || "";

    const [startDate, setStartDate] = useState(currentStartDate);
    const [endDate, setEndDate] = useState(currentEndDate);

    // Sync local state when URL changes
    useEffect(() => {
        setStartDate(searchParams.get("startDate") || "");
        setEndDate(searchParams.get("endDate") || "");
    }, [searchParams]);

    const updateFilters = (updates: Record<string, string | null>) => {
        const params = new URLSearchParams(searchParams.toString());
        for (const [key, value] of Object.entries(updates)) {
            if (value === "all" || value === "" || value === null) {
                params.delete(key);
            } else {
                params.set(key, value);
            }
        }
        router.push(`${baseUrl}?${params.toString()}`);
    };

    const handleSessionChange = (val: string) => {
        if (val === "all") {
            updateFilters({ sessionId: null, termId: null, startDate: null, endDate: null });
        } else {
            const session = sessions.find(s => s.id === val);
            if (session) {
                updateFilters({ 
                    sessionId: val, 
                    termId: null, 
                    startDate: new Date(session.startDate).toISOString().split("T")[0] || "", 
                    endDate: new Date(session.endDate).toISOString().split("T")[0] || "" 
                });
            } else {
                updateFilters({ sessionId: val, termId: null });
            }
        }
    };

    const handleTermChange = (val: string) => {
        if (val === "all") {
            // Revert dates to session dates if a session is selected
            if (currentSessionId && currentSessionId !== "all") {
                const session = sessions.find(s => s.id === currentSessionId);
                if (session) {
                    updateFilters({ 
                        termId: null,
                        startDate: new Date(session.startDate).toISOString().split("T")[0] || "", 
                        endDate: new Date(session.endDate).toISOString().split("T")[0] || "" 
                    });
                    return;
                }
            }
            updateFilters({ termId: null, startDate: null, endDate: null });
        } else {
            const term = terms.find(t => t.id === val);
            if (term) {
                updateFilters({ 
                    termId: val, 
                    startDate: new Date(term.startDate).toISOString().split("T")[0] || "", 
                    endDate: new Date(term.endDate).toISOString().split("T")[0] || "" 
                });
            } else {
                updateFilters({ termId: val });
            }
        }
    };

    const applyDates = () => {
        updateFilters({ startDate, endDate, sessionId: null, termId: null });
    };

    const clearDates = () => {
        setStartDate("");
        setEndDate("");
        updateFilters({ startDate: null, endDate: null, sessionId: null, termId: null });
    };

    const filteredTerms = currentSessionId && currentSessionId !== "all" 
        ? terms.filter(t => t.sessionId === currentSessionId)
        : terms;

    return (
        <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-100 rounded-2xl p-1.5 pl-4 shadow-sm w-full md:w-auto">
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">
                <Filter className="h-3 w-3" /> Filters
            </div>
            
            <Select value={currentClassId} onValueChange={val => updateFilters({ classId: val })}>
                <SelectTrigger className="h-8 border-none bg-slate-50 rounded-xl px-4 text-[11px] font-bold text-slate-600 focus:ring-0 w-[140px]">
                    <SelectValue placeholder="All Classes" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100">
                    <SelectItem value="all" className="text-[11px] font-bold">All Classes</SelectItem>
                    {classes.map((c) => (
                        <SelectItem key={c.id} value={c.id} className="text-[11px] font-bold">
                            {c.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select value={currentSessionId} onValueChange={handleSessionChange}>
                <SelectTrigger className="h-8 border-none bg-slate-50 rounded-xl px-4 text-[11px] font-bold text-slate-600 focus:ring-0 w-[140px]">
                    <SelectValue placeholder="All Sessions" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100">
                    <SelectItem value="all" className="text-[11px] font-bold">All Sessions</SelectItem>
                    {sessions.map((s) => (
                        <SelectItem key={s.id} value={s.id} className="text-[11px] font-bold">
                            {s.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select value={currentTermId} onValueChange={handleTermChange} disabled={currentSessionId === "all" && filteredTerms.length === 0}>
                <SelectTrigger className="h-8 border-none bg-slate-50 rounded-xl px-4 text-[11px] font-bold text-slate-600 focus:ring-0 w-[140px]">
                    <SelectValue placeholder="All Terms" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100">
                    <SelectItem value="all" className="text-[11px] font-bold">All Terms</SelectItem>
                    {filteredTerms.map((t) => (
                        <SelectItem key={t.id} value={t.id} className="text-[11px] font-bold">
                            {t.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select value={currentType} onValueChange={val => updateFilters({ type: val })}>
                <SelectTrigger className="h-8 border-none bg-slate-50 rounded-xl px-4 text-[11px] font-bold text-slate-600 focus:ring-0 w-[140px]">
                    <SelectValue placeholder="All Exam Types" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100">
                    <SelectItem value="all" className="text-[11px] font-bold">All Exam Types</SelectItem>
                    <SelectItem value="CBT" className="text-[11px] font-bold">CBT (Multiple Choice)</SelectItem>
                    <SelectItem value="CBP" className="text-[11px] font-bold">CBP (Practical Test)</SelectItem>
                    <SelectItem value="CBE" className="text-[11px] font-bold">CBE (Combined Mode)</SelectItem>
                </SelectContent>
            </Select>

            <Popover>
                <PopoverTrigger asChild>
                    <Button variant="outline" className="h-8 border-none bg-slate-50 rounded-xl px-4 text-[11px] font-bold text-slate-600">
                        <CalendarIcon className="h-3 w-3 mr-2" />
                        {currentStartDate || currentEndDate ? "Custom Dates" : "Date Range"}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 rounded-2xl p-4" align="end">
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <h4 className="font-bold text-sm text-slate-900">Custom Date Range</h4>
                            <p className="text-xs text-slate-500">Overrides session/term selection.</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-slate-400">From</label>
                                <Input type="date" className="h-9 rounded-xl text-xs" value={startDate} onChange={e => setStartDate(e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-slate-400">To</label>
                                <Input type="date" className="h-9 rounded-xl text-xs" value={endDate} onChange={e => setEndDate(e.target.value)} />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <Button variant="outline" className="flex-1 h-9 rounded-xl text-xs font-bold" onClick={clearDates}>
                                <X className="h-3 w-3 mr-1" /> Clear
                            </Button>
                            <Button className="flex-1 h-9 rounded-xl text-xs font-bold bg-primary text-white" onClick={applyDates}>
                                Apply
                            </Button>
                        </div>
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    );
}