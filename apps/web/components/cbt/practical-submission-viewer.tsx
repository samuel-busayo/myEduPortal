"use client";

import React, { useState, useMemo } from "react";
import {
    FileText,
    FileSpreadsheet,
    Presentation,
    Paperclip,
    Download,
    Eye,
    Calculator,
    CheckCircle2,
    Layers,
    FileDown,
    ExternalLink
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RichContent } from "@/components/editor/rich-content";
import DOMPurify from "dompurify";

export interface AttachedFile {
    name: string;
    dataUrl: string;
    size: number;
    type?: string;
    uploadedAt?: string;
}

export interface TaskWorkItem {
    word?: string;
    spreadsheet?: string;
    presentation?: string;
    fileAttachment?: AttachedFile | null;
}

export function parseTaskWork(raw: string | null | undefined): TaskWorkItem {
    if (!raw || !raw.trim()) return {};
    try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
            if (parsed.__multiTool) {
                return {
                    word: parsed.word || "",
                    spreadsheet: parsed.spreadsheet || "",
                    presentation: parsed.presentation || "",
                    fileAttachment: parsed.fileAttachment || null,
                };
            }
            // v2 spreadsheet: { version:2, sheets:[...] }
            if (parsed.version === 2 && Array.isArray(parsed.sheets)) {
                return { spreadsheet: raw };
            }
            // v2 presentation: { version:2, slides:[...] }
            if (parsed.version === 2 && Array.isArray(parsed.slides)) {
                return { presentation: raw };
            }
            if (Array.isArray(parsed)) {
                return { presentation: raw };
            }
            const keys = Object.keys(parsed);
            if (keys.some(k => /^[A-Z]\d+$/.test(k))) {
                return { spreadsheet: raw };
            }
        }
    } catch {
        // Plain text or html string
    }
    return { word: raw };
}

interface PracticalSubmissionViewerProps {
    openAnswer?: string | null;
    fileUploadUrl?: string | null;
    fileUploadName?: string | null;
    questionBody?: string;
    scoreValue?: number;
    filePrompt?: string | null;
}

export function PracticalSubmissionViewer({
    openAnswer,
    fileUploadUrl,
    fileUploadName,
    questionBody,
    scoreValue,
    filePrompt,
}: PracticalSubmissionViewerProps) {
    const work = useMemo(() => parseTaskWork(openAnswer), [openAnswer]);

    // Check which tools have content
    const hasWord = !!(work.word && work.word.trim() && work.word !== "<p></p>" && work.word !== "<p><br></p>");
    
    const [activeSheetIdx, setActiveSheetIdx] = useState(0);

    const spreadsheetData = useMemo(() => {
        if (!work.spreadsheet) return null;
        try {
            const raw = JSON.parse(work.spreadsheet);
            // v2 format: { version: 2, sheets: [{ name, cells: { A1: { v, style } } }] }
            if (raw && raw.version === 2 && Array.isArray(raw.sheets)) {
                const sheets = raw.sheets.map((sheet: any) => {
                    const cells: Record<string, { value: string; formula: string; style?: any }> = {};
                    for (const [key, cell] of Object.entries(sheet.cells as Record<string, { v: string; style?: any }>)) {
                        cells[key] = {
                            value: cell.v ?? "",
                            formula: String(cell.v ?? "").startsWith("=") ? String(cell.v) : "",
                            style: cell.style,
                        };
                    }
                    return { name: sheet.name || "Sheet", cells };
                });
                return sheets.length > 0 ? sheets : null;
            }
            // v1 format: flat { A1: "value" }
            if (raw && typeof raw === "object" && !Array.isArray(raw) && !raw.__multiTool) {
                const cells: Record<string, { value: string; formula: string }> = {};
                for (const [key, val] of Object.entries(raw as Record<string, string>)) {
                    if (/^[A-Z]{1,3}\d+$/.test(key)) {
                        cells[key] = {
                            value: String(val),
                            formula: String(val).startsWith("=") ? String(val) : "",
                        };
                    }
                }
                return Object.keys(cells).length > 0 ? [{ name: "Sheet1", cells }] : null;
            }
        } catch {
            return null;
        }
        return null;
    }, [work.spreadsheet]);

    const activeSheetData = spreadsheetData?.[activeSheetIdx]?.cells ?? null;
    const hasSpreadsheet = !!spreadsheetData;

    const presentationSlides = useMemo(() => {
        if (!work.presentation) return null;
        try {
            const parsed = JSON.parse(work.presentation);
            // v2 format: { version: 2, slides: [...], master: {...} }
            if (parsed && parsed.version === 2 && Array.isArray(parsed.slides)) {
                return parsed.slides.map((slide: any) => {
                    const titleEl = slide.elements?.find((e: any) => e.type === "text" && e.style?.bold);
                    const bodyEls = slide.elements?.filter((e: any) => e.type === "text" && !e.style?.bold) ?? [];
                    const imgEls = slide.elements?.filter((e: any) => e.type === "image" && e.content) ?? [];
                    return {
                        id: slide.id,
                        title: titleEl?.content?.split("\n")[0] || "Untitled Slide",
                        content: bodyEls.map((e: any) => e.content).join("\n"),
                        images: imgEls.map((e: any) => e.content as string),
                        layout: slide.layout,
                        notes: slide.notes || "",
                        bgColor: parsed.master?.bgColor || "#ffffff",
                    };
                });
            }
            // v1 format: Slide[] = [{ id, title, content, bgColor, titleColor }]
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        } catch {
            return null;
        }
        return null;
    }, [work.presentation]);
    const hasPresentation = !!presentationSlides;

    const attachment = useMemo(() => {
        const base = work.fileAttachment || (fileUploadUrl ? {
            name: fileUploadName || "Attached_Document",
            dataUrl: fileUploadUrl,
            size: 0,
            type: "file",
        } : null);
        if (!base) return null;
        const resolvedUrl = fileUploadUrl || base.dataUrl || "";
        return {
            ...base,
            name: base.name || fileUploadName || "Attached_Document",
            dataUrl: resolvedUrl,
        };
    }, [work.fileAttachment, fileUploadUrl, fileUploadName]);
    const hasAttachment = Boolean(attachment && attachment.dataUrl);

    // Default to the first tool that has work
    const initialTab = useMemo<"word" | "spreadsheet" | "presentation" | "attachment">(() => {
        if (hasWord) return "word";
        if (hasSpreadsheet) return "spreadsheet";
        if (hasPresentation) return "presentation";
        if (hasAttachment) return "attachment";
        return "word";
    }, [hasWord, hasSpreadsheet, hasPresentation, hasAttachment]);

    const [activeTab, setActiveTab] = useState<"word" | "spreadsheet" | "presentation" | "attachment">(initialTab);

    // Spreadsheet state
    const [selectedCell, setSelectedCell] = useState<string>("A1");

    // Presentation slide state
    const [activeSlideIndex, setActiveSlideIndex] = useState(0);

    const cols = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
    const rows = Array.from({ length: 20 }, (_, i) => i + 1);

    return (
        <div className="space-y-4">
            {/* Task Prompt / Question Header */}
            {questionBody && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-800 break-words [overflow-wrap:anywhere] max-w-full overflow-hidden">
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                        <span className="font-black uppercase tracking-wider text-[10px] text-primary flex items-center gap-1">
                            <Layers className="h-3 w-3 shrink-0" /> Practical Task Prompt
                        </span>
                        {scoreValue !== undefined && (
                            <span className="font-bold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded text-[10px] shrink-0">
                                {scoreValue} pts
                            </span>
                        )}
                    </div>
                    <div className="text-slate-800 text-xs sm:text-sm leading-relaxed break-words [overflow-wrap:anywhere] whitespace-normal max-w-full">
                        <RichContent html={questionBody} className="font-medium leading-relaxed text-slate-800 text-xs sm:text-sm break-words [overflow-wrap:anywhere] whitespace-normal max-w-full" />
                    </div>
                    {filePrompt && (
                        <div className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 font-medium break-words [overflow-wrap:anywhere] whitespace-normal max-w-full">
                            <span className="font-black uppercase tracking-wider text-[10px] text-amber-900 block mb-0.5">Instructions:</span>
                            <span>{filePrompt}</span>
                        </div>
                    )}
                </div>
            )}

            {/* Tool Tabs */}
            <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 overflow-x-auto">
                <button
                    type="button"
                    onClick={() => setActiveTab("word")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeTab === "word"
                            ? "bg-blue-600 text-white shadow-sm"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Word Document</span>
                    {hasWord && (
                        <span className={`h-2 w-2 rounded-full ${activeTab === "word" ? "bg-white" : "bg-blue-500"}`} />
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("spreadsheet")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeTab === "spreadsheet"
                            ? "bg-emerald-600 text-white shadow-sm"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>Spreadsheet</span>
                    {hasSpreadsheet && (
                        <span className={`h-2 w-2 rounded-full ${activeTab === "spreadsheet" ? "bg-white" : "bg-emerald-500"}`} />
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("presentation")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeTab === "presentation"
                            ? "bg-amber-600 text-white shadow-sm"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                >
                    <Presentation className="h-3.5 w-3.5" />
                    <span>Presentation</span>
                    {hasPresentation && (
                        <span className={`h-2 w-2 rounded-full ${activeTab === "presentation" ? "bg-white" : "bg-amber-500"}`} />
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("attachment")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeTab === "attachment"
                            ? "bg-purple-600 text-white shadow-sm"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                >
                    <Paperclip className="h-3.5 w-3.5" />
                    <span>File Attachment</span>
                    {hasAttachment && (
                        <span className={`h-2 w-2 rounded-full ${activeTab === "attachment" ? "bg-white" : "bg-purple-500"}`} />
                    )}
                </button>
            </div>

            {/* Tab Contents */}
            <div className="bg-slate-50/50 rounded-xl border border-slate-200 p-3 min-h-[320px]">
                {/* 1. WORD PROCESSOR DOCUMENT PREVIEW */}
                {activeTab === "word" && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase tracking-wider px-1">
                            <span>Read-Only Word Document View</span>
                            <span>{hasWord ? "Student Content Submitted" : "Empty Document"}</span>
                        </div>
                        {hasWord ? (
                            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 max-h-[480px] overflow-y-auto">
                                <div
                                    className="prose prose-sm prose-slate max-w-none break-words whitespace-pre-wrap leading-relaxed select-text"
                                    dangerouslySetInnerHTML={{
                                        __html: DOMPurify.sanitize(work.word || "", {
                                            ALLOWED_TAGS: ["p","br","div","span","h1","h2","h3","h4","b","strong","i","em","u","s","sub","sup","ul","ol","li","table","thead","tbody","tr","th","td","img","hr","blockquote","code","pre","font"],
                                            ALLOWED_ATTR: ["style","class","src","alt","width","height","border","cellpadding","cellspacing","colspan","rowspan","color","size","face","align","valign"],
                                            FORBID_TAGS: ["script","iframe","object","embed","form","input","a"],
                                            FORBID_ATTR: ["onerror","onclick","onload","onmouseover","href"],
                                        })
                                    }}
                                />
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 text-xs italic">
                                No text or document content entered by the student for this practical task.
                            </div>
                        )}
                    </div>
                )}

                {/* 2. SPREADSHEET PREVIEW */}
                {activeTab === "spreadsheet" && (
                    <div className="space-y-2">
                        {hasSpreadsheet ? (
                            <div className="space-y-2">
                                {/* Sheet Tabs */}
                                {spreadsheetData && spreadsheetData.length > 1 && (
                                    <div className="flex gap-1 overflow-x-auto pb-1">
                                        {spreadsheetData.map((sheet: { name: string; cells: Record<string, any> }, si: number) => (
                                            <button key={si} type="button"
                                                onClick={() => { setActiveSheetIdx(si); setSelectedCell("A1"); }}
                                                className={`px-3 py-1 rounded-t-lg text-xs font-bold border-b-2 transition-all whitespace-nowrap ${
                                                    activeSheetIdx === si
                                                        ? "border-emerald-600 text-emerald-800 bg-emerald-50"
                                                        : "border-transparent text-slate-500 hover:bg-slate-100"
                                                }`}>
                                                {sheet.name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {/* Formula Bar */}
                                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono">
                                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                        {selectedCell}
                                    </span>
                                    <span className="text-slate-400">fx:</span>
                                    <span className="text-slate-800 font-medium truncate flex-1">
                                        {activeSheetData?.[selectedCell]?.formula || activeSheetData?.[selectedCell]?.value || "—"}
                                    </span>
                                </div>

                                {/* Spreadsheet Grid */}
                                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto max-h-[420px] overflow-y-auto">
                                    <table className="w-full text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-slate-100/80 sticky top-0 z-10 border-b border-slate-200">
                                                <th className="w-10 p-1.5 text-center font-bold text-slate-400 bg-slate-100 border-r border-slate-200 select-none">
                                                    #
                                                </th>
                                                {cols.map(c => (
                                                    <th
                                                        key={c}
                                                        className="min-w-[90px] p-1.5 text-center font-bold text-slate-600 border-r border-slate-200 select-none"
                                                    >
                                                        {c}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.map(r => (
                                                <tr key={r} className="border-b border-slate-100 hover:bg-slate-50/50">
                                                    <td className="p-1 text-center font-mono text-[10px] text-slate-400 bg-slate-50 border-r border-slate-200 select-none">
                                                        {r}
                                                    </td>
                                                    {cols.map(c => {
                                                        const cellKey = `${c}${r}`;
                                                        const cell = activeSheetData?.[cellKey];
                                                        const isSelected = selectedCell === cellKey;
                                                        const hasVal = !!cell && (cell.value !== "" || cell.formula !== "");
                                                        return (
                                                            <td
                                                                key={cellKey}
                                                                onClick={() => setSelectedCell(cellKey)}
                                                                className={`p-1.5 text-xs border-r border-slate-200 truncate cursor-pointer transition-colors ${
                                                                    isSelected
                                                                        ? "bg-emerald-100/60 ring-2 ring-emerald-500 ring-inset"
                                                                        : hasVal
                                                                        ? "bg-emerald-50/40"
                                                                        : "text-slate-600"
                                                                }`}
                                                                style={{
                                                                    fontWeight: cell?.style?.bold ? "bold" : "normal",
                                                                    fontStyle: cell?.style?.italic ? "italic" : "normal",
                                                                    textDecoration: cell?.style?.underline ? "underline" : "none",
                                                                    textAlign: cell?.style?.align || "left",
                                                                    color: cell?.style?.color || undefined,
                                                                    backgroundColor: isSelected
                                                                        ? undefined
                                                                        : cell?.style?.bgColor || undefined,
                                                                }}
                                                            >
                                                                {cell?.value || ""}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 text-xs italic">
                                No spreadsheet cells or formulas entered by the student for this practical task.
                            </div>
                        )}
                    </div>
                )}

                {/* 3. PRESENTATION SLIDES PREVIEW */}
                {activeTab === "presentation" && (
                    <div className="space-y-2">
                        {hasPresentation ? (
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                {/* Slide Thumbnails */}
                                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                                    {presentationSlides?.map((slide: any, index: number) => (
                                        <button
                                            key={slide.id || index}
                                            type="button"
                                            onClick={() => setActiveSlideIndex(index)}
                                            className={`w-full text-left p-2.5 rounded-lg border text-xs transition-all ${
                                                activeSlideIndex === index
                                                    ? "bg-amber-50 border-amber-400 shadow-sm ring-1 ring-amber-400"
                                                    : "bg-white border-slate-200 hover:bg-slate-50"
                                            }`}
                                        >
                                            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-1">
                                                <span>Slide {index + 1}</span>
                                                <span className="capitalize">{slide.layout || "standard"}</span>
                                            </div>
                                            <p className="font-bold text-slate-800 truncate">
                                                {slide.title || "Untitled Slide"}
                                            </p>
                                        </button>
                                    ))}
                                </div>

                                {/* Slide Stage Display */}
                                <div className="md:col-span-3 space-y-2">
                                    {presentationSlides && presentationSlides[activeSlideIndex] && (() => {
                                        const slide = presentationSlides[activeSlideIndex];
                                        return (
                                            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 aspect-[16/10] flex flex-col justify-between"
                                                style={{ backgroundColor: slide.bgColor || "#ffffff" }}>
                                                <div className="flex-1">
                                                    <h2 className="text-xl font-black border-b border-slate-100 pb-2 mb-3 truncate"
                                                        style={{ color: slide.titleColor || "#1e293b" }}>
                                                        {slide.title || "Untitled Slide"}
                                                    </h2>
                                                    {/* Images */}
                                                    {slide.images && slide.images.length > 0 && (
                                                        <div className="flex gap-2 mb-3 flex-wrap">
                                                            {slide.images.slice(0, 3).map((src: string, ii: number) => (
                                                                <img key={ii} src={src} alt="slide image"
                                                                    className="h-20 w-auto rounded-lg object-cover border border-slate-200" />
                                                            ))}
                                                        </div>
                                                    )}
                                                    <div className="text-sm whitespace-pre-wrap leading-relaxed opacity-80"
                                                        style={{ color: slide.titleColor || "#475569" }}>
                                                        {slide.content || <span className="italic opacity-50">No slide content.</span>}
                                                    </div>
                                                </div>
                                                {slide.notes && (
                                                    <div className="mt-3 pt-3 border-t border-slate-100 bg-amber-50/60 rounded-lg p-2.5 text-xs text-amber-900">
                                                        <span className="font-bold uppercase tracking-wider text-[10px] text-amber-700 block mb-0.5">Speaker Notes:</span>
                                                        {slide.notes}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 text-xs italic">
                                No presentation slides created by the student for this practical task.
                            </div>
                        )}
                    </div>
                )}

                {/* 4. ATTACHED FILE PREVIEW */}
                {activeTab === "attachment" && (
                    <div className="space-y-3">
                        {hasAttachment && attachment ? (
                            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                                <div className="flex items-center justify-between gap-4 flex-wrap">
                                    <div className="flex items-center gap-3">
                                        <div className="h-12 w-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-200">
                                            <Paperclip className="h-6 w-6" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-slate-900 text-sm">{attachment.name}</h4>
                                            <p className="text-xs text-slate-400 font-medium">
                                                {attachment.size ? `${(attachment.size / 1024).toFixed(1)} KB` : "Attached Document"}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <a
                                            href={attachment.dataUrl}
                                            download={attachment.name}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            Download File
                                        </a>
                                        {attachment.dataUrl.startsWith("http") && (
                                            <a
                                                href={attachment.dataUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-xs font-bold transition-colors"
                                            >
                                                <ExternalLink className="h-3.5 w-3.5" />
                                                Open
                                            </a>
                                        )}
                                    </div>
                                </div>

                                {/* If attachment is an image, show inline preview */}
                                {attachment.dataUrl && (attachment.dataUrl.startsWith("data:image/") || /\.(png|jpe?g|webp|gif)$/i.test(attachment.name)) && (
                                    <div className="mt-4 pt-4 border-t border-slate-100">
                                        <p className="text-xs font-bold text-slate-500 mb-2">Image Preview:</p>
                                        <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 flex justify-center max-h-[360px] overflow-hidden">
                                            <img
                                                src={
                                                    attachment.dataUrl.startsWith("/api/cbt/answers/")
                                                        ? `${attachment.dataUrl}?inline=1`
                                                        : attachment.dataUrl
                                                }
                                                alt={attachment.name}
                                                className="max-h-[340px] rounded-lg object-contain"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 text-xs italic">
                                No file was attached or uploaded by the student for this practical task.
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
