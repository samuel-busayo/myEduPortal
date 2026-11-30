import React, { useState, useRef } from "react";
import { FileText, Paperclip, Upload, Download, Trash2 } from "lucide-react";
import type { AttachedFile } from "./types/common";

// ── File Attachment Suite ─────────────────────────────────────────────────────

interface FileAttachmentSuiteProps {
  attachment: AttachedFile | null;
  onAttach: (file: AttachedFile) => void;
  onRemove: () => void;
}

export function FileAttachmentSuite({ attachment, onAttach, onRemove }: FileAttachmentSuiteProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isReading, setIsReading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("File size exceeds 10MB limit. Please choose a smaller file.");
      return;
    }

    setIsReading(true);
    const reader = new FileReader();
    reader.onload = () => {
      onAttach({
        name: file.name,
        dataUrl: reader.result as string,
        size: file.size,
        type: file.type,
        uploadedAt: new Date().toISOString(),
      });
      setIsReading(false);
    };
    reader.onerror = () => {
      alert("Failed to read file.");
      setIsReading(false);
    };
    reader.readAsDataURL(file);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 p-8 items-center justify-center">
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
        accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.txt,.csv,.jpg,.jpeg,.png,.zip"
      />

      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-lg w-full p-8 text-center space-y-6">
        <div className="h-16 w-16 mx-auto rounded-2xl bg-purple-50 border-2 border-purple-100 flex items-center justify-center text-purple-600">
          <Paperclip className="h-8 w-8" />
        </div>

        <div>
          <h2 className="text-lg font-black text-slate-800">Task File Attachment</h2>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            Attach your practical work file (PDF, Word, Excel, Slide, Image, or Zip — max 10MB)
          </p>
        </div>

        {attachment ? (
          <div className="bg-purple-50/60 rounded-2xl border border-purple-200 p-4 text-left flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-black text-slate-800 truncate">{attachment.name}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  {formatSize(attachment.size)} · Attached
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={attachment.dataUrl}
                download={attachment.name}
                className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 shadow-sm"
              >
                <Download className="h-3 w-3" /> Download
              </a>
              <button
                type="button"
                onClick={onRemove}
                className="h-8 w-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-purple-500 rounded-2xl p-8 cursor-pointer transition-all hover:bg-purple-50/20 group"
          >
            <Upload className="h-8 w-8 text-slate-400 group-hover:text-purple-600 mx-auto mb-2 transition-colors" />
            <p className="text-xs font-black text-slate-700 group-hover:text-purple-700 uppercase tracking-wider">
              {isReading ? "Loading file..." : "Click to select file to upload"}
            </p>
            <p className="text-[10px] text-slate-400 mt-1">Supports DOCX, XLSX, PPTX, PDF, CSV, PNG, JPG (10MB max)</p>
          </div>
        )}
      </div>
    </div>
  );
}
