"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function CopyLinkWidget({
    link,
    themePrimary = "#1d4ed8",
}: {
    link: string;
    themePrimary?: string;
}) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            toast.success("Parent registration link copied.");
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Failed to copy link.");
        }
    };

    return (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2">
            <span className="font-mono text-xs text-slate-700 font-medium select-all truncate flex-1 px-2 py-1">
                {link}
            </span>
            <Button
                type="button"
                size="sm"
                onClick={handleCopy}
                className="rounded-md h-8 px-3.5 text-xs font-semibold text-white shrink-0"
                style={{ backgroundColor: copied ? "#059669" : themePrimary }}
            >
                {copied ? "Copied to Clipboard" : "Copy Registration Link"}
            </Button>
        </div>
    );
}
