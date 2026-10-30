import { NextRequest, NextResponse } from "next/server";
import React from "react";
import type { ReportSheetProps } from "@/components/pdf/ReportSheetPDF";

// Force Node.js runtime and dynamic execution — react-pdf cannot run at build-time or on Edge runtime
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60; // Vercel Pro: up to 60s; Hobby: 10s

export async function POST(req: NextRequest) {
    try {
        const [{ renderToBuffer }, { ReportSheetPDF }] = await Promise.all([
            import("@react-pdf/renderer"),
            import("@/components/pdf/ReportSheetPDF"),
        ]);

        const body = await req.json();

        // Accept either a single report or an array (for bulk export)
        const reports: ReportSheetProps[] = Array.isArray(body.reports)
            ? body.reports
            : body.report
                ? [body.report]
                : null;

        if (!reports || reports.length === 0) {
            return NextResponse.json({ error: "Missing report data" }, { status: 400 });
        }

        const filename: string = body.filename || "report.pdf";

        // Render the PDF document to a buffer
        const element = React.createElement(ReportSheetPDF, { reports }) as React.ReactElement<any>;
        const pdfBuffer = await renderToBuffer(element);

        return new NextResponse(new Uint8Array(pdfBuffer), {
            status: 200,
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${filename}"`,
                "Content-Length": String(pdfBuffer.byteLength),
            },
        });
    } catch (error: any) {
        console.error("[report-pdf] PDF generation failed:", error);
        return NextResponse.json(
            { error: "Failed to generate PDF.", message: error?.message || "Unknown error" },
            { status: 500 }
        );
    }
}
