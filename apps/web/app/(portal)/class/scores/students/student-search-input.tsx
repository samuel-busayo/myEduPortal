"use client";

import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export function StudentSearchInput() {
    return (
        <div className="relative max-w-sm w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input 
                placeholder="Find student..." 
                className="bg-white border-slate-200 pl-9 rounded-xl h-10 w-full text-sm font-medium focus-visible:ring-primary/20"
                onChange={(e) => {
                    const term = e.target.value.toLowerCase();
                    const rows = document.querySelectorAll('.divide-y > div');
                    rows.forEach((row) => {
                        if (row.classList.contains('p-16')) return; // skip empty state
                        const text = row.querySelector('h3')?.textContent.toLowerCase() || '';
                        const admin = row.querySelector('span.tracking-widest')?.textContent.toLowerCase() || '';
                        if (text.includes(term) || admin.includes(term)) {
                            (row as HTMLElement).style.display = 'flex';
                        } else {
                            (row as HTMLElement).style.display = 'none';
                        }
                    });
                }}
            />
        </div>
    );
}
