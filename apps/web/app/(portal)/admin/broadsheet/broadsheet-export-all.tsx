"use client";

import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
    generateBrandedBroadsheetPdf,
    type BroadsheetPayload,
} from "@/lib/broadsheet-jspdf";

export type { BroadsheetPayload };

export function BroadsheetExportAll({ payloads }: { payloads: BroadsheetPayload[] }) {
    const [isGenerating, setIsGenerating] = useState(false);

    const exportAllToPdf = async () => {
        if (payloads.length === 0) {
            toast.error("No data available to export.");
            return;
        }

        setIsGenerating(true);
        toast.info(`Starting batch download of ${payloads.length} broadsheets...`);

        try {
            for (let index = 0; index < payloads.length; index++) {
                const payload = payloads[index];
                if (!payload || payload.students.length === 0) continue;

                await generateBrandedBroadsheetPdf(payload);
                if (index < payloads.length - 1) {
                    await new Promise((r) => setTimeout(r, 400));
                }
            }

            toast.success("Batch export completed successfully!");
        } catch (error) {
            console.error("Batch Export Error:", error);
            toast.error("An error occurred during batch generation.");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <Button
            onClick={exportAllToPdf}
            disabled={isGenerating || payloads.length === 0}
            className="bg-primary hover:bg-primary/90 text-white font-bold text-sm px-5 h-11 rounded-xl shadow-sm transition-colors w-full md:w-auto"
        >
            {isGenerating ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Exporting Batch...
                </>
            ) : (
                `Export All Arms PDF (${payloads.length})`
            )}
        </Button>
    );
}
