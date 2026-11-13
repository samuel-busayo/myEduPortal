"use client";

import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  Download,
  ArrowLeft,
  FileText,
  FileSpreadsheet,
  FileImage,
  Film,
  Music,
  File,
  Search,
  Filter,
  Calendar,
  User,
  HardDrive,
  Sparkles,
  FolderOpen,
  X,
  GraduationCap,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface StudentENoteItem {
  id: string;
  title: string;
  description: string | null;
  fileName: string;
  fileSize: number;
  mimeType: string;
  createdAt: string;
  subjectId: string;
  subjectName: string;
  uploaderName: string;
}

export interface StudentSubjectOption {
  id: string;
  name: string;
}

interface StudentENotesClientProps {
  notes: StudentENoteItem[];
  subjects: StudentSubjectOption[];
  schoolThemeColor: string;
  schoolName: string;
  classNameLabel: string;
}

type FormatFilter = "ALL" | "PDF" | "DOC" | "SHEET" | "SLIDE" | "MEDIA";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function getFileCategory(mimeType: string): {
  category: FormatFilter;
  label: string;
  badgeClass: string;
} {
  const mime = (mimeType || "").toLowerCase();
  if (mime.includes("pdf")) {
    return {
      category: "PDF",
      label: "PDF Document",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (mime.includes("word") || mime.includes("document") || mime.includes("msword") || mime.includes("text")) {
    return {
      category: "DOC",
      label: "Word / Text",
      badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    };
  }
  if (mime.includes("spreadsheet") || mime.includes("excel") || mime.includes("csv")) {
    return {
      category: "SHEET",
      label: "Spreadsheet",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (mime.includes("presentation") || mime.includes("powerpoint")) {
    return {
      category: "SLIDE",
      label: "Presentation",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  if (mime.includes("image") || mime.includes("video") || mime.includes("audio")) {
    return {
      category: "MEDIA",
      label: mime.includes("video") ? "Video" : mime.includes("audio") ? "Audio" : "Image",
      badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    };
  }
  return {
    category: "DOC",
    label: "Resource File",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  const mime = (mimeType || "").toLowerCase();
  if (mime.includes("pdf")) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200 shadow-2xs">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("word") || mime.includes("document") || mime.includes("msword")) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-200 shadow-2xs">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("spreadsheet") || mime.includes("excel") || mime.includes("csv")) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200 shadow-2xs">
        <FileSpreadsheet className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("presentation") || mime.includes("powerpoint")) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200 shadow-2xs">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("image")) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-200 shadow-2xs">
        <FileImage className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("video")) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0 border border-cyan-200 shadow-2xs">
        <Film className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("audio")) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 border border-teal-200 shadow-2xs">
        <Music className="h-5 w-5" />
      </div>
    );
  }
  return (
    <div className="h-11 w-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200 shadow-2xs">
      <File className="h-5 w-5" />
    </div>
  );
}

export function StudentENotesClient({
  notes,
  subjects,
  schoolThemeColor,
  schoolName,
  classNameLabel,
}: StudentENotesClientProps) {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get("subject") || "ALL";

  const [selectedSubject, setSelectedSubject] = useState<string>(initialSubject);
  const [selectedFormat, setSelectedFormat] = useState<FormatFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const paramSub = searchParams.get("subject");
    if (paramSub && subjects.some((s) => s.id === paramSub)) {
      setSelectedSubject(paramSub);
    }
  }, [searchParams, subjects]);

  const recentUploadsCount = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return notes.filter((n) => new Date(n.createdAt).getTime() >= sevenDaysAgo).length;
  }, [notes]);

  const subjectsWithNotesCount = useMemo(() => {
    const ids = new Set(notes.map((n) => n.subjectId));
    return ids.size;
  }, [notes]);

  const subjectNoteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of subjects) counts[s.id] = 0;
    for (const n of notes) {
      counts[n.subjectId] = (counts[n.subjectId] || 0) + 1;
    }
    return counts;
  }, [notes, subjects]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (selectedSubject !== "ALL" && note.subjectId !== selectedSubject) {
        return false;
      }
      if (selectedFormat !== "ALL") {
        const cat = getFileCategory(note.mimeType).category;
        if (cat !== selectedFormat) return false;
      }
      if (q) {
        const matchesTitle = note.title.toLowerCase().includes(q);
        const matchesDesc = (note.description || "").toLowerCase().includes(q);
        const matchesFile = note.fileName.toLowerCase().includes(q);
        const matchesSubj = note.subjectName.toLowerCase().includes(q);
        const matchesUploader = note.uploaderName.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesFile && !matchesSubj && !matchesUploader) {
          return false;
        }
      }
      return true;
    });
  }, [notes, selectedSubject, selectedFormat, searchQuery]);

  const groupedFilteredNotes = useMemo(() => {
    const groups: Record<string, { subjectId: string; subjectName: string; items: StudentENoteItem[] }> = {};
    for (const note of filteredNotes) {
      let group = groups[note.subjectId];
      if (!group) {
        group = {
          subjectId: note.subjectId,
          subjectName: note.subjectName,
          items: [],
        };
        groups[note.subjectId] = group;
      }
      group.items.push(note);
    }
    return Object.values(groups).sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  }, [filteredNotes]);

  const subjectsWithoutNotes = useMemo(() => {
    return subjects.filter((s) => (subjectNoteCounts[s.id] || 0) === 0);
  }, [subjects, subjectNoteCounts]);

  const hasActiveFilters = selectedSubject !== "ALL" || selectedFormat !== "ALL" || searchQuery.trim().length > 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-in fade-in duration-500">
      {/* ── 1. HERO HEADER ─────────────────────────────────────────────────── */}
      <div
        className="relative overflow-hidden rounded-3xl bg-white shadow-sm p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
        style={{
          border: `2px solid ${schoolThemeColor}`,
          outline: `2px solid ${schoolThemeColor}26`,
          outlineOffset: "2px",
        }}
      >
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary font-black text-[11px] uppercase tracking-wider border border-primary/20">
              <BookOpen className="h-3.5 w-3.5" /> Study Materials & Library
            </span>
            {classNameLabel && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-[11px] border border-slate-200">
                <GraduationCap className="h-3.5 w-3.5 text-primary" /> {classNameLabel}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
            Class E-Notes & Study Resources
          </h1>
          <p className="text-slate-700 font-medium text-xs sm:text-sm leading-relaxed">
            Access and download syllabus notes, lesson handouts, and revision materials uploaded by your subject teachers at{" "}
            <span className="font-bold text-slate-900">{schoolName}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start lg:self-center shrink-0">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-10 px-4 gap-2 border-slate-300 text-slate-800 hover:bg-slate-100 shadow-2xs"
          >
            <Link href="/student">
              <ArrowLeft className="h-4 w-4" /> Back to Dashboard
            </Link>
          </Button>
        </div>
      </div>

      {/* ── 2. KPI SUMMARY STRIP ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Total E-Notes</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{notes.length}</p>
            <p className="text-xs font-semibold text-slate-600 mt-0.5">Available files</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Subjects Covered</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{subjectsWithNotesCount}</p>
            <p className="text-xs font-semibold text-emerald-700 mt-0.5">With study materials</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shrink-0">
            <FolderOpen className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Enrolled Subjects</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{subjects.length}</p>
            <p className="text-xs font-semibold text-indigo-700 mt-0.5">Active class courses</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-200 shrink-0">
            <Layers className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Recent Uploads</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{recentUploadsCount}</p>
            <p className="text-xs font-semibold text-amber-700 mt-0.5">Added last 7 days</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* ── 3. SEARCH & FILTER TOOLBAR ─────────────────────────────────────── */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes by topic, subject, teacher, or filename..."
              className="pl-10 pr-9 h-10 rounded-xl border-slate-300 text-slate-900 placeholder:text-slate-500 text-xs sm:text-sm font-medium focus-visible:ring-primary/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                title="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* File Format Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mr-1 hidden sm:inline-flex items-center gap-1">
              <Filter className="h-3.5 w-3.5 text-slate-600" /> Format:
            </span>
            {(
              [
                { id: "ALL", label: "All Files" },
                { id: "PDF", label: "PDFs" },
                { id: "DOC", label: "Documents" },
                { id: "SHEET", label: "Sheets" },
                { id: "SLIDE", label: "Slides" },
                { id: "MEDIA", label: "Media" },
              ] as { id: FormatFilter; label: string }[]
            ).map((fmt) => {
              const active = selectedFormat === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setSelectedFormat(fmt.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all shrink-0 border",
                    active
                      ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  {fmt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Subject Filter Pills */}
        {subjects.length > 0 && (
          <div className="pt-3 border-t border-slate-200/80 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedSubject("ALL")}
              className={cn(
                "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 border",
                selectedSubject === "ALL"
                  ? "bg-primary text-white border-primary shadow-2xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <span>All Subjects</span>
              <span
                className={cn(
                  "px-1.5 py-0.2 rounded-md text-[10px] font-black",
                  selectedSubject === "ALL" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-800"
                )}
              >
                {notes.length}
              </span>
            </button>

            {subjects.map((subj) => {
              const count = subjectNoteCounts[subj.id] || 0;
              const active = selectedSubject === subj.id;
              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => setSelectedSubject(subj.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 border",
                    active
                      ? "bg-primary text-white border-primary shadow-2xs"
                      : count > 0
                        ? "bg-white text-slate-800 border-slate-200 hover:border-primary/40 hover:bg-primary/5"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  )}
                >
                  <span>{subj.name}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.2 rounded-md text-[10px] font-black",
                      active
                        ? "bg-white/20 text-white"
                        : count > 0
                          ? "bg-primary/10 text-primary"
                          : "bg-slate-200/70 text-slate-700"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── 4. E-NOTES CONTENT ─────────────────────────────────────────────── */}
      {groupedFilteredNotes.length === 0 ? (
        <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-12 sm:p-16 text-center space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto border border-slate-200">
            <BookOpen className="h-7 w-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base sm:text-lg font-black text-slate-900">
              {hasActiveFilters ? "No study materials match your filters" : "No E-Notes uploaded yet"}
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 font-medium">
              {hasActiveFilters
                ? "Try clearing your search query or switching to All Subjects to see all available resources."
                : "Your subject teachers haven't published study notes for your class yet. Check back soon."}
            </p>
          </div>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedSubject("ALL");
                setSelectedFormat("ALL");
                setSearchQuery("");
              }}
              className="rounded-xl font-bold text-xs border-slate-300 text-slate-800 hover:bg-slate-100 mt-2"
            >
              Reset All Filters
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedFilteredNotes.map((group) => (
            <div
              key={group.subjectId}
              className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden"
            >
              {/* Subject Section Header */}
              <div className="px-5 sm:px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900 tracking-tight uppercase">
                      {group.subjectName}
                    </h2>
                    <p className="text-xs text-slate-700 font-semibold">
                      {group.items.length} study resource{group.items.length !== 1 ? "s" : ""} available
                    </p>
                  </div>
                </div>

                <Badge className="bg-primary/10 text-primary border-primary/20 font-bold text-[11px] px-3 py-1 rounded-xl">
                  {group.items.length} {group.items.length === 1 ? "File" : "Files"}
                </Badge>
              </div>

              {/* 2-Column Responsive Grid of Note Cards */}
              <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                {group.items.map((note) => {
                  const fileInfo = getFileCategory(note.mimeType);
                  const formattedDate = new Date(note.createdAt).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  });

                  return (
                    <div
                      key={note.id}
                      className="group rounded-2xl border border-slate-200 hover:border-primary/40 bg-white hover:bg-slate-50/40 p-4 sm:p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <FileTypeIcon mimeType={note.mimeType} />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={cn(
                                    "inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border",
                                    fileInfo.badgeClass
                                  )}
                                >
                                  {fileInfo.label}
                                </span>
                                <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                                  <HardDrive className="h-3 w-3 text-slate-500" />
                                  {formatBytes(note.fileSize)}
                                </span>
                              </div>
                              <h3 className="text-sm sm:text-base font-black text-slate-900 group-hover:text-primary transition-colors leading-snug break-words">
                                {note.title}
                              </h3>
                            </div>
                          </div>
                        </div>

                        {note.description && (
                          <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed line-clamp-2 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
                            {note.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-700 min-w-0">
                          <span className="inline-flex items-center gap-1.5 text-slate-800">
                            <User className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="truncate max-w-[160px]">{note.uploaderName}</span>
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="inline-flex items-center gap-1 text-slate-700">
                            <Calendar className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            {formattedDate}
                          </span>
                        </div>

                        <a
                          href={`/api/enotes/${note.id}/download`}
                          download={note.fileName}
                          className="h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white flex items-center justify-center gap-2 transition-all font-bold text-xs uppercase tracking-wider shrink-0 shadow-2xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── 5. SUBJECTS WITHOUT E-NOTES YET ────────────────────────────────── */}
      {selectedSubject === "ALL" && subjectsWithoutNotes.length > 0 && notes.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Enrolled Subjects Awaiting Study Materials ({subjectsWithoutNotes.length})
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {subjectsWithoutNotes.map((subj) => (
              <span
                key={subj.id}
                className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3.5 py-1.5 rounded-xl"
              >
                {subj.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

