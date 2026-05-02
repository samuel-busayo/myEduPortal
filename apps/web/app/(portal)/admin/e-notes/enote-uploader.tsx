"use client";

import { useState, useRef, useCallback } from "react";
import { BookOpen, Upload, Trash2, FileText, Download, X, Plus, ChevronDown, Loader2, AlertTriangle, BookMarked } from "lucide-react";

interface ENoteFile {
  file: File;
  title: string;
  description: string;
  preview?: string;
}

interface ENote {
  id: string;
  title: string;
  description: string | null;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploaderId: string;
  createdAt: string;
  uploader: { name: string };
  subject: { id: string; name: string; class: { id: string; name: string } };
}

interface Subject {
  id: string;
  name: string;
}

interface Class {
  id: string;
  name: string;
  subjects: Subject[];
}

interface ENoteUploaderProps {
  classes: Class[];
  initialNotes: ENote[];
  currentUserId: string;
  userRole: string;
}

const MAX_BYTES = 50 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function getFileIcon(mimeType: string): string {
  if (mimeType.includes("pdf")) return "📄";
  if (mimeType.includes("word") || mimeType.includes("document")) return "📝";
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) return "📊";
  if (mimeType.includes("presentation") || mimeType.includes("powerpoint")) return "📊";
  if (mimeType.includes("image")) return "🖼️";
  if (mimeType.includes("video")) return "🎬";
  if (mimeType.includes("audio")) return "🎵";
  if (mimeType.includes("zip") || mimeType.includes("archive")) return "📦";
  return "📎";
}

export function ENoteUploader({ classes, initialNotes, currentUserId, userRole }: ENoteUploaderProps) {
  const [notes, setNotes] = useState<ENote[]>(initialNotes);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState("");
  const [pendingFiles, setPendingFiles] = useState<ENoteFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const subjects = selectedClass?.subjects || [];

  const filterClass = classes.find((c) => c.id === filterClassId);
  const filterSubjects = filterClass?.subjects || [];

  const filteredNotes = notes.filter((n) => {
    if (filterClassId && n.subject.class.id !== filterClassId) return false;
    if (filterSubjectId && n.subject.id !== filterSubjectId) return false;
    return true;
  });

  const groupedNotes: Record<string, { className: string; subjects: Record<string, { subjectName: string; notes: ENote[] }> }> = {};
  filteredNotes.forEach((n) => {
    const cid = n.subject.class.id;
    const sid = n.subject.id;
    if (!groupedNotes[cid]) groupedNotes[cid] = { className: n.subject.class.name, subjects: {} };
    if (!groupedNotes[cid].subjects[sid]) groupedNotes[cid].subjects[sid] = { subjectName: n.subject.name, notes: [] };
    groupedNotes[cid].subjects[sid].notes.push(n);
  });

  const addFiles = useCallback((incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    const existing = pendingFiles.reduce((s, f) => s + f.file.size, 0);
    const newTotal = existing + arr.reduce((s, f) => s + f.size, 0);
    if (newTotal > MAX_BYTES) {
      setError(`Adding these files would exceed the 50MB limit.`);
      return;
    }
    const mapped: ENoteFile[] = arr.map((f) => ({
      file: f,
      title: f.name.replace(/\.[^.]+$/, ""),
      description: "",
    }));
    setPendingFiles((prev) => [...prev, ...mapped]);
    setError(null);
  }, [pendingFiles]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  };

  const removeFile = (idx: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateField = (idx: number, field: "title" | "description", value: string) => {
    setPendingFiles((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, [field]: value } : f))
    );
  };

  const handleUpload = async () => {
    if (!selectedSubjectId || !pendingFiles.length) return;
    setIsUploading(true);
    setError(null);

    try {
      // Step 1: Request presigned URLs (works for both Supabase prod and local dev mock)
      const presignedRes = await fetch("/api/enotes/presigned", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: selectedSubjectId,
          files: pendingFiles.map((pf) => ({ name: pf.file.name })),
        }),
      });

      const presignedData = await presignedRes.json();
      if (!presignedRes.ok) throw new Error(presignedData.error || "Failed to get upload URLs");

      const urls = presignedData.urls;
      const uploadedNotesData = [];

      // Step 2: Upload directly to storage (Supabase or local API)
      for (let i = 0; i < pendingFiles.length; i++) {
        const pf = pendingFiles[i];
        const urlInfo = urls[i];

        if (!pf || !urlInfo) continue;

        const uploadRes = await fetch(urlInfo.signedUrl, {
          method: "PUT",
          body: pf.file,
          headers: {
            "Content-Type": pf.file.type || "application/octet-stream",
          },
        });

        if (!uploadRes.ok) throw new Error(`Failed to upload ${pf.file.name}`);

        // If it's the local mock provider, it returns the final storagePath in its response
        let finalStoragePath = urlInfo.storagePath;
        if (presignedData.provider === "local") {
            const localResData = await uploadRes.json();
            finalStoragePath = localResData.storagePath;
        }

        uploadedNotesData.push({
          storagePath: finalStoragePath,
          fileName: pf.file.name,
          fileSize: pf.file.size,
          mimeType: pf.file.type || "application/octet-stream",
          title: pf.title,
          description: pf.description,
        });
      }

      // Step 3: Create DB records
      const createRes = await fetch("/api/enotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: selectedSubjectId,
          notes: uploadedNotesData,
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.error || "Failed to create e-note records");

      // Success cleanup
      const listRes = await fetch("/api/enotes");
      const listData = await listRes.json();
      setNotes(listData.notes || []);
      setPendingFiles([]);
      setSuccessMsg(`${createData.notes.length} file${createData.notes.length > 1 ? "s" : ""} uploaded successfully.`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!confirm("Delete this note? This cannot be undone.")) return;
    setDeletingId(noteId);
    const res = await fetch(`/api/enotes/${noteId}`, { method: "DELETE" });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } else {
      const d = await res.json();
      setError(d.error || "Delete failed");
    }
    setDeletingId(null);
  };

  const totalPendingSize = pendingFiles.reduce((s, f) => s + f.file.size, 0);

  return (
    <div className="space-y-8">
      {/* Upload Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <Upload className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight">Upload E-Notes</h2>
            <p className="text-[11px] text-slate-400 font-medium">Max 50MB total per upload batch</p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Class + Subject selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Class</label>
              <div className="relative">
                <select
                  value={selectedClassId}
                  onChange={(e) => { setSelectedClassId(e.target.value); setSelectedSubjectId(""); }}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 pr-10 text-sm font-semibold text-slate-700 appearance-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                >
                  <option value="">Select a class...</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Subject</label>
              <div className="relative">
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  disabled={!selectedClassId}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 pr-10 text-sm font-semibold text-slate-700 appearance-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">Select a subject...</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
              isDragging
                ? "border-primary bg-primary/5 scale-[1.01]"
                : "border-slate-200 hover:border-primary/50 hover:bg-slate-50/80"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && addFiles(e.target.files)}
            />
            <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
              <Upload className="h-6 w-6 text-primary" />
            </div>
            <p className="text-sm font-black text-slate-700">Drop files here or click to browse</p>
            <p className="text-xs text-slate-400 font-medium mt-1">All file types accepted · Max 50MB total</p>
          </div>

          {/* Pending files list */}
          {pendingFiles.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  {pendingFiles.length} file{pendingFiles.length > 1 ? "s" : ""} queued
                  {" · "}
                  <span className={totalPendingSize > MAX_BYTES ? "text-red-500" : "text-slate-400"}>
                    {formatBytes(totalPendingSize)} / 50MB
                  </span>
                </p>
                <button
                  onClick={() => setPendingFiles([])}
                  className="text-[10px] font-bold text-red-400 hover:text-red-600 uppercase tracking-widest transition-colors"
                >
                  Clear all
                </button>
              </div>

              {pendingFiles.map((pf, idx) => (
                <div key={idx} className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl mt-0.5">{getFileIcon(pf.file.type)}</span>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] text-slate-400 font-medium truncate">{pf.file.name} · {formatBytes(pf.file.size)}</p>
                        <button onClick={() => removeFile(idx)} className="text-slate-300 hover:text-red-500 transition-colors shrink-0">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={pf.description}
                        onChange={(e) => updateField(idx, "description", e.target.value)}
                        placeholder="Note title / description (e.g. History E-Note)"
                        className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                      />
                      <textarea
                        value={pf.title}
                        onChange={(e) => updateField(idx, "title", e.target.value)}
                        placeholder="Additional details (optional)"
                        rows={2}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all resize-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Feedback */}
          {error && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm font-semibold">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              {error}
            </div>
          )}
          {successMsg && (
            <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-700 text-sm font-semibold">
              ✓ {successMsg}
            </div>
          )}

          <button
            onClick={handleUpload}
            disabled={!selectedSubjectId || pendingFiles.length === 0 || isUploading || totalPendingSize > MAX_BYTES}
            className="w-full h-11 rounded-xl bg-primary text-white font-black text-[11px] uppercase tracking-widest hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            {isUploading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Uploading...</>
            ) : (
              <><Upload className="h-4 w-4" /> Upload {pendingFiles.length > 0 ? `${pendingFiles.length} File${pendingFiles.length > 1 ? "s" : ""}` : "Files"}</>
            )}
          </button>
        </div>
      </div>

      {/* Notes List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <BookMarked className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight">All E-Notes</h2>
              <p className="text-[11px] text-slate-400 font-medium">{notes.length} note{notes.length !== 1 ? "s" : ""} uploaded</p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <select
                value={filterClassId}
                onChange={(e) => { setFilterClassId(e.target.value); setFilterSubjectId(""); }}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 pr-8 text-xs font-bold text-slate-600 appearance-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
              >
                <option value="">All Classes</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            </div>
            <div className="relative">
              <select
                value={filterSubjectId}
                onChange={(e) => setFilterSubjectId(e.target.value)}
                disabled={!filterClassId}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 pr-8 text-xs font-bold text-slate-600 appearance-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all disabled:opacity-50"
              >
                <option value="">All Subjects</option>
                {filterSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-50">
          {Object.keys(groupedNotes).length === 0 && (
            <div className="p-16 text-center">
              <div className="h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
                <BookOpen className="h-7 w-7 text-slate-300" />
              </div>
              <p className="text-slate-400 font-bold italic">No e-notes uploaded yet.</p>
            </div>
          )}

          {Object.entries(groupedNotes).map(([classId, classGroup]) => (
            <div key={classId}>
              <div className="px-6 py-3 bg-slate-50/80 border-b border-slate-100">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{classGroup.className}</span>
              </div>
              {Object.entries(classGroup.subjects).map(([subjectId, subjectGroup]) => (
                <div key={subjectId}>
                  <div className="px-6 py-2.5 flex items-center gap-2 border-b border-slate-50 bg-white">
                    <BookOpen className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-black text-primary uppercase tracking-widest">{subjectGroup.subjectName}</span>
                    <span className="text-[10px] text-slate-400 font-medium">· {subjectGroup.notes.length} file{subjectGroup.notes.length !== 1 ? "s" : ""}</span>
                  </div>

                  {subjectGroup.notes.map((note) => {
                    const canDelete = userRole === "ADMIN" || userRole === "SUPERADMIN" || note.uploader?.name === currentUserId;
                    const isDeleting = deletingId === note.id;

                    return (
                      <div key={note.id} className="px-6 py-4 flex items-center gap-4 hover:bg-slate-50/60 transition-colors group border-b border-slate-50 last:border-0">
                        <span className="text-2xl shrink-0">{getFileIcon(note.mimeType)}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-slate-800 truncate group-hover:text-primary transition-colors">
                            {note.description || note.title}
                          </p>
                          {note.title && note.description && (
                            <p className="text-xs text-slate-400 font-medium mt-0.5 line-clamp-1">{note.title}</p>
                          )}
                          <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                            <span className="text-[10px] text-slate-400 font-medium">{note.fileName}</span>
                            <span className="text-slate-200">·</span>
                            <span className="text-[10px] text-slate-400 font-medium">{formatBytes(note.fileSize)}</span>
                            <span className="text-slate-200">·</span>
                            <span className="text-[10px] text-slate-400 font-medium">by {note.uploader?.name || "Unknown"}</span>
                            <span className="text-slate-200">·</span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {new Date(note.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={`/api/enotes/${note.id}/download`}
                            download={note.fileName}
                            className="h-9 w-9 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary flex items-center justify-center transition-all"
                            title="Download"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                          {(userRole === "ADMIN" || userRole === "SUPERADMIN" || note.uploaderId === currentUserId) && (
                            <button
                              onClick={() => handleDelete(note.id)}
                              disabled={isDeleting}
                              className="h-9 w-9 rounded-xl bg-red-50 hover:bg-red-600 hover:text-white text-red-400 flex items-center justify-center transition-all disabled:opacity-50"
                              title="Delete"
                            >
                              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
