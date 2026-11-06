"use client";

import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface BroadsheetExportPdfProps {
    students: any[];
    subjects: any[];
    scoreMap: Record<string, Record<string, number | null>>;
    approvedSubjectIds: string[];
    classTitle: string;
    termTitle: string;
    schoolName: string;
    themePrimary?: string;
}

export function BroadsheetExportPdf({ 
    students, 
    subjects, 
    scoreMap, 
    approvedSubjectIds, 
    classTitle, 
    termTitle, 
    schoolName, 
    themePrimary = "#3f51b5" 
}: BroadsheetExportPdfProps) {
    const [isGenerating, setIsGenerating] = useState(false);

    const loadLibrary = async () => {
        if ((window as any).jspdf) return;

        return new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
            script.onload = () => {
                const autoTableScript = document.createElement("script");
                autoTableScript.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.25/jspdf.plugin.autotable.min.js";
                autoTableScript.onload = () => resolve();
                autoTableScript.onerror = reject;
                document.head.appendChild(autoTableScript);
            };
            script.onerror = reject;
            document.head.appendChild(script);
        });
    };

    const exportToPdf = async () => {
        if (students.length === 0) {
            toast.error("No student data available to export.");
            return;
        }

        setIsGenerating(true);
        try {
            await loadLibrary();
            const { jsPDF } = (window as any).jspdf;
            const doc = new jsPDF({ orientation: "landscape" });

            const date = new Date().toLocaleDateString();

            // Extract HEX to RGB for jsPDF compatibility
            const hexToRgb = (hex: string): [number, number, number] => {
                const cleanHex = hex.replace(/^#/, '');
                const bigint = parseInt(cleanHex, 16);
                if (isNaN(bigint)) return [63, 81, 181]; // Safefail
                return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
            };
            const primaryRGB = hexToRgb(themePrimary);

            // Header Section
            doc.setFillColor(...primaryRGB);
            doc.rect(0, 0, 297, 35, "F");
            
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(20);
            doc.setFont("helvetica", "bold");
            doc.text(`${schoolName.toUpperCase()} - BROADSHEET`, 15, 18);
            
            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            doc.text(`${classTitle} | ${termTitle}`, 15, 26);
            doc.text(`Generated on: ${date}`, 240, 26);

            // Prepare Data Matrix
            const head = [
                ["#", "STUDENT NAME", ...subjects.map(s => s.name.substring(0, 10).toUpperCase()), "TOT", "AVG"]
            ];

            const tableRows = students.map((student, i) => {
                let studentTotal = 0;
                let applicableCount = 0;
                
                const row: any[] = [
                    i + 1,
                    `${student.lastName}, ${student.firstName} ${student.middleName?.charAt(0) || ''}`.toUpperCase(),
                ];

                subjects.forEach((sub: any) => {
                    const isExcluded = student.subjectExclusions?.some((e: any) => e.subjectId === sub.id) || false;
                    const val = scoreMap[student.id]?.[sub.id];

                    if (isExcluded) {
                        row.push("N/A");
                    } else if (!approvedSubjectIds.includes(sub.id)) {
                        row.push("—");
                    } else if (val != null) {
                        studentTotal += val;
                        applicableCount++;
                        row.push(val.toString());
                    } else {
                        row.push("-");
                    }
                });

                row.push(studentTotal > 0 ? studentTotal.toString() : "-");
                row.push(applicableCount > 0 ? (studentTotal / applicableCount).toFixed(1) : "-");

                return row;
            });

            // Calculate autoTable column styles
            const columnStyles: any = {
                0: { cellWidth: 8, halign: 'center' },
                1: { cellWidth: 40, fontStyle: 'bold' } // Name column
            };
            
            // Subjects columns
            subjects.forEach((_, idx) => {
                columnStyles[idx + 2] = { halign: 'center' };
            });
            
            // Total/Avg columns
            columnStyles[subjects.length + 2] = { halign: 'center', fontStyle: 'bold', textColor: primaryRGB };
            columnStyles[subjects.length + 3] = { halign: 'center', fontStyle: 'bold' };

            (doc as any).autoTable({
                startY: 45,
                head: head,
                body: tableRows,
                headStyles: {
                    fillColor: primaryRGB,
                    textColor: [255, 255, 255],
                    fontSize: 7,
                    fontStyle: "bold",
                    halign: "center",
                    cellPadding: 1
                },
                bodyStyles: {
                    fontSize: 7,
                    textColor: [40, 40, 40],
                    cellPadding: 1.5
                },
                alternateRowStyles: {
                    fillColor: [248, 250, 252]
                },
                columnStyles: columnStyles,
                margin: { top: 40, left: 10, right: 10 },
                didDrawPage: (data: any) => {
                    const str = "Page " + doc.internal.getNumberOfPages();
                    doc.setFontSize(8);
                    doc.setTextColor(150, 150, 150);
                    doc.text(str, data.settings.margin.left, doc.internal.pageSize.height - 10);
                    doc.text("Official Class Academic Broadsheet Extract", 220, doc.internal.pageSize.height - 10);
                }
            });

            // Trigger Download
            const fileName = `Broadsheet_${classTitle.replace(/\s+/g, "_")}_${date.replace(/\//g, "-")}.pdf`;
            doc.save(fileName);
            
            toast.success("Broadsheet Exported to PDF successfully!");
        } catch (error) {
            console.error("Advanced Export Error:", error);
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
            variant="outline"
            className="bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 font-bold text-sm px-4 h-10 sm:h-11 rounded-xl transition-colors"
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
