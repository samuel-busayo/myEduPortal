"use client";

import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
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
        school: {
            name: string;
            themePrimary: string | null;
            themeSecondary: string | null;
            logoUrl: string | null;
            email: string | null;
            reportSettings?: {
                address: string | null;
                telephone: string | null;
                email: string | null;
            } | null;
        };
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

    const getBase64Image = async (url: string): Promise<string | null> => {
        try {
            const res = await fetch(url);
            if (!res.ok) return null;
            const blob = await res.blob();
            if (!blob.type.startsWith("image/")) return null;
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(blob);
            });
        } catch {
            return null;
        }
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

            // Fetch school logo base64 if it exists
            let logoBase64: string | null = null;
            if (bill.school.logoUrl) {
                logoBase64 = await getBase64Image(bill.school.logoUrl);
            }

            // Header Banner
            doc.setFillColor(...primaryRGB);
            doc.rect(0, 0, 210, 48, "F");

            // Render Logo Image if available, otherwise draw a text logo placeholder
            if (logoBase64) {
                try {
                    doc.addImage(logoBase64, "PNG", 15, 8, 32, 32);
                    doc.setTextColor(255, 255, 255);
                    doc.setFontSize(20);
                    doc.setFont("helvetica", "bold");
                    doc.text(bill.school.name.toUpperCase(), 52, 22);
                } catch {
                    // Fallback if rendering fails
                    doc.setTextColor(255, 255, 255);
                    doc.setFontSize(22);
                    doc.setFont("helvetica", "bold");
                    doc.text(bill.school.name.toUpperCase(), 15, 22);
                }
            } else {
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(22);
                doc.setFont("helvetica", "bold");
                doc.text(bill.school.name.toUpperCase(), 15, 22);
            }

            // Render invoice label on banner
            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            doc.text("Official Invoice / School Bill Schedule", logoBase64 ? 52 : 15, 32);
            doc.text(`Generated: ${date}`, 160, 32);

            // School Address and Contact Details (Right-aligned in white space under header)
            doc.setTextColor(100, 116, 139);
            doc.setFontSize(8.5);
            doc.setFont("helvetica", "bold");
            
            const contactEmail = bill.school.reportSettings?.email || bill.school.email || "";
            const contactPhone = bill.school.reportSettings?.telephone || "";
            const contactAddress = bill.school.reportSettings?.address || "";

            let addressY = 56;
            if (contactAddress) {
                doc.text("SCHOOL ADDRESS:", 125, addressY);
                doc.setFont("helvetica", "normal");
                const addressLines = doc.splitTextToSize(contactAddress.toUpperCase(), 70);
                addressLines.forEach((line: string, index: number) => {
                    doc.text(line, 125, addressY + 4 + index * 4);
                });
                addressY += 4 + addressLines.length * 4;
            }

            if (contactPhone || contactEmail) {
                doc.setFont("helvetica", "bold");
                doc.text("CONTACT DETAILS:", 125, addressY + 2);
                doc.setFont("helvetica", "normal");
                let lineOffset = addressY + 6;
                if (contactPhone) {
                    doc.text(`Tel: ${contactPhone}`, 125, lineOffset);
                    lineOffset += 4;
                }
                if (contactEmail) {
                    doc.text(`Email: ${contactEmail}`, 125, lineOffset);
                }
            }

            // Bill metadata section
            doc.setTextColor(30, 41, 59);
            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");
            doc.text("BILL TEMPLATE INFORMATION", 15, 56);

            doc.setFontSize(9.5);
            doc.setFont("helvetica", "normal");
            doc.text(`Title: ${bill.title}`, 15, 64);
            doc.text(`Target Class: ${bill.class.name} ${bill.classArm ? `(${bill.classArm.name})` : ""}`, 15, 71);
            doc.text(`Academic Session: ${bill.session.name}`, 15, 78);
            doc.text(`Academic Term: ${bill.term.name}`, 15, 85);

            if (bill.description) {
                doc.setFont("helvetica", "oblique");
                doc.setFontSize(9);
                doc.setTextColor(100, 116, 139);
                const descLines = doc.splitTextToSize(`Instructions: ${bill.description}`, 100);
                descLines.forEach((line: string, index: number) => {
                    doc.text(line, 15, 92 + index * 4);
                });
                doc.setTextColor(30, 41, 59);
            }

            // Table matrix
            const head = [["S/N", "ITEM DESCRIPTION", "AMOUNT"]];
            const tableRows = bill.items.map((item, index) => [
                index + 1,
                item.name.toUpperCase(),
                `N ${item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            ]);

            // Total sum
            const totalAmount = bill.items.reduce((sum, item) => sum + item.amount, 0);
            tableRows.push([
                "",
                "TOTAL AMOUNT DUE",
                `N ${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            ]);

            // Table positioning (adjust starting Y based on description size)
            let startY = 94;
            if (bill.description) {
                const descLinesCount = doc.splitTextToSize(`Instructions: ${bill.description}`, 100).length;
                startY = 92 + descLinesCount * 4 + 4;
            }
            if (startY < 112) {
                startY = 112; // Enforce minimum spacing
            }

            // Render items table
            (doc as any).autoTable({
                startY: startY,
                head: head,
                body: tableRows,
                headStyles: {
                    fillColor: primaryRGB,
                    textColor: [255, 255, 255],
                    fontSize: 9.5,
                    fontStyle: "bold",
                    halign: "left"
                },
                bodyStyles: {
                    fontSize: 8.5,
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
                    if (data.row.index === tableRows.length - 1) {
                        data.cell.styles.fillColor = [240, 245, 255];
                        data.cell.styles.textColor = primaryRGB;
                        data.cell.styles.fontSize = 9.5;
                    }
                },
                didDrawPage: (data: any) => {
                    const str = "Page " + doc.internal.getNumberOfPages();
                    doc.setFontSize(8);
                    doc.setTextColor(150, 150, 150);
                    doc.text(str, data.settings.margin.left, doc.internal.pageSize.height - 10);
                    doc.text("This is an official invoice from the portal billing system.", 100, doc.internal.pageSize.height - 10);
                }
            });

            // Save PDF file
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
            className="border-slate-200 bg-white text-slate-800 hover:bg-slate-50 transition-colors font-semibold text-xs h-9 px-4 rounded-lg shrink-0"
        >
            {isGenerating ? (
                <>
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Exporting PDF...
                </>
            ) : (
                "Download Invoice PDF"
            )}
        </Button>
    );
}
