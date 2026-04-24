import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";


dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Use a shared secret to protect the API
const API_SECRET = process.env.INTERNAL_API_SECRET || "genalpha-internal-shared-secret-auth";

// Singleton browser instance for performance
let globalBrowser: any = null;
let isInitializing = false;

/**
 * Ensures a Playwright browser instance is running
 */
const getBrowser = async (): Promise<any> => {
    if (globalBrowser && globalBrowser.isConnected()) {
        return globalBrowser;
    }

    if (isInitializing) {
        // Wait briefly if it's currently initializing
        await new Promise(r => setTimeout(r, 1000));
        if (globalBrowser && globalBrowser.isConnected()) return globalBrowser;
    }

    isInitializing = true;
    console.log("[playwright] Launching new global browser instance...");
    
    try {
        // Configure Playwright cache directory before importing Playwright
        // using the "0" magic value to force it to look inside node_modules
        // which Render reliably preserves between build and runtime envs!
        if (!process.env.PLAYWRIGHT_BROWSERS_PATH) {
            process.env.PLAYWRIGHT_BROWSERS_PATH = "0";
        }
        
        const { chromium } = await import("playwright");

        globalBrowser = await chromium.launch({
            headless: true,
            args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-gpu",
                "--single-process",
                "--no-zygote"
            ],
        });
        console.log("[playwright] Browser launched successfully!");
        return globalBrowser;
    } catch (e) {
        console.error("[playwright] Failed to launch browser:", e);
        throw e;
    } finally {
        isInitializing = false;
    }
};

// Graceful shutdown
const cleanup = async () => {
    if (globalBrowser) {
        console.log("[playwright] Closing browser instance...");
        await globalBrowser.close();
        globalBrowser = null;
    }
    process.exit(0);
};

process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);

app.use(cors());
app.use(express.json({ limit: "50mb" }));

app.get("/health", (req: Request, res: Response) => {
    res.json({ 
        status: "ok", 
        service: "myEduPortal-Heavy-Backend",
        browserConnected: globalBrowser ? globalBrowser.isConnected() : false
    });
});

app.post("/api/export/pdf", async (req: Request, res: Response) => {
    let page = null;
    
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

        // Get the global browser instance ensuring we don't spawn multiple
        const browser = await getBrowser();
        
        // Use a new page per request for isolation
        page = await browser.newPage();
        
        // Set standard A4 viewport dimensions conceptually (A4 @ 96 DPI: 794x1123)
        await page.setViewportSize({ width: 794, height: 1123 });

        // Wait for all assets, fonts, and images to properly resolve
        await page.setContent(fullHtml, {
            waitUntil: "networkidle",
            timeout: 30000,
        });

        // Generate high quality PDF from the page
        const pdfBuffer = await page.pdf({
            format: "A4",
            printBackground: true,
            margin: {
                top: "0.75in",
                bottom: "0.75in",
                left: "0.75in",
                right: "0.75in",
            },
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${filename || "report.pdf"}"`);
        res.setHeader("Content-Length", pdfBuffer.byteLength.toString());
        
        // Return file as buffer response
        return res.send(pdfBuffer);

    } catch (error: any) {
        console.error("[report-pdf] PDF generation failed:", error);
        return res.status(500).json({ 
            error: "Failed to generate PDF. Internal server error.", 
            message: error?.message || "Unknown error occurred" 
        });
    } finally {
        if (page) {
            try {
                await page.close();
            } catch (e) {
                console.error("[report-pdf] Error closing page:", e);
            }
        }
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Heavy Processing Backend running at http://localhost:${PORT}`);
});
