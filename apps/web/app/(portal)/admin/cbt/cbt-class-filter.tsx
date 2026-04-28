"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Filter } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

interface ClassFilterProps {
    classes: { id: string; name: string }[];
    baseUrl: string;
}

export function CBTClassFilter({ classes, baseUrl }: ClassFilterProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const currentClassId = searchParams.get("classId") || "all";

    const handleFilterChange = (val: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (val === "all") {
            params.delete("classId");
        } else {
            params.set("classId", val);
        }
        router.push(`${baseUrl}?${params.toString()}`);
    };

    return (
        <div className="flex items-center gap-3 bg-white border border-slate-100 rounded-2xl p-1.5 pl-4 shadow-sm">
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">
                <Filter className="h-3 w-3" /> Filter by Class
            </div>
            <Select value={currentClassId} onValueChange={handleFilterChange}>
                <SelectTrigger className="h-8 border-none bg-slate-50 rounded-xl px-4 text-[11px] font-bold text-slate-600 focus:ring-0 w-[180px]">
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
        </div>
    );
}
