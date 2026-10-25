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
    
    const spreadsheetData = useMemo(() => {
        if (!work.spreadsheet) return null;
        try {
            const data = JSON.parse(work.spreadsheet);
            return typeof data === "object" && Object.keys(data).length > 0 ? data : null;
        } catch {
            return null;
        }
    }, [work.spreadsheet]);
    const hasSpreadsheet = !!spreadsheetData;

    const presentationSlides = useMemo(() => {
        if (!work.presentation) return null;
        try {
            const slides = JSON.parse(work.presentation);
            return Array.isArray(slides) && slides.length > 0 ? slides : null;
        } catch {
            return null;
        }
    }, [work.presentation]);
    const hasPresentation = !!presentationSlides;

    const attachment = work.fileAttachment || (fileUploadUrl ? {
        name: fileUploadName || "Attached_Document",
        dataUrl: fileUploadUrl,
        size: 0,
        type: "file"
    } : null);
    const hasAttachment = !!attachment;

    // Default to the first tool that has work
    const initialTab = useMemo<"word" | "spreadsheet" | "presentation" | "attachment">(() => {
        if (hasWord) return "word";
        if (hasSpreadsheet) return "spreadsheet";
        if (hasPresentation) return "presentation";
        if (hasAttachment) return "attachment";
        return "word";
    }, [hasWord, hasSpreadsheet, hasPresentation, hasAttachment]);

    const [activeTab, setActiveTab] = useState<"word" | "spreadsheet" | "presentation" | "attachment">(initialTab);

    // Spreadsheet inspector state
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
                                    dangerouslySetInnerHTML={{ __html: work.word || "" }}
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
                                {/* Formula Bar */}
                                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono">
                                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                        {selectedCell}
                                    </span>
                                    <span className="text-slate-400">fx:</span>
                                    <span className="text-slate-800 font-medium truncate flex-1">
                                        {spreadsheetData?.[selectedCell]?.formula || spreadsheetData?.[selectedCell]?.value || "—"}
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
                                                        const cell = spreadsheetData?.[cellKey];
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
                                                                        ? "bg-emerald-50/40 text-slate-900 font-medium"
                                                                        : "text-slate-600"
                                                                }`}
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
                                    {presentationSlides && presentationSlides[activeSlideIndex] && (
                                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 aspect-[16/10] flex flex-col justify-between">
                                            <div>
                                                <h2 className="text-xl font-black text-slate-900 border-b border-slate-100 pb-2 mb-4">
                                                    {presentationSlides[activeSlideIndex].title || "Untitled Slide"}
                                                </h2>
                                                <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                                                    {presentationSlides[activeSlideIndex].content || (
                                                        <span className="text-slate-400 italic">No slide content.</span>
                                                    )}
                                                </div>
                                            </div>
                                            {presentationSlides[activeSlideIndex].notes && (
                                                <div className="mt-4 pt-3 border-t border-slate-100 bg-amber-50/60 rounded-lg p-2.5 text-xs text-amber-900">
                                                    <span className="font-bold uppercase tracking-wider text-[10px] text-amber-700 block mb-0.5">
                                                        Speaker Notes:
                                                    </span>
                                                    {presentationSlides[activeSlideIndex].notes}
                                                </div>
                                            )}
                                        </div>
                                    )}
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
                                                src={attachment.dataUrl}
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
