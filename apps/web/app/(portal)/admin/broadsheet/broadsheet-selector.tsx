"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";

interface BroadsheetSelectorProps {
    classes: any[];
}

export function BroadsheetSelector({ classes }: BroadsheetSelectorProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    
    // Sync state with URL params
    const initialClassId = searchParams?.get("classId") || "";
    const initialArmId = searchParams?.get("armId") || "all";
    
    const [selectedClassId, setSelectedClassId] = useState(initialClassId);
    const [selectedArmId, setSelectedArmId] = useState(initialArmId);
    const [isNavigating, setIsNavigating] = useState(false);

    const selectedClass = classes.find(c => c.id === selectedClassId);
    const availableArms = selectedClass?.arms || [];

    const handleClassChange = (val: string) => {
        setSelectedClassId(val);
        setSelectedArmId("all");
        navigateTo(val, "all");
    };

    const handleArmChange = (val: string) => {
        setSelectedArmId(val);
        navigateTo(selectedClassId, val);
    };

    const navigateTo = (cId: string, aId: string) => {
        setIsNavigating(true);
        const params = new URLSearchParams();
        if (cId) params.set("classId", cId);
        if (aId && aId !== "all") params.set("armId", aId);
        
        router.push(`/admin/broadsheet?${params.toString()}`);
    };

    // Stop loading state when search parameters reflect current state accurately
    useEffect(() => {
        if (isNavigating) {
            setIsNavigating(false);
        }
    }, [searchParams]);

    return (
        <div className="flex flex-col md:flex-row items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm w-full">
            <div className="flex-1 w-full">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 block">Select Class</label>
                <Select value={selectedClassId} onValueChange={handleClassChange}>
                    <SelectTrigger className="h-10 rounded-xl border-slate-200 font-bold text-xs shadow-none">
                        <SelectValue placeholder="Choose a class..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                        {classes.map(c => (
                            <SelectItem key={c.id} value={c.id} className="font-bold text-xs uppercase">{c.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {availableArms.length > 0 && (
                <div className="flex-1 w-full animate-in fade-in slide-in-from-left-2 duration-300">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 block">Select Arm (Optional)</label>
                    <Select value={selectedArmId} onValueChange={handleArmChange}>
                        <SelectTrigger className="h-10 rounded-xl border-slate-200 font-bold text-xs shadow-none">
                            <SelectValue placeholder="All Arms" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                            <SelectItem value="all" className="font-bold text-xs uppercase tracking-tight text-primary">All Arms Combined</SelectItem>
                            {availableArms.map((a: any) => (
                                <SelectItem key={a.id} value={a.id} className="font-bold text-xs uppercase">{a.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            )}

            {isNavigating && (
                <div className="flex items-center gap-2 text-primary font-bold text-[10px] uppercase tracking-widest self-end pb-2.5">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading Matrix...
                </div>
            )}
        </div>
    );
}
