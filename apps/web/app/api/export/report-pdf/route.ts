import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        const { html, filename, origin } = await req.json();

        if (!html) {
            return NextResponse.json({ error: "Missing html body" }, { status: 400 });
        }

        // Wrap the HTML fragment in a full document so Puppeteer can resolve
        // relative image URLs (school logo, student passport photos, etc.).
        // The <base href> tells the browser what origin to use for relative paths.
        const baseHref = origin ?? "http://localhost:3000";
        const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <base href="${baseHref}" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #fff; font-family: Arial, sans-serif; font-size: 9px; color: #111; }
    img { max-width: 100%; }
  </style>
</head>
<body>${html}</body>
</html>`;

        // Dynamic import so Puppeteer is only loaded server-side
        const puppeteer = (await import("puppeteer")).default;

        const browser = await puppeteer.launch({
            headless: true,
            args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-gpu",
            ],
        });

        try {
            const page = await browser.newPage();

            // Set viewport to A4 width at 96dpi
            await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });

            // Set full HTML content — Puppeteer fetches all external resources
            // (images, fonts) natively, no CORS issues
            await page.setContent(fullHtml, {
                waitUntil: "networkidle0",
                timeout: 30000,
            });

            // Extra wait to ensure custom fonts / lazy images have painted
            await new Promise(r => setTimeout(r, 500));

            const pdfUint8 = await page.pdf({
                format: "A4",
                margin: {
                    top:    "0.75in",
                    bottom: "0.75in",
                    left:   "0.75in",
                    right:  "0.75in",
                },
                printBackground: true,   // render background colors and images
                preferCSSPageSize: false,
            });

            // page.pdf() returns Uint8Array in newer Puppeteer — convert to Buffer
            const pdfBuffer = Buffer.from(pdfUint8);

            return new NextResponse(pdfBuffer, {
                status: 200,
                headers: {
                    "Content-Type":        "application/pdf",
                    "Content-Disposition": `attachment; filename="${filename ?? "report.pdf"}"`,
                    "Content-Length":      pdfBuffer.byteLength.toString(),
                },
            });
        } finally {
            await browser.close();
        }
    } catch (error: any) {
        console.error("[report-pdf] PDF generation failed:", error);
        return NextResponse.json(
            { error: "PDF generation failed", detail: error?.message },
            { status: 500 }
        );
    }
}
