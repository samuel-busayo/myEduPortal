"use client";

import { Button } from "@/components/ui/button";
import { FileDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { getStudentsForExport } from "@/app/actions/admin";

interface StudentExportProps {
    students?: any[];
    schoolName: string;
    themePrimary?: string;
    filters?: {
        q?: string;
        classId?: string;
        classArmId?: string;
        status?: string;
    };
    totalCount?: number;
}

export function StudentExportPdf({ 
    students: initialStudents, 
    schoolName, 
    themePrimary = "#3f51b5",
    filters = {},
    totalCount
}: StudentExportProps) {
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
        setIsGenerating(true);
        try {
            let dataToExport = initialStudents;

            if (!dataToExport || dataToExport.length === 0) {
                const res = await getStudentsForExport(filters);
                if (res.error || !res.students) {
                    toast.error(res.error || "Failed to retrieve student roster.");
                    setIsGenerating(false);
                    return;
                }
                dataToExport = res.students;
            }

            if (!dataToExport || dataToExport.length === 0) {
                toast.error("No student data available to export with current filters.");
                setIsGenerating(false);
                return;
            }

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
            doc.text("COMPLETE STUDENT MASTER DIRECTORY & CREDENTIALS ROSTER", 15, 28);
            doc.text(`Generated on: ${date}`, 240, 28);

            // 2. Prepare Data Matrix
            const tableRows = (dataToExport as any[]).map((s: any, i: number) => {
                // Calculate Password Formula: f.lastname
                const firstInitial = s.firstName.charAt(0).toLowerCase();
                const lastNameClean = s.lastName.toLowerCase().replace(/\s+/g, '');
                const defaultPassword = `${firstInitial}.${lastNameClean}`;

                // Portal Email: id(no slashes)@school.edu.ng
                const email = s.user?.email || "N/A";

                return [
                    i + 1,
                    s.admissionNumber,
                    `${s.firstName} ${s.lastName}`,
                    s.gender?.[0] || 'M',
                    `${s.class.name}${s.classArm ? ` - ${s.classArm.name}` : ""}`,
                    s.dateOfBirth ? new Date(s.dateOfBirth).toLocaleDateString() : "N/A",
                    s.parentPhone || "N/A",
                    email,
                    defaultPassword
                ];
            });

            (doc as any).autoTable({
                startY: 50,
                head: [["S/N", "Admission ID", "Student Name", "G", "Placement", "D.O.B", "Guardian Contact", "Portal Email", "Default Password"]],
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
                    1: { fontStyle: "bold", cellWidth: 35 },
                    3: { halign: "center", cellWidth: 10 },
                    5: { halign: "center" },
                    7: { cellWidth: 50 }, // Email column
                    8: { fontStyle: "bold", textColor: primaryRGB } // Password column highlight
                },
                margin: { top: 50 },
                didDrawPage: (data: any) => {
                    const str = "Page " + doc.internal.getNumberOfPages();
                    doc.setFontSize(8);
                    doc.setTextColor(150, 150, 150);
                    doc.text(str, data.settings.margin.left, doc.internal.pageSize.height - 10);
                    doc.text("CONFIDENTIAL: Student Information & Access Credentials", 220, doc.internal.pageSize.height - 10);
                }
            });

            // 4. Trigger Automatic Download
            const fileName = `${schoolName.replace(/\s+/g, "_")}_Full_Roster_${date.replace(/\//g, "-")}.pdf`;
            doc.save(fileName);
            
            toast.success("Full PDF Roster downloaded successfully!");
        } catch (error) {
            console.error("Advanced Export Error:", error);
            toast.error("Failed to generate advanced PDF. Using print fallback...");
            // Manual fallback to the print method if CDN fails
            window.print();
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <Button 
            onClick={exportToPdf} 
            variant="outline" 
            disabled={isGenerating || (totalCount !== undefined && totalCount === 0)}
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
