"use client";

import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { BillRowActions } from "./bill-row-actions";
import { cn } from "@/lib/utils";

export interface BillListItem {
    id: string;
    title: string;
    description: string | null;
    status: string;
    classId: string;
    className: string;
    classArmName: string | null;
    sessionId: string;
    sessionName: string;
    termId: string;
    termName: string;
    itemsCount: number;
    totalAmount: number;
}

export function BillsTableClient({
    bills,
    activeTab,
    classes,
    classArms,
    sessions,
}: {
    bills: BillListItem[];
    activeTab: "DRAFT" | "PUBLISHED";
    classes: any[];
    classArms: any[];
    sessions: any[];
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [sessionFilter, setSessionFilter] = useState("all");
    const [classFilter, setClassFilter] = useState("all");

    const filteredBills = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return bills.filter((b) => {
            if (sessionFilter !== "all" && b.sessionId !== sessionFilter) {
                return false;
            }
            if (classFilter !== "all" && b.classId !== classFilter) {
                return false;
            }
            if (q) {
                const haystack = [
                    b.title,
                    b.description || "",
                    b.className,
                    b.classArmName || "",
                    b.sessionName,
                    b.termName,
                ]
                    .join(" ")
                    .toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [bills, searchQuery, sessionFilter, classFilter]);

    const hasFilters =
        searchQuery.trim() !== "" ||
        sessionFilter !== "all" ||
        classFilter !== "all";

    const selectClassName =
        "h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-colors";

    return (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Toolbar */}
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                    <h2 className="text-sm font-bold text-slate-900">
                        {activeTab === "DRAFT"
                            ? "Draft Fee Schedule Templates"
                            : "Published Parent Portal Invoices"}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {activeTab === "DRAFT"
                            ? "Itemize fee lines and verify totals before publishing schedules to parent accounts."
                            : "Active fee schedules currently visible and downloadable by parents."}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search title, class, or term..."
                        className="h-9 w-full sm:w-56 rounded-lg border-slate-200 text-xs font-medium"
                    />

                    <select
                        value={sessionFilter}
                        onChange={(e) => setSessionFilter(e.target.value)}
                        className={selectClassName}
                    >
                        <option value="all">All Sessions</option>
                        {sessions.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={classFilter}
                        onChange={(e) => setClassFilter(e.target.value)}
                        className={selectClassName}
                    >
                        <option value="all">All Classes</option>
                        {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    {hasFilters && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("");
                                setSessionFilter("all");
                                setClassFilter("all");
                            }}
                            className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2 px-1"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="py-3 px-5">Schedule Title</th>
                            <th className="py-3 px-4">Target Class</th>
                            <th className="py-3 px-4">Session &amp; Term</th>
                            <th className="py-3 px-4 text-center">Line Items</th>
                            <th className="py-3 px-4 text-right">
                                Total Fee (₦)
                            </th>
                            <th className="py-3 px-4 text-center">Status</th>
                            <th className="py-3 px-5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredBills.length > 0 ? (
                            filteredBills.map((bill) => (
                                <tr
                                    key={bill.id}
                                    className="hover:bg-slate-50/70 transition-colors"
                                >
                                    <td className="py-3.5 px-5">
                                        <p className="font-bold text-slate-900 text-sm">
                                            {bill.title}
                                        </p>
                                        {bill.description && (
                                            <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">
                                                {bill.description}
                                            </p>
                                        )}
                                    </td>

                                    <td className="py-3.5 px-4">
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800">
                                            {bill.className}
                                            {bill.classArmName
                                                ? ` — ${bill.classArmName}`
                                                : " (All Arms)"}
                                        </span>
                                    </td>

                                    <td className="py-3.5 px-4 text-xs">
                                        <p className="font-semibold text-slate-800">
                                            {bill.termName}
                                        </p>
                                        <p className="text-slate-400">
                                            {bill.sessionName}
                                        </p>
                                    </td>

                                    <td className="py-3.5 px-4 text-center">
                                        <span
                                            className={cn(
                                                "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border",
                                                bill.itemsCount === 0
                                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                                    : "bg-slate-50 text-slate-700 border-slate-200"
                                            )}
                                        >
                                            {bill.itemsCount === 0
                                                ? "0 items (Empty)"
                                                : `${bill.itemsCount} item${
                                                      bill.itemsCount === 1
                                                          ? ""
                                                          : "s"
                                                  }`}
                                        </span>
                                    </td>

                                    <td className="py-3.5 px-4 text-right font-bold text-slate-900 tabular-nums">
                                        ₦{bill.totalAmount.toLocaleString()}
                                    </td>

                                    <td className="py-3.5 px-4 text-center">
                                        <span
                                            className={cn(
                                                "inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider border",
                                                bill.status === "PUBLISHED"
                                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                    : "bg-amber-50 text-amber-800 border-amber-200"
                                            )}
                                        >
                                            {bill.status}
                                        </span>
                                    </td>

                                    <td className="py-3.5 px-5 text-right">
                                        <BillRowActions
                                            bill={{
                                                id: bill.id,
                                                title: bill.title,
                                                status: bill.status,
                                            }}
                                            classes={classes}
                                            classArms={classArms}
                                        />
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td
                                    colSpan={7}
                                    className="py-12 px-6 text-center text-xs text-slate-500"
                                >
                                    {bills.length === 0
                                        ? activeTab === "DRAFT"
                                            ? 'No draft fee schedules found. Click "+ Create Bill Template" above to start.'
                                            : "No published fee invoices yet. Itemize and publish a draft schedule to make it visible to parents."
                                        : "No fee schedules match your active search or filter criteria."}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

