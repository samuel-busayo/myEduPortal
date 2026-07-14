"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";

export function CopyLinkWidget({ link }: { link: string }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            toast.success("Link copied to clipboard!");
            setTimeout(() => setCopied(false), 2000);
        } catch (e) {
            toast.error("Failed to copy link.");
        }
    };

    return (
        <div className="flex gap-2 items-center bg-slate-50 border rounded-xl p-2.5 max-w-full">
            <span className="font-mono text-xs text-primary font-bold select-all truncate flex-1 px-2">
                {link}
            </span>
            <Button
                size="sm"
                onClick={handleCopy}
                className="rounded-lg h-9 bg-primary text-white hover:bg-primary/90 font-bold shrink-0 flex items-center gap-1.5"
            >
                {copied ? (
                    <>
                        <Check className="h-4 w-4" /> Copied
                    </>
                ) : (
                    <>
                        <Copy className="h-4 w-4" /> Copy Link
                    </>
                )}
            </Button>
        </div>
    );
}
