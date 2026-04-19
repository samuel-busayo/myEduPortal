"use client";

import { Button } from "@/components/ui/button";
import { FileDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface TeacherExportProps {
    teachers: any[];
    schoolName: string;
    themePrimary?: string;
}

export function TeacherExportPdf({ teachers, schoolName, themePrimary = "#3f51b5" }: TeacherExportProps) {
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
        if (teachers.length === 0) {
            toast.error("No teacher data available to export.");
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

            // 1. Header Section
            doc.setFillColor(...primaryRGB);
            doc.rect(0, 0, 297, 40, "F");
            
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(24);
            doc.setFont("helvetica", "bold");
            doc.text(schoolName.toUpperCase(), 15, 20);
            
            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            doc.text("COMPLETE STAFF DIRECTORY & CREDENTIALS ROSTER", 15, 28);
            doc.text(`Generated on: ${date}`, 240, 28);

            // 2. Prepare Data Matrix
            const tableRows = teachers.map((t, i) => {
                // Password Formula: f.lastname
                const firstInitial = t.firstName?.charAt(0).toLowerCase() || "";
                const lastNameClean = t.lastName?.toLowerCase().replace(/\s+/g, '') || "";
                const defaultPassword = `${firstInitial}.${lastNameClean}`;

                // Portal Email
                const email = t.user?.email || "N/A";
                
                // Construct Teaching Role Label
                const classRoles = t.classTeacherRoles || [];
                const subjects = t.subjectAssignments || [];
                let roleLabel = "Staff Only";
                if (classRoles.length > 0) {
                    roleLabel = `Class Teacher (${classRoles.length})`;
                } else if (subjects.length > 0) {
                    roleLabel = `Subject Teacher (${subjects.length})`;
                }

                return [
                    i + 1,
                    `${t.firstName || ''} ${t.lastName || ''}`.trim() || t.user?.name,
                    t.gender?.[0] || 'N/A',
                    t.phone || "N/A",
                    roleLabel,
                    email,
                    defaultPassword
                ];
            });

            // 3. Generate Table (Landscape)
            (doc as any).autoTable({
                startY: 50,
                head: [["S/N", "Staff Name", "G", "Phone Contact", "Role Assignment", "Portal Email", "Default Password"]],
                body: tableRows,
                headStyles: {
                    fillColor: primaryRGB,
                    textColor: [255, 255, 255],
                    fontSize: 9,
                    fontStyle: "bold",
                    halign: "center"
                },
                bodyStyles: {
                    fontSize: 8,
                    textColor: [40, 40, 40]
                },
                alternateRowStyles: {
                    fillColor: [248, 250, 252]
                },
                columnStyles: {
                    0: { halign: "center", cellWidth: 10 },
                    1: { fontStyle: "bold", cellWidth: 45 },
                    2: { halign: "center", cellWidth: 10 },
                    3: { halign: "center", cellWidth: 35 },
                    4: { halign: "center", cellWidth: 35 },
                    5: { cellWidth: 60 }, // Email column
                    6: { fontStyle: "bold", textColor: primaryRGB } // Password column highlight
                },
                margin: { top: 50 },
                didDrawPage: (data: any) => {
                    const str = "Page " + doc.internal.getNumberOfPages();
                    doc.setFontSize(8);
                    doc.setTextColor(150, 150, 150);
                    doc.text(str, data.settings.margin.left, doc.internal.pageSize.height - 10);
                    doc.text("CONFIDENTIAL: Staff Information & Access Credentials", 220, doc.internal.pageSize.height - 10);
                }
            });

            // 4. Trigger Automatic Download
            const fileName = `${schoolName.replace(/\s+/g, "_")}_Staff_Roster_${date.replace(/\//g, "-")}.pdf`;
            doc.save(fileName);
            
            toast.success("Full Staff PDF downloaded successfully!");
        } catch (error) {
            console.error("Advanced Export Error:", error);
            toast.error("Failed to generate advanced PDF. Using print fallback...");
            window.print();
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <Button 
            onClick={exportToPdf} 
            variant="outline" 
            disabled={isGenerating || teachers.length === 0}
            className="h-11 rounded-xl border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all px-6 group"
        >
            {isGenerating ? (
                <> <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary/70" /> Preparing Download... </>
            ) : (
                <> <FileDown className="mr-2 h-4 w-4 text-primary/70 group-hover:scale-110 transition-transform" /> Full Export (Landscape) </>
            )}
        </Button>
    );
}
