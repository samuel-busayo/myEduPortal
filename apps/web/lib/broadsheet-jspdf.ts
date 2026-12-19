"use client";

import type { jsPDF as JsPdfInstance } from "jspdf";
import type { UserOptions } from "jspdf-autotable";
import type { SchoolBroadsheetBranding } from "@/lib/portal-broadsheet";
import {
    buildBrandingContactParts,
    buildCompactSubjectCodes,
    formatOrdinalRank,
    getSchoolMonogram,
    hexToRgbTuple,
    mixRgbWithWhite,
    normalizeHexColor,
} from "@/lib/broadsheet-format";

export interface BroadsheetPayload {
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
    realApprovedSubjectIds?: string[];
    classTitle: string;
    termTitle: string;
    schoolName: string;
    themePrimary?: string;
    branding?: SchoolBroadsheetBranding;
}

/**
 * Converts a school logo (data URL or remote URL) into a crisp PNG data URL suitable for jsPDF
 * using an offscreen canvas so SVG/WebP logos never break client-side PDF generation.
 */
async function prepareLogoPngForJsPdf(
    branding?: Partial<SchoolBroadsheetBranding> | null
): Promise<string | null> {
    if (typeof window === "undefined") return null;
    const rawSrc = (branding?.logoDataUrl || branding?.logoUrl || "").trim();
    if (!rawSrc) return null;

    if (/^data:image\/(png|jpe?g);base64,/i.test(rawSrc)) {
        return rawSrc;
    }

    return new Promise<string | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        const timeout = window.setTimeout(() => resolve(null), 3500);

        img.onload = () => {
            window.clearTimeout(timeout);
            try {
                const size = 128;
                const canvas = document.createElement("canvas");
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    resolve(null);
                    return;
                }
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, size, size);
                const scale = Math.min(size / (img.width || size), size / (img.height || size));
                const drawW = (img.width || size) * scale;
                const drawH = (img.height || size) * scale;
                ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
                resolve(canvas.toDataURL("image/png"));
            } catch {
                resolve(null);
            }
        };

        img.onerror = () => {
            window.clearTimeout(timeout);
            resolve(null);
        };

        img.src = rawSrc;
    });
}

function buildStudentDisplayName(st: BroadsheetPayload["students"][number]): string {
    const last = (st.lastName || "").trim();
    const first = (st.firstName || "").trim();
    const mid = st.middleName?.trim() ? ` ${st.middleName.trim().charAt(0)}.` : "";
    return `${last}${last && first ? ", " : ""}${first}${mid}`.toUpperCase();
}

function renderBroadsheetPageHeader(params: {
    doc: JsPdfInstance;
    schoolTitle: string;
    campusName?: string | null;
    motto?: string | null;
    contactLine: string;
    classTitle: string;
    termTitle: string;
    dateLabel: string;
    primaryRgb: [number, number, number];
    secondaryRgb: [number, number, number];
    softTintRgb: [number, number, number];
    logoPng: string | null;
    monogram: string;
    studentCount: number;
    approvedCount: number;
    subjectCount: number;
    classMean: string | null;
    passRate: string | null;
}) {
    const {
        doc,
        schoolTitle,
        campusName,
        motto,
        contactLine,
        classTitle,
        termTitle,
        dateLabel,
        primaryRgb,
        secondaryRgb,
        softTintRgb,
        logoPng,
        monogram,
        studentCount,
        approvedCount,
        subjectCount,
        classMean,
        passRate,
    } = params;

    const pageW = 297;

    // Top Solid Primary Brand Banner
    doc.setFillColor(...primaryRgb);
    doc.rect(0, 0, pageW, 27, "F");

    // Secondary Accent Bar underneath Banner
    doc.setFillColor(...secondaryRgb);
    doc.rect(0, 27, pageW, 1.4, "F");

    // School Crest / Monogram Frame
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...secondaryRgb);
    doc.setLineWidth(0.5);
    doc.roundedRect(10, 4.2, 18.5, 18.5, 2.2, 2.2, "FD");

    if (logoPng) {
        try {
            const imgFormat = logoPng.includes("image/jpeg") || logoPng.includes("image/jpg") ? "JPEG" : "PNG";
            doc.addImage(logoPng, imgFormat, 11.4, 5.6, 15.7, 15.7, undefined, "FAST");
        } catch {
            doc.setTextColor(...primaryRgb);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.text(monogram, 19.25, 15, { align: "center" });
        }
    } else {
        doc.setTextColor(...primaryRgb);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text(monogram, 19.25, 15, { align: "center" });
    }

    // School Title + Campus + Motto + Contacts
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    const fullHeaderSchool = campusName
        ? `${schoolTitle.toUpperCase()} — ${campusName.toUpperCase()}`
        : schoolTitle.toUpperCase();
    doc.text(fullHeaderSchool, 32.5, 10.8);

    if (motto) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(235, 240, 250);
        doc.text(`"${motto}"`, 32.5, 16.2);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(215, 224, 240);
    doc.text(contactLine || "Official Institutional Academic Broadsheet", 32.5, 21.5);

    // Right Header Stamp
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text("ACADEMIC BROADSHEET", pageW - 10, 11, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(225, 232, 245);
    doc.text(`Generated: ${dateLabel}`, pageW - 10, 17, { align: "right" });

    // Soft-Tinted Broadsheet Context & Summary Metrics Strip
    doc.setFillColor(...softTintRgb);
    doc.rect(10, 31, pageW - 20, 11.5, "F");
    doc.setFillColor(...primaryRgb);
    doc.rect(10, 31, 1.8, 11.5, "F");

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(classTitle, 14.5, 36.2);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(termTitle, 14.5, 40.5);

    // Right-aligned Cohort Metrics Summary
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...primaryRgb);
    const kpiSummary = [
        `Students: ${studentCount}`,
        `Approved: ${approvedCount}/${subjectCount} Subj`,
        `Class Mean: ${classMean !== null ? `${classMean}%` : "—"}`,
        `Pass Rate: ${passRate !== null ? `${passRate}%` : "—"}`,
    ].join("   •   ");
    doc.text(kpiSummary, pageW - 13, 37.8, { align: "right" });
}

export async function generateBrandedBroadsheetPdf(
    payload: BroadsheetPayload
): Promise<string> {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
    ]);

    const branding = payload.branding;
    const schoolTitle = (branding?.schoolName || payload.schoolName || "School System").trim();
    const primaryHex = normalizeHexColor(
        branding?.themePrimary || payload.themePrimary,
        "#141f52"
    );
    const secondaryHex = normalizeHexColor(branding?.themeSecondary, "#f59e0b");
    const primaryRgb = hexToRgbTuple(primaryHex, [20, 31, 82]);
    const secondaryRgb = hexToRgbTuple(secondaryHex, [245, 158, 11]);
    const softTintRgb = mixRgbWithWhite(primaryRgb, 0.92);
    const meanRowTintRgb = mixRgbWithWhite(primaryRgb, 0.88);
    const threshold = branding?.promotionThreshold ?? 40;
    const monogram = getSchoolMonogram(schoolTitle);
    const contactLine = buildBrandingContactParts(branding).join("   |   ");
    const dateLabel = new Date().toLocaleDateString();
    const logoPng = await prepareLogoPngForJsPdf(branding);

    const subjectCols = buildCompactSubjectCodes(
        payload.subjects,
        payload.subjects.length > 16 ? 5 : 7
    );
    const approvedSet = new Set(payload.approvedSubjectIds);

    // Precompute totals, averages, and competition ranks
    const enriched = payload.students.map((student) => {
        let total = 0;
        let count = 0;
        const excludedSet = new Set((student.subjectExclusions || []).map((e) => e.subjectId));

        for (const sub of subjectCols) {
            if (excludedSet.has(sub.id) || !approvedSet.has(sub.id)) continue;
            const val = payload.scoreMap[student.id]?.[sub.id];
            if (val !== null && val !== undefined) {
                total += val;
                count += 1;
            }
        }

        const avg = count > 0 ? total / count : null;
        return { student, excludedSet, total, count, avg, position: null as number | null };
    });

    const ranked = [...enriched]
        .filter((r) => r.avg !== null)
        .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
    let currentRank = 1;
    for (let i = 0; i < ranked.length; i++) {
        if (i > 0 && Math.abs((ranked[i]!.avg ?? 0) - (ranked[i - 1]!.avg ?? 0)) > 0.0001) {
            currentRank = i + 1;
        }
        ranked[i]!.position = currentRank;
    }

    const evaluated = enriched.filter((r) => r.avg !== null);
    const classMean =
        evaluated.length > 0
            ? (evaluated.reduce((sum, r) => sum + (r.avg ?? 0), 0) / evaluated.length).toFixed(1)
            : null;
    const passCount = evaluated.filter((r) => (r.avg ?? 0) >= threshold).length;
    const passRate =
        evaluated.length > 0 ? String(Math.round((passCount / evaluated.length) * 100)) : null;

    const head = [
        [
            "#",
            "ADM NO.",
            "STUDENT NAME",
            ...subjectCols.map((s) => s.code),
            "TOT",
            "AVG",
            "POS",
        ],
    ];

    const body = enriched.map((row, idx) => [
        String(idx + 1),
        row.student.admissionNumber || "—",
        buildStudentDisplayName(row.student),
        ...subjectCols.map((sub) => {
            if (row.excludedSet.has(sub.id)) return "N/A";
            if (!approvedSet.has(sub.id)) return "—";
            const val = payload.scoreMap[row.student.id]?.[sub.id];
            return val !== null && val !== undefined ? String(Math.round(val)) : "-";
        }),
        row.count > 0 ? String(Math.round(row.total * 10) / 10) : "-",
        row.avg !== null ? row.avg.toFixed(1) : "-",
        row.position ? formatOrdinalRank(row.position) : "-",
    ]);

    const subjectMeans = subjectCols.map((sub) => {
        if (!approvedSet.has(sub.id)) return "—";
        let sum = 0;
        let cnt = 0;
        for (const row of enriched) {
            if (row.excludedSet.has(sub.id)) continue;
            const val = payload.scoreMap[row.student.id]?.[sub.id];
            if (val !== null && val !== undefined) {
                sum += val;
                cnt += 1;
            }
        }
        return cnt > 0 ? (sum / cnt).toFixed(1) : "—";
    });

    const foot = [
        [
            "—",
            "MEAN",
            "CLASS SUBJECT AVERAGE",
            ...subjectMeans,
            "—",
            classMean !== null ? `${classMean}%` : "—",
            "—",
        ],
    ];

    const isDense = subjectCols.length > 15;
    const tableFontSize = subjectCols.length > 18 ? 5.8 : isDense ? 6.4 : 7.2;

    const columnStyles: UserOptions["columnStyles"] = {
        0: { cellWidth: 7, halign: "center" },
        1: { cellWidth: 19, fontStyle: "normal" },
        2: { cellWidth: 40, fontStyle: "bold" },
    };
    subjectCols.forEach((_, idx) => {
        columnStyles[idx + 3] = { halign: "center" };
    });
    columnStyles[subjectCols.length + 3] = {
        cellWidth: 11,
        halign: "center",
        fontStyle: "bold",
        textColor: primaryRgb,
    };
    columnStyles[subjectCols.length + 4] = {
        cellWidth: 11,
        halign: "center",
        fontStyle: "bold",
    };
    columnStyles[subjectCols.length + 5] = {
        cellWidth: 9.5,
        halign: "center",
        fontStyle: "bold",
        textColor: primaryRgb,
    };

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

    const drawHeaderOnCurrentPage = () => {
        renderBroadsheetPageHeader({
            doc,
            schoolTitle,
            campusName: branding?.campusName,
            motto: branding?.motto,
            contactLine,
            classTitle: payload.classTitle,
            termTitle: payload.termTitle,
            dateLabel,
            primaryRgb,
            secondaryRgb,
            softTintRgb,
            logoPng,
            monogram,
            studentCount: payload.students.length,
            approvedCount: payload.approvedSubjectIds.length,
            subjectCount: subjectCols.length,
            classMean,
            passRate,
        });
    };

    autoTable(doc, {
        startY: 45,
        head,
        body,
        foot,
        showFoot: "lastPage",
        margin: { top: 45, bottom: 16, left: 10, right: 10 },
        headStyles: {
            fillColor: primaryRgb,
            textColor: [255, 255, 255],
            fontSize: tableFontSize,
            fontStyle: "bold",
            halign: "center",
            cellPadding: 1.4,
        },
        bodyStyles: {
            fontSize: tableFontSize,
            textColor: [30, 41, 59],
            cellPadding: 1.4,
        },
        footStyles: {
            fillColor: meanRowTintRgb,
            textColor: primaryRgb,
            fontSize: tableFontSize,
            fontStyle: "bold",
            halign: "center",
            cellPadding: 1.6,
        },
        alternateRowStyles: {
            fillColor: [248, 250, 252],
        },
        columnStyles,
        didParseCell: (hookData) => {
            if (hookData.section !== "body") return;
            const colIdx = hookData.column.index;
            if (colIdx < 3 || colIdx >= 3 + subjectCols.length) return;
            const rawText = String(hookData.cell.raw ?? "");
            if (rawText === "N/A") {
                hookData.cell.styles.textColor = [148, 163, 184];
            } else if (rawText === "—") {
                hookData.cell.styles.textColor = [180, 83, 9];
            } else {
                const numeric = Number(rawText);
                if (!Number.isNaN(numeric)) {
                    if (numeric < threshold) {
                        hookData.cell.styles.textColor = [190, 18, 60];
                    } else if (numeric >= 75) {
                        hookData.cell.styles.textColor = [4, 120, 87];
                    }
                }
            }
        },
        willDrawPage: () => {
            drawHeaderOnCurrentPage();
        },
    });

    const tableMeta = doc as unknown as { lastAutoTable?: { finalY?: number } };
    let cursorY = (tableMeta.lastAutoTable?.finalY ?? 55) + 4;

    const abbreviated = subjectCols.filter((c) => c.isAbbreviated);
    if (abbreviated.length > 0) {
        const legendText = `SUBJECT KEY: ${abbreviated
            .map((c) => `${c.code} = ${c.name}`)
            .join("   •   ")}`;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.4);
        const lines = doc.splitTextToSize(legendText, 271) as string[];
        const boxHeight = lines.length * 3.1 + 4;
        if (cursorY + boxHeight > 190) {
            doc.addPage();
            drawHeaderOnCurrentPage();
            cursorY = 47;
        }
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(10, cursorY, 277, boxHeight, 1.5, 1.5, "FD");
        doc.setTextColor(71, 85, 105);
        doc.text(lines, 13, cursorY + 4.2);
        cursorY += boxHeight + 5;
    }

    // Verification signature strip
    if (cursorY + 14 > 192) {
        doc.addPage();
        drawHeaderOnCurrentPage();
        cursorY = 52;
    }
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.3);
    doc.line(22, cursorY + 6, 105, cursorY + 6);
    doc.line(192, cursorY + 6, 275, cursorY + 6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text("Class Teacher / Exam Officer Signature & Date", 63.5, cursorY + 10, {
        align: "center",
    });
    doc.text("Principal / Head of School Signature, Stamp & Date", 233.5, cursorY + 10, {
        align: "center",
    });

    // Stamp consistent branded footer across every page
    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
        doc.setPage(page);
        const pageH = doc.internal.pageSize.getHeight();
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.line(10, pageH - 11, 287, pageH - 11);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(
            `${schoolTitle}${branding?.campusName ? ` (${branding.campusName})` : ""} • Official Broadsheet`,
            10,
            pageH - 7
        );
        doc.text(branding?.motto || payload.termTitle, 148.5, pageH - 7, { align: "center" });
        doc.text(`Page ${page} of ${pageCount}`, 287, pageH - 7, { align: "right" });
    }

    const fileName = `Broadsheet_${payload.classTitle.replace(/\s+/g, "_")}_${dateLabel.replace(/\//g, "-")}.pdf`;
    doc.save(fileName);
    return fileName;
}

