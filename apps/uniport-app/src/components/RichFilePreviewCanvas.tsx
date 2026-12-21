import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { CheckCircle2, Download, FileSpreadsheet, FileText, Loader2, ZoomIn, ZoomOut } from "lucide-react";

let autoSavePending = false;

/**
 * Arms a one-shot automatic save-to-device trigger the next time RichFilePreviewCanvas opens.
 * Lets 1-tap "Download" buttons on E-Note cards immediately write to Downloads/SchMgt UniPort/.
 */
export function armNextPreviewAutoSave(): void {
    autoSavePending = true;
}

interface RichFilePreviewCanvasProps {
    blob?: Blob | null;
    objectUrl: string;
    filename: string;
    mimeType: string;
    title: string;
    onTriggerSave?: () => void;
    saving?: boolean;
}

function getExtension(filename: string): string {
    const clean = filename.split("?")[0].trim().toLowerCase();
    const parts = clean.split(".");
    return parts.length > 1 ? parts.pop() || "" : "";
}

function PdfCanvasRenderer({
    blob,
    title,
    objectUrl,
    onTriggerSave,
    saving,
}: {
    blob: Blob;
    title: string;
    objectUrl: string;
    onTriggerSave?: () => void;
    saving?: boolean;
}) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [loading, setLoading] = useState(true);
    const [pageCount, setPageCount] = useState(0);
    const [scale, setScale] = useState(1.25);
    const [renderError, setRenderError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        let pdfDoc: any = null;

        (async () => {
            setLoading(true);
            setRenderError(null);
            try {
                const pdfjs = await import("pdfjs-dist");
                pdfjs.GlobalWorkerOptions.workerSrc = new URL(
                    "pdfjs-dist/build/pdf.worker.min.mjs",
                    import.meta.url
                ).toString();

                const buffer = await blob.arrayBuffer();
                const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
                pdfDoc = await loadingTask.promise;
                if (cancelled) return;

                setPageCount(pdfDoc.numPages || 0);
                const host = containerRef.current;
                if (!host) return;
                host.innerHTML = "";

                const maxWidth = Math.max(300, Math.min(860, (host.clientWidth || 720) - 24));
                const pagesToRender = Math.min(pdfDoc.numPages, 60);

                for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
                    if (cancelled) return;
                    const page = await pdfDoc.getPage(pageNum);
                    const baseViewport = page.getViewport({ scale: 1 });
                    const fitScale = (maxWidth / baseViewport.width) * (scale / 1.15);
                    const viewport = page.getViewport({ scale: Math.max(0.6, Math.min(2.6, fitScale)) });

                    const pageWrapper = document.createElement("div");
                    pageWrapper.className = "mb-4 rounded-xl overflow-hidden shadow-md bg-white border border-slate-200";
                    const canvas = document.createElement("canvas");
                    const dpr = Math.min(window.devicePixelRatio || 1, 2);
                    canvas.width = Math.floor(viewport.width * dpr);
                    canvas.height = Math.floor(viewport.height * dpr);
                    canvas.style.width = `${Math.floor(viewport.width)}px`;
                    canvas.style.height = `${Math.floor(viewport.height)}px`;

                    const ctx = canvas.getContext("2d");
                    if (ctx) {
                        ctx.scale(dpr, dpr);
                        await page.render({ canvasContext: ctx, viewport }).promise;
                    }
                    pageWrapper.appendChild(canvas);
                    host.appendChild(pageWrapper);
                }
            } catch (err: any) {
                if (!cancelled) {
                    setRenderError(err?.message || "Unable to render PDF pages cleanly.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
            if (pdfDoc && typeof pdfDoc.destroy === "function") {
                void pdfDoc.destroy();
            }
        };
    }, [blob, scale]);

    if (renderError) {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-4">
                <iframe
                    src={`${objectUrl}#toolbar=1`}
                    title={title}
                    className="w-full h-full min-h-[70vh] rounded-xl bg-white border border-slate-300 dark:border-slate-700"
                />
                {onTriggerSave && (
                    <button
                        type="button"
                        onClick={onTriggerSave}
                        disabled={saving}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-2"
                    >
                        <Download className="w-4 h-4" />
                        Save PDF to Device
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="w-full h-full flex flex-col items-center overflow-auto">
            <div className="sticky top-0 z-10 mb-3 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 text-white text-xs shadow border border-slate-700">
                <span className="font-semibold px-1.5">
                    {pageCount > 0 ? `${pageCount} page${pageCount === 1 ? "" : "s"}` : "Rendering PDF..."}
                </span>
                <button
                    type="button"
                    onClick={() => setScale((s) => Math.max(0.75, +(s - 0.15).toFixed(2)))}
                    className="p-1 rounded-full hover:bg-slate-800"
                    title="Zoom Out"
                >
                    <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center font-mono text-[11px]">{Math.round(scale * 100)}%</span>
                <button
                    type="button"
                    onClick={() => setScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}
                    className="p-1 rounded-full hover:bg-slate-800"
                    title="Zoom In"
                >
                    <ZoomIn className="w-3.5 h-3.5" />
                </button>
            </div>

            {loading && (
                <div className="flex items-center gap-2 py-8 text-slate-300 text-xs">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Rendering PDF pages inside app...</span>
                </div>
            )}
            <div ref={containerRef} className="w-full max-w-4xl flex flex-col items-center pb-6" />
        </div>
    );
}

/**
 * Rich cross-platform in-app document & E-Note previewer supporting PDFs (canvas rendering for both
 * Windows & Android WebView), Word (.docx via mammoth), Spreadsheets (.xlsx/.xls/.csv), Text/Markdown/JSON,
 * Images, and Audio/Video playback.
 */
export function RichFilePreviewCanvas({
    blob: externalBlob,
    objectUrl,
    filename,
    mimeType,
    title,
    onTriggerSave,
    saving,
}: RichFilePreviewCanvasProps) {
    const [resolvedBlob, setResolvedBlob] = useState<Blob | null>(externalBlob ?? null);
    const [autoSaveFired, setAutoSaveFired] = useState(false);

    useEffect(() => {
        if (!autoSavePending || !onTriggerSave || !resolvedBlob || autoSaveFired) return;
        autoSavePending = false;
        setAutoSaveFired(true);
        const timer = setTimeout(() => {
            onTriggerSave();
        }, 120);
        return () => clearTimeout(timer);
    }, [resolvedBlob, onTriggerSave, autoSaveFired]);

    useEffect(() => {
        if (externalBlob) {
            setResolvedBlob(externalBlob);
            return;
        }
        let cancelled = false;
        fetch(objectUrl)
            .then((r) => r.blob())
            .then((b) => {
                if (!cancelled) setResolvedBlob(b);
            })
            .catch(() => {
                if (!cancelled) setResolvedBlob(null);
            });
        return () => {
            cancelled = true;
        };
    }, [externalBlob, objectUrl]);

    const blob = resolvedBlob;
    const ext = getExtension(filename);
    const mime = (mimeType || blob?.type || "").toLowerCase();

    const isPdf = mime.includes("pdf") || ext === "pdf";
    const isImage = mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext);
    const isAudio = mime.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac"].includes(ext);
    const isVideo = mime.startsWith("video/") || ["mp4", "webm", "mov", "m4v"].includes(ext);
    const isDocx =
        mime.includes("wordprocessingml") ||
        mime.includes("msword") ||
        ext === "docx";
    const isSpreadsheet =
        mime.includes("spreadsheet") ||
        mime.includes("excel") ||
        mime.includes("csv") ||
        ["xlsx", "xls", "csv", "ods"].includes(ext);
    const isTextLike =
        mime.startsWith("text/") ||
        mime.includes("json") ||
        ["txt", "md", "markdown", "json", "log", "html"].includes(ext);

    const [docxHtml, setDocxHtml] = useState<string | null>(null);
    const [sheets, setSheets] = useState<Array<{ name: string; rows: string[][] }>>([]);
    const [activeSheetIdx, setActiveSheetIdx] = useState(0);
    const [textPreview, setTextPreview] = useState<string | null>(null);
    const [parseError, setParseError] = useState<string | null>(null);
    const [parsing, setParsing] = useState(false);

    useEffect(() => {
        if (!blob) return;
        let cancelled = false;
        setDocxHtml(null);
        setSheets([]);
        setTextPreview(null);
        setParseError(null);

        if (isDocx) {
            setParsing(true);
            (async () => {
                try {
                    const mammoth = await import("mammoth");
                    const arrayBuffer = await blob.arrayBuffer();
                    const res = await mammoth.convertToHtml({ arrayBuffer });
                    if (!cancelled) {
                        setDocxHtml(DOMPurify.sanitize(res.value || "<p>Empty document.</p>"));
                    }
                } catch (e: any) {
                    if (!cancelled) setParseError(e?.message || "Failed to preview Word document.");
                } finally {
                    if (!cancelled) setParsing(false);
                }
            })();
        } else if (isSpreadsheet) {
            setParsing(true);
            (async () => {
                try {
                    const XLSX = await import("xlsx");
                    const arrayBuffer = await blob.arrayBuffer();
                    const wb = XLSX.read(arrayBuffer, { type: "array" });
                    const parsedSheets = wb.SheetNames.map((name) => {
                        const ws = wb.Sheets[name];
                        const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" });
                        return {
                            name,
                            rows: rows.slice(0, 300).map((r) => r.map((c) => String(c ?? ""))),
                        };
                    });
                    if (!cancelled) {
                        setSheets(parsedSheets);
                        setActiveSheetIdx(0);
                    }
                } catch (e: any) {
                    if (!cancelled) setParseError(e?.message || "Failed to preview spreadsheet.");
                } finally {
                    if (!cancelled) setParsing(false);
                }
            })();
        } else if (isTextLike) {
            setParsing(true);
            blob.text()
                .then((t) => {
                    if (!cancelled) setTextPreview(t.slice(0, 200_000));
                })
                .catch((e: any) => {
                    if (!cancelled) setParseError(e?.message || "Unable to read text content.");
                })
                .finally(() => {
                    if (!cancelled) setParsing(false);
                });
        }

        return () => {
            cancelled = true;
        };
    }, [blob, isDocx, isSpreadsheet, isTextLike]);

    if (!blob) {
        return (
            <div className="flex items-center gap-2 text-slate-300 text-xs py-12">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Preparing in-app preview for {filename}...</span>
            </div>
        );
    }

    if (isPdf) {
        return (
            <div className="w-full h-full flex flex-col items-center">
                {autoSaveFired && (
                    <div className="mb-3 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-2 shadow">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Saving file to your device Downloads/SchMgt UniPort folder...</span>
                    </div>
                )}
                <PdfCanvasRenderer
                    blob={blob}
                    title={title}
                    objectUrl={objectUrl}
                    onTriggerSave={onTriggerSave}
                    saving={saving}
                />
            </div>
        );
    }

    if (isImage) {
        return (
            <img
                src={objectUrl}
                alt={title}
                className="max-w-full max-h-[78vh] rounded-xl shadow-lg object-contain bg-white"
            />
        );
    }

    if (isAudio) {
        return (
            <div className="max-w-md w-full bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center space-y-4">
                <p className="text-sm font-bold text-white">{title}</p>
                <audio controls src={objectUrl} className="w-full" />
            </div>
        );
    }

    if (isVideo) {
        return (
            <video
                controls
                src={objectUrl}
                className="max-w-4xl w-full max-h-[75vh] rounded-xl bg-black border border-slate-800"
            />
        );
    }

    if (parsing) {
        return (
            <div className="flex items-center gap-2 text-slate-300 text-xs py-12">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Preparing in-app preview for {filename}...</span>
            </div>
        );
    }

    if (docxHtml !== null && !parseError) {
        return (
            <div className="w-full max-w-3xl bg-white text-slate-900 rounded-2xl p-6 sm:p-8 shadow-lg overflow-auto max-h-[78vh] prose prose-sm max-w-none border border-slate-200">
                <div dangerouslySetInnerHTML={{ __html: docxHtml }} />
            </div>
        );
    }

    if (sheets.length > 0 && !parseError) {
        const current = sheets[activeSheetIdx] || sheets[0];
        return (
            <div className="w-full max-w-5xl bg-white text-slate-900 rounded-2xl shadow-lg overflow-hidden border border-slate-200 flex flex-col max-h-[78vh]">
                {sheets.length > 1 && (
                    <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 border-b border-slate-200 overflow-x-auto">
                        {sheets.map((sh, idx) => (
                            <button
                                key={sh.name}
                                type="button"
                                onClick={() => setActiveSheetIdx(idx)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold shrink-0 ${
                                    idx === activeSheetIdx
                                        ? "bg-slate-900 text-white"
                                        : "bg-white text-slate-700 border border-slate-200"
                                }`}
                            >
                                <FileSpreadsheet className="w-3 h-3 inline mr-1" />
                                {sh.name}
                            </button>
                        ))}
                    </div>
                )}
                <div className="overflow-auto flex-1">
                    <table className="w-full text-xs text-left border-collapse">
                        <tbody>
                            {current.rows.map((row, rIdx) => (
                                <tr
                                    key={rIdx}
                                    className={
                                        rIdx === 0
                                            ? "bg-slate-100 font-bold text-slate-900"
                                            : "border-t border-slate-100 hover:bg-slate-50"
                                    }
                                >
                                    {row.map((cell, cIdx) => (
                                        <td
                                            key={cIdx}
                                            className="px-3 py-1.5 border-r border-slate-100 whitespace-nowrap"
                                        >
                                            {cell}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

    if (textPreview !== null && !parseError) {
        return (
            <pre className="w-full max-w-4xl bg-white text-slate-900 rounded-2xl p-5 shadow-lg overflow-auto max-h-[78vh] text-xs font-mono whitespace-pre-wrap border border-slate-200">
                {textPreview}
            </pre>
        );
    }

    return (
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
            <FileText className="w-10 h-10 text-indigo-400 mx-auto" />
            <div>
                <p className="text-sm font-bold text-white">{filename}</p>
                <p className="text-xs text-slate-400 mt-1">
                    {parseError || `Inline preview is not supported for .${ext || mime} files. Save the file directly to your device to open it.`}
                </p>
            </div>
            {onTriggerSave && (
                <button
                    type="button"
                    onClick={onTriggerSave}
                    disabled={saving}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2"
                >
                    {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <Download className="w-4 h-4" />
                    )}
                    {saving ? "Saving to Device..." : "Save to Device"}
                </button>
            )}
        </div>
    );
}
