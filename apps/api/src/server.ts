import express, { Request, Response } from "express";
import cors from "cors";
import puppeteer from "puppeteer";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Use a shared secret to protect the API
const API_SECRET = process.env.INTERNAL_API_SECRET || "genalpha-internal-shared-secret-auth";

app.use(cors());
app.use(express.json({ limit: "50mb" }));

app.get("/health", (req: Request, res: Response) => {
    res.json({ status: "ok", service: "myEduPortal-Heavy-Backend" });
});

app.post("/api/export/pdf", async (req: Request, res: Response) => {
    try {
        const { html, filename, origin, secret } = req.body;

        // Basic security check
        if (API_SECRET && secret !== API_SECRET) {
            return res.status(401).json({ error: "Unauthorized" });
        }

        if (!html) {
            return res.status(400).json({ error: "Missing html body" });
        }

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

        const isRender = !!process.env.RENDER || !!process.env.PUPPETEER_CACHE_DIR;
        let executablePath: string | undefined = undefined;

        if (isRender) {
            const fs = await import("fs");
            const path = await import("path");

            // Puppeteer installs chrome to: <cacheDir>/chrome/linux-<version>/chrome-linux64/chrome
            // We scan for any installed version dynamically instead of hardcoding the version.
            const cacheDir = process.env.PUPPETEER_CACHE_DIR || "/opt/render/.cache/puppeteer";
            const chromeCacheDir = path.join(cacheDir, "chrome");

            try {
                if (fs.existsSync(chromeCacheDir)) {
                    const versions = fs.readdirSync(chromeCacheDir).filter(d => d.startsWith("linux-"));
                    for (const version of versions) {
                        const candidate = path.join(chromeCacheDir, version, "chrome-linux64", "chrome");
                        if (fs.existsSync(candidate)) {
                            executablePath = candidate;
                            console.log(`[puppeteer] Found Chrome at: ${executablePath}`);
                            break;
                        }
                    }
                }
            } catch (e) {
                console.warn("[puppeteer] Error scanning cache dir:", e);
            }

            if (!executablePath) {
                // Fallback: system chromium installations
                const fallbacks = [
                    "/usr/bin/google-chrome-stable",
                    "/usr/bin/google-chrome",
                    "/usr/bin/chromium-browser",
                    "/usr/bin/chromium",
                ];
                for (const p of fallbacks) {
                    if (fs.existsSync(p)) {
                        executablePath = p;
                        console.log(`[puppeteer] Using system Chrome at: ${p}`);
                        break;
                    }
                }
            }

            if (!executablePath) {
                console.error("[puppeteer] CRITICAL: No Chrome binary found!");
            }
        }

        const browser = await puppeteer.launch({
            executablePath: executablePath,
            headless: true,
            args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-gpu",
                "--single-process",
            ],
        });

        try {
            const page = await browser.newPage();
            await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });

            await page.setContent(fullHtml, {
                waitUntil: "networkidle0",
                timeout: 30000,
            });

            await new Promise(r => setTimeout(r, 500));

            const pdfUint8 = await page.pdf({
                format: "A4",
                margin: {
                    top: "0.75in",
                    bottom: "0.75in",
                    left: "0.75in",
                    right: "0.75in",
                },
                printBackground: true,
                preferCSSPageSize: false,
            });

            const pdfBuffer = Buffer.from(pdfUint8);

            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", `attachment; filename="${filename ?? "report.pdf"}"`);
            res.setHeader("Content-Length", pdfBuffer.byteLength.toString());
            res.send(pdfBuffer);

        } finally {
            await browser.close();
        }
    } catch (error: any) {
        console.error("[report-pdf] PDF generation failed:", error);
        res.status(500).json({ error: "PDF generation failed", detail: error?.message });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Heavy Processing Backend running at http://localhost:${PORT}`);
});
