"use client";

import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { SchoolBroadsheetBranding } from "@/lib/portal-broadsheet";
import { generateBrandedBroadsheetPdf } from "@/lib/broadsheet-jspdf";

interface BroadsheetExportPdfProps {
    students: Array<{
        id: string;
        admissionNumber?: string | null;
        firstName?: string | null;
        lastName?: string | null;
        middleName?: string | null;
        subjectExclusions?: Array<{ subjectId: string }>;
    }>;
    subjects: Array<{ id: string; name: string }>;
    scoreMap: Record<string, Record<string, number | null>>;
    approvedSubjectIds: string[];
    classTitle: string;
    termTitle: string;
    schoolName: string;
    themePrimary?: string;
    branding?: SchoolBroadsheetBranding;
}

export function BroadsheetExportPdf({
    students,
    subjects,
    scoreMap,
    approvedSubjectIds,
    classTitle,
    termTitle,
    schoolName,
    themePrimary = "#141f52",
    branding,
}: BroadsheetExportPdfProps) {
    const [isGenerating, setIsGenerating] = useState(false);

    const exportToPdf = async () => {
        if (students.length === 0) {
            toast.error("No student data available to export.");
            return;
        }

        setIsGenerating(true);
        try {
            await generateBrandedBroadsheetPdf({
                students,
                subjects,
                scoreMap,
                approvedSubjectIds,
                classTitle,
                termTitle,
                schoolName,
                themePrimary,
                branding,
            });
            toast.success("Broadsheet Exported to PDF successfully!");
        } catch (error) {
            console.error("Broadsheet PDF Export Error:", error);
            toast.error("Failed to generate PDF. Falling back to native print...");
            window.print();
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <Button
            onClick={exportToPdf}
            disabled={isGenerating || students.length === 0}
            className="bg-primary hover:bg-primary/90 text-white font-bold text-xs px-4 h-10 rounded-xl shadow-sm transition-colors self-start lg:self-center shrink-0"
        >
            {isGenerating ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Exporting PDF...
                </>
            ) : (
                "Export Broadsheet PDF"
            )}
        </Button>
    );
}
