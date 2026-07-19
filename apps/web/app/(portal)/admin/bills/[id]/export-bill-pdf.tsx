"use client";

import { Button } from "@/components/ui/button";
import { FileDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface ExportBillPdfProps {
    bill: {
        title: string;
        description: string | null;
        status: string;
        class: { name: string };
        classArm: { name: string } | null;
        term: { name: string };
        session: { name: string };
        items: { name: string; amount: number }[];
        school: { name: string; themePrimary: string | null; themeSecondary: string | null; logoUrl: string | null };
    };
}

export function ExportBillPdf({ bill }: ExportBillPdfProps) {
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
        if (bill.items.length === 0) {
            toast.error("No bill items available to export.");
            return;
        }

        setIsGenerating(true);
        try {
            await loadLibrary();
            const { jsPDF } = (window as any).jspdf;
            const doc = new jsPDF({ orientation: "portrait" });

            const date = new Date().toLocaleDateString();
            const themeColor = bill.school.themePrimary || "#3f51b5";

            // Extract HEX to RGB
            const hexToRgb = (hex: string): [number, number, number] => {
                const cleanHex = hex.replace(/^#/, '');
                const bigint = parseInt(cleanHex, 16);
                if (isNaN(bigint)) return [63, 81, 181];
                return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
            };
            const primaryRGB = hexToRgb(themeColor);

            // Document Header / Banner
            doc.setFillColor(...primaryRGB);
            doc.rect(0, 0, 210, 40, "F");

            // Header text
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.setFont("helvetica", "bold");
            doc.text(bill.school.name.toUpperCase(), 15, 20);

            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            doc.text("Official Invoice / School Bill Schedule", 15, 28);
            doc.text(`Date: ${date}`, 160, 28);

            // Bill metadata section
            doc.setTextColor(40, 40, 40);
            doc.setFontSize(12);
            doc.setFont("helvetica", "bold");
            doc.text("BILL INFORMATION", 15, 55);

            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            doc.text(`Title: ${bill.title}`, 15, 63);
            doc.text(`Target Class: ${bill.class.name} ${bill.classArm ? `(${bill.classArm.name})` : ""}`, 15, 70);
            doc.text(`Session / Term: ${bill.session.name} - ${bill.term.name}`, 15, 77);

            if (bill.description) {
                doc.setFont("helvetica", "oblique");
                doc.text(`Instructions: ${bill.description}`, 15, 84);
                doc.setFont("helvetica", "normal");
            }

            // Line items header and row matrix
            const head = [["S/N", "ITEM DESCRIPTION", "AMOUNT"]];
            const tableRows = bill.items.map((item, index) => [
                index + 1,
                item.name.toUpperCase(),
                `N ${item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            ]);

            // Add totals row
            const totalAmount = bill.items.reduce((sum, item) => sum + item.amount, 0);
            tableRows.push([
                "",
                "TOTAL AMOUNT PAYABLE",
                `N ${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            ]);

            // Render table using autoTable
            (doc as any).autoTable({
                startY: bill.description ? 95 : 88,
                head: head,
                body: tableRows,
                headStyles: {
                    fillColor: primaryRGB,
                    textColor: [255, 255, 255],
                    fontSize: 10,
                    fontStyle: "bold",
                    halign: "left"
                },
                bodyStyles: {
                    fontSize: 9,
                    textColor: [50, 50, 50]
                },
                alternateRowStyles: {
                    fillColor: [248, 250, 252]
                },
                columnStyles: {
                    0: { cellWidth: 15, halign: "center" },
                    1: { fontStyle: "bold" },
                    2: { cellWidth: 50, halign: "right", fontStyle: "bold" }
                },
                margin: { left: 15, right: 15 },
                didParseCell: (data: any) => {
                    // Make the total row highlighted
                    if (data.row.index === tableRows.length - 1) {
                        data.cell.styles.fillColor = [240, 245, 255];
                        data.cell.styles.textColor = primaryRGB;
                        data.cell.styles.fontSize = 10;
                    }
                },
                didDrawPage: (data: any) => {
                    const str = "Page " + doc.internal.getNumberOfPages();
                    doc.setFontSize(8);
                    doc.setTextColor(150, 150, 150);
                    doc.text(str, data.settings.margin.left, doc.internal.pageSize.height - 10);
                    doc.text("This is a system-generated document. No signature required.", 100, doc.internal.pageSize.height - 10);
                }
            });

            // Save PDF
            const fileName = `Bill_${bill.class.name.replace(/\s+/g, "_")}_${bill.term.name.replace(/\s+/g, "_")}.pdf`;
            doc.save(fileName);

            toast.success("PDF Invoice downloaded successfully!");
        } catch (error) {
            console.error("PDF Export Error:", error);
            toast.error("Failed to generate PDF. Please try again.");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <Button
            onClick={exportToPdf}
            disabled={isGenerating}
            variant="outline"
            className="border-slate-200 text-slate-700 hover:bg-slate-50 transition-all font-bold gap-1.5 h-11 px-6 rounded-2xl shrink-0"
        >
            {isGenerating ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Exporting...</>
            ) : (
                <><FileDown className="mr-2 h-4 w-4" /> Download PDF</>
            )}
        </Button>
    );
}
