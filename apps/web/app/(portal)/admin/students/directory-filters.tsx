"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Search, Filter, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import Link from "next/link";

interface FilterProps {
    classes: { id: string; name: string }[];
    arms: { id: string; name: string; classId: string }[];
    initialQ?: string;
    initialClassId?: string;
    initialStatus?: string;
    initialClassArmId?: string;
}

export function StudentDirectoryFilters({ 
    classes, 
    arms,
    initialQ, 
    initialClassId, 
    initialStatus,
    initialClassArmId
}: FilterProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Dependent Arms: Only show arms belonging to the selected class
    const filteredArms = arms.filter(a => a.classId === initialClassId);

    const updateFilters = (name: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        
        if (value && value !== 'ALL') {
            params.set(name, value);
        } else {
            params.delete(name);
        }

        // Reset Arm if Class changes
        if (name === 'classId') {
            params.delete('classArmId');
        }

        // Reset to page 1 on filter or search changes
        params.delete('page');

        router.push(`${pathname}?${params.toString()}`);
    };

    return (
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row items-center gap-4">
            <form 
                className="relative flex-1 group w-full"
                onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    updateFilters('q', formData.get('q') as string);
                }}
            >
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary/70 transition-colors" />
                <Input 
                    name="q"
                    defaultValue={initialQ}
                    placeholder="Search by name or Admission ID..." 
                    className="pl-11 h-12 bg-slate-50 border-none rounded-xl focus-visible:ring-indigo-500 font-medium"
                />
                {initialQ && (
                     <Link href="/admin/students" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500">
                        <X className="h-4 w-4" />
                     </Link>
                )}
            </form>
            
            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <div className="relative">
                    <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <select 
                        value={initialClassId || 'ALL'}
                        className="pl-9 h-12 bg-slate-50 border-none rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500 pr-10 appearance-none cursor-pointer"
                        onChange={(e) => updateFilters('classId', e.target.value)}
                    >
                        <option value="ALL">All Classes</option>
                        {classes.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                </div>

                <div className="relative">
                    <select 
                        value={initialClassArmId || 'ALL'}
                        className="h-12 bg-slate-50 border-none rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500 px-6 appearance-none cursor-pointer disabled:opacity-40"
                        disabled={!initialClassId || initialClassId === 'ALL'}
                        onChange={(e) => updateFilters('classArmId', e.target.value)}
                    >
                        <option value="ALL">All Arms</option>
                        {filteredArms.map(a => (
                            <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                    </select>
                </div>

                <div className="relative">
                    <select 
                        value={initialStatus || 'ALL'}
                        className="h-12 bg-slate-50 border-none rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500 px-6 appearance-none cursor-pointer"
                        onChange={(e) => updateFilters('status', e.target.value)}
                    >
                        <option value="ALL">All Status</option>
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="GRADUATED">Graduated</option>
                    </select>
                </div>
            </div>
        </div>
    );
}
