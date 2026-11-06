"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface FilterProps {
    classes: { id: string; name: string }[];
    arms: { id: string; name: string; classId: string }[];
    initialQ?: string;
    initialClassId?: string;
    initialStatus?: string;
    initialClassArmId?: string;
    initialGender?: string;
}

export function StudentDirectoryFilters({
    classes,
    arms,
    initialQ = "",
    initialClassId = "ALL",
    initialStatus = "ALL",
    initialClassArmId = "ALL",
    initialGender = "ALL",
}: FilterProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();
    const [searchValue, setSearchValue] = useState(initialQ);

    useEffect(() => {
        setSearchValue(initialQ || "");
    }, [initialQ]);

    const filteredArms = arms.filter((a) => a.classId === initialClassId);

    const pushParams = (updates: Record<string, string | undefined>) => {
        const params = new URLSearchParams(searchParams.toString());

        Object.entries(updates).forEach(([key, value]) => {
            if (value && value !== "ALL" && value.trim() !== "") {
                params.set(key, value.trim());
            } else {
                params.delete(key);
            }
        });

        if ("classId" in updates) {
            params.delete("classArmId");
        }

        params.delete("page");
        const qs = params.toString();

        startTransition(() => {
            router.push(qs ? `${pathname}?${qs}` : pathname);
        });
    };

    // Debounce text search smoothly
    useEffect(() => {
        const currentUrlQ = searchParams.get("q") || "";
        if (searchValue.trim() === currentUrlQ.trim()) return;

        const timer = setTimeout(() => {
            pushParams({ q: searchValue });
        }, 350);

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchValue]);

    const hasActiveFilters =
        Boolean(initialQ?.trim()) ||
        (initialClassId && initialClassId !== "ALL") ||
        (initialClassArmId && initialClassArmId !== "ALL") ||
        (initialGender && initialGender !== "ALL") ||
        (initialStatus && initialStatus !== "ALL");

    const clearAll = () => {
        setSearchValue("");
        startTransition(() => {
            router.push(pathname);
        });
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-4 space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Search Student
                    </label>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            pushParams({ q: searchValue });
                        }}
                        className="relative"
                    >
                        <Input
                            name="q"
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                            placeholder="Name, admission number, or guardian..."
                            className="h-10 bg-white border-slate-200 rounded-lg text-sm pr-14"
                        />
                        {searchValue && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchValue("");
                                    pushParams({ q: "" });
                                }}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 hover:text-slate-700 px-1.5 py-0.5 rounded"
                            >
                                Clear
                            </button>
                        )}
                    </form>
                </div>

                <div className="lg:col-span-2 space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Class
                    </label>
                    <select
                        value={initialClassId || "ALL"}
                        onChange={(e) => pushParams({ classId: e.target.value })}
                        className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    >
                        <option value="ALL">All Classes</option>
                        {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="lg:col-span-2 space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Arm
                    </label>
                    <select
                        value={initialClassArmId || "ALL"}
                        disabled={!initialClassId || initialClassId === "ALL" || filteredArms.length === 0}
                        onChange={(e) => pushParams({ classArmId: e.target.value })}
                        className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-slate-50 disabled:text-slate-400"
                    >
                        <option value="ALL">All Arms</option>
                        {filteredArms.map((a) => (
                            <option key={a.id} value={a.id}>
                                {a.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="lg:col-span-2 space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Gender
                    </label>
                    <select
                        value={initialGender || "ALL"}
                        onChange={(e) => pushParams({ gender: e.target.value })}
                        className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    >
                        <option value="ALL">All Genders</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                    </select>
                </div>

                <div className="lg:col-span-2 space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Status
                    </label>
                    <select
                        value={initialStatus || "ALL"}
                        onChange={(e) => pushParams({ status: e.target.value })}
                        className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="GRADUATED">Graduated</option>
                        <option value="EXPELLED">Expelled</option>
                    </select>
                </div>
            </div>

            {(hasActiveFilters || isPending) && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span className="text-slate-500 font-medium">
                        {isPending ? "Updating student list..." : "Filtered view active"}
                    </span>
                    {hasActiveFilters && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={clearAll}
                            className="h-7 px-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                            Reset all filters
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
