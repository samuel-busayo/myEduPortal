"use client";

import { Button } from "@/components/ui/button";
import { DownloadCloud, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export interface BroadsheetPayload {
    students: any[];
    subjects: any[];
    scoreMap: Record<string, Record<string, number | null>>;
    approvedSubjectIds: string[];
    classTitle: string;
    termTitle: string;
    schoolName: string;
    themePrimary?: string;
}

export function BroadsheetExportAll({ payloads }: { payloads: BroadsheetPayload[] }) {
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

    const exportAllToPdf = async () => {
        if (payloads.length === 0) {
            toast.error("No data available to export.");
            return;
        }

        setIsGenerating(true);
        toast.info(`Starting batch download of ${payloads.length} broadsheets...`);

        try {
            await loadLibrary();
            const { jsPDF } = (window as any).jspdf;

            for (let index = 0; index < payloads.length; index++) {
                const payload = payloads[index];
                if (!payload || payload.students.length === 0) continue; // Skip empty arms

                const doc = new jsPDF({ orientation: "landscape" });
                const date = new Date().toLocaleDateString();

                // Extract HEX to RGB for jsPDF compatibility
                const hexToRgb = (hex: string): [number, number, number] => {
                    const cleanHex = hex.replace(/^#/, '');
                    const bigint = parseInt(cleanHex, 16);
                    if (isNaN(bigint)) return [63, 81, 181]; // Safefail
                    return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
                };
                const primaryRGB = hexToRgb(payload.themePrimary || "#3f51b5");

                // Header Section
                doc.setFillColor(...primaryRGB);
                doc.rect(0, 0, 297, 35, "F");
                
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(20);
                doc.setFont("helvetica", "bold");
                doc.text(`${payload.schoolName.toUpperCase()} - BROADSHEET`, 15, 18);
                
                doc.setFontSize(10);
                doc.setFont("helvetica", "normal");
                doc.text(`${payload.classTitle} | ${payload.termTitle}`, 15, 26);
                doc.text(`Generated on: ${date}`, 240, 26);

                // Prepare Data Matrix
                const head = [
                    ["#", "STUDENT NAME", ...payload.subjects.map(s => s.name.substring(0, 10).toUpperCase()), "TOT", "AVG"]
                ];

                const tableRows = payload.students.map((student, i) => {
                    let studentTotal = 0;
                    let applicableCount = 0;
                    
                    const row: any[] = [
                        i + 1,
                        `${student.lastName}, ${student.firstName} ${student.middleName?.charAt(0) || ''}`.toUpperCase(),
                    ];

                    payload.subjects.forEach((sub: any) => {
                        const isExcluded = student.subjectExclusions?.some((e: any) => e.subjectId === sub.id) || false;
                        const val = payload.scoreMap[student.id]?.[sub.id];

                        if (isExcluded) {
                            row.push("N/A");
                        } else if (!payload.approvedSubjectIds.includes(sub.id)) {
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
                
                payload.subjects.forEach((_, idx) => {
                    columnStyles[idx + 2] = { halign: 'center' };
                });
                
                columnStyles[payload.subjects.length + 2] = { halign: 'center', fontStyle: 'bold', textColor: primaryRGB };
                columnStyles[payload.subjects.length + 3] = { halign: 'center', fontStyle: 'bold' };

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
                const fileName = `Broadsheet_${payload.classTitle.replace(/\s+/g, "_")}_${date.replace(/\//g, "-")}.pdf`;
                doc.save(fileName);
                
                // Add a small delay between downloads to prevent browser freezing/blocking
                await new Promise(r => setTimeout(r, 500));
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
            className="bg-primary hover:bg-primary/90 text-white rounded-xl h-10 px-6 font-bold shadow-sm transition-all group w-full md:w-auto"
        >
            {isGenerating ? (
                <> <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing Batch... </>
            ) : (
                <> <DownloadCloud className="mr-2 h-4 w-4 group-hover:scale-110 transition-transform" /> Export All PDFs </>
            )}
        </Button>
    );
}
