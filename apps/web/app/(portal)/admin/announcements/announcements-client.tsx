"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Megaphone,
  Paperclip,
  Send,
  Trash2,
  Download,
  FileText,
  FileSpreadsheet,
  FileImage,
  File,
  Search,
  Check,
  Users,
  GraduationCap,
  BookOpen,
  UserCheck,
  X,
  Loader2,
  Calendar,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ANNOUNCEMENT_TARGET_OPTIONS,
  AnnouncementTarget,
  FormattedAnnouncement,
  MAX_ANNOUNCEMENT_FILE_BYTES,
  formatBytes,
} from "@/lib/announcements";
import {
  deleteSchoolAnnouncement,
  sendSchoolAnnouncement,
} from "@/app/actions/parent-messages";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface AdminAnnouncementsClientProps {
  schoolName: string;
  campusName: string | null;
  themePrimary: string;
  audienceCounts: Record<AnnouncementTarget, number>;
  initialAnnouncements: FormattedAnnouncement[];
}

const QUICK_TEMPLATES: {
  label: string;
  title: string;
  targets: AnnouncementTarget[];
  body: string;
}[] = [
  {
    label: "Staff Briefing",
    title: "Notice of Academic Staff Briefing",
    targets: ["CLASS_TEACHERS", "TEACHERS"],
    body: "Dear Teachers,\n\nPlease be informed that a mandatory academic staff briefing will hold in the Staff Conference Room.\n\nDate: \nTime: \nAgenda: Termly Assessment & Report Sheet Review\n\nKindly be punctual.",
  },
  {
    label: "Exam Timetable",
    title: "Termly Examination Schedule & Guidelines",
    targets: ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"],
    body: "Dear Staff, Students, and Parents,\n\nPlease find attached the official timetable and instructions for the upcoming assessments. Students are advised to prepare thoroughly and ensure their CBT credentials are active.",
  },
  {
    label: "PTA Meeting",
    title: "Notice of General PTA Meeting",
    targets: ["CLASS_TEACHERS", "TEACHERS", "PARENTS"],
    body: "Dear Parents, Guardians, and Staff,\n\nYou are cordially invited to our upcoming Parent-Teacher Association (PTA) meeting. Your attendance and input are vital to our students' continued progress.\n\nDate: \nTime: \nVenue: School Hall",
  },
  {
    label: "Mid-Term Break",
    title: "Mid-Term Break & Resumption Notice",
    targets: ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"],
    body: "Please be informed that the school will observe its Mid-Term Break starting from [Start Date], and academic activities will resume on [Resumption Date].\n\nWarm regards,\nSchool Management",
  },
  {
    label: "Fee Reminder",
    title: "Termly School Fees Reminder",
    targets: ["PARENTS"],
    body: "Dear Parents/Guardians,\n\nKindly review your ward's termly bill on the Parent Portal and ensure outstanding balances are settled before the deadline.\n\nThank you for your cooperation.",
  },
];

function AttachmentIcon({ mimeType }: { mimeType: string }) {
  const mime = (mimeType || "").toLowerCase();
  if (mime.includes("pdf")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200 shrink-0">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("spreadsheet") || mime.includes("excel") || mime.includes("csv")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200 shrink-0">
        <FileSpreadsheet className="h-5 w-5" />
      </div>
    );
  }
  if (mime.includes("image")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-200 shrink-0">
        <FileImage className="h-5 w-5" />
      </div>
    );
  }
  return (
    <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200 shrink-0">
      <File className="h-5 w-5" />
    </div>
  );
}

export function AdminAnnouncementsClient({
  schoolName,
  campusName,
  themePrimary = "#1d4ed8",
  audienceCounts,
  initialAnnouncements,
}: AdminAnnouncementsClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Composer state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedTargets, setSelectedTargets] = useState<AnnouncementTarget[]>([
    "CLASS_TEACHERS",
    "TEACHERS",
    "STUDENTS",
    "PARENTS",
  ]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Archive filter & delete state
  const [targetFilter, setTargetFilter] = useState<"ALL" | AnnouncementTarget>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [itemToDelete, setItemToDelete] = useState<FormattedAnnouncement | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const toggleTarget = (target: AnnouncementTarget) => {
    setSelectedTargets((prev) =>
      prev.includes(target) ? prev.filter((t) => t !== target) : [...prev, target]
    );
  };

  const allSelected = selectedTargets.length === ANNOUNCEMENT_TARGET_OPTIONS.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedTargets([]);
    } else {
      setSelectedTargets(ANNOUNCEMENT_TARGET_OPTIONS.map((o) => o.id));
    }
  };

  const handleFileChange = (file: File | null) => {
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_ANNOUNCEMENT_FILE_BYTES) {
      toast.error(
        `File "${file.name}" (${formatBytes(
          file.size
        )}) exceeds the 20 MB attachment limit.`
      );
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const firstFile = e.dataTransfer.files?.[0];
    if (firstFile) {
      handleFileChange(firstFile);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Please enter an announcement headline/title.");
      return;
    }
    if (selectedTargets.length === 0) {
      toast.error("Please select at least one recipient group.");
      return;
    }
    if (!content.trim() && !selectedFile) {
      toast.error("Please enter announcement text, attach a file (up to 20 MB), or both.");
      return;
    }

    setIsSending(true);
    try {
      let uploadedAttachment: {
        storagePath: string;
        fileName: string;
        fileSize: number;
        mimeType: string;
      } | null = null;

      if (selectedFile) {
        const presignedRes = await fetch("/api/announcements/presigned", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: selectedFile.name,
            fileSize: selectedFile.size,
          }),
        });

        const presignedData = await presignedRes.json();
        if (!presignedRes.ok) {
          throw new Error(presignedData.error || "Failed to initialize file upload.");
        }

        const uploadRes = await fetch(presignedData.signedUrl, {
          method: "PUT",
          body: selectedFile,
          headers: {
            "Content-Type": selectedFile.type || "application/octet-stream",
          },
        });

        if (!uploadRes.ok) {
          throw new Error(`Failed to upload attachment "${selectedFile.name}".`);
        }

        let finalStoragePath = presignedData.storagePath;
        if (presignedData.provider === "local") {
          const localData = await uploadRes.json();
          finalStoragePath = localData.storagePath;
        }

        uploadedAttachment = {
          storagePath: finalStoragePath,
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          mimeType: selectedFile.type || "application/octet-stream",
        };
      }

      const res = await sendSchoolAnnouncement({
        title: title.trim(),
        content: content.trim(),
        targets: selectedTargets,
        attachment: uploadedAttachment,
      });

      if (res.error) {
        toast.error(res.error);
      } else {
        const targetNames = ANNOUNCEMENT_TARGET_OPTIONS.filter((o) =>
          selectedTargets.includes(o.id)
        )
          .map((o) => o.shortLabel)
          .join(", ");
        toast.success(`Announcement delivered to ${targetNames} notification centers.`);
        setTitle("");
        setContent("");
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        router.refresh();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to publish announcement.");
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      const res = await deleteSchoolAnnouncement(itemToDelete.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Announcement deleted.");
        setItemToDelete(null);
        router.refresh();
      }
    } catch {
      toast.error("Failed to delete announcement.");
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialAnnouncements.filter((item) => {
      if (targetFilter !== "ALL" && !item.targets.includes(targetFilter)) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.body} ${
          item.attachment?.fileName || ""
        } ${item.senderName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialAnnouncements, targetFilter, searchQuery]);

  const getTargetOption = (id: AnnouncementTarget) =>
    ANNOUNCEMENT_TARGET_OPTIONS.find((o) => o.id === id);

  return (
    <div className="space-y-6">
      {/* ── 1. HERO HEADER ─────────────────────────────────────────────────── */}
      <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
              <Megaphone className="h-3.5 w-3.5" /> School Communications Hub
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
              Multi-Audience Broadcast &amp; 20 MB File Sharing
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
            School Announcements &amp; Broadcasts
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
            Publish targeted notices, circulars, and file attachments (up to 20 MB) directly to the Notification Centers of{" "}
            <span className="font-bold text-slate-900">
              Class Teachers, Subject Teachers, Students, and Parents
            </span>{" "}
            at{" "}
            <span className="font-bold text-primary">
              {schoolName}
              {campusName ? ` (${campusName})` : ""}
            </span>
            .
          </p>
        </div>
      </div>

      {/* ── 2. AUDIENCE & BROADCAST KPI STRIP ──────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
              Published Notices
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
              {initialAnnouncements.length}
            </p>
            <p className="text-xs font-semibold text-primary mt-0.5">Active broadcasts</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
            <Megaphone className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
              Teaching Staff
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
              {audienceCounts.TEACHERS}
            </p>
            <p className="text-xs font-semibold text-emerald-700 mt-0.5">
              {audienceCounts.CLASS_TEACHERS} class teacher{audienceCounts.CLASS_TEACHERS === 1 ? "" : "s"}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
              Enrolled Students
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
              {audienceCounts.STUDENTS}
            </p>
            <p className="text-xs font-semibold text-indigo-700 mt-0.5">Student portal accounts</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-200 shrink-0">
            <GraduationCap className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-purple-600 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
              Registered Parents
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
              {audienceCounts.PARENTS}
            </p>
            <p className="text-xs font-semibold text-purple-700 mt-0.5">Guardian accounts</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-200 shrink-0">
            <Users className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* ── 3. MAIN WORKSPACE: COMPOSER + PUBLISHED ARCHIVE ────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Compose Announcement */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20">
                <Send className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900 uppercase tracking-tight">
                  Compose Announcement
                </h2>
                <p className="text-xs text-slate-700 font-medium">
                  Select target recipients and attach text, a file (max 20 MB), or both.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handlePublish} className="p-5 sm:p-6 space-y-5">
            {/* Target Audience Multi-Select */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  1. Target Recipients <span className="text-rose-600">*</span>
                </Label>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  {allSelected ? "Clear Selection" : "Select All 4 Groups"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ANNOUNCEMENT_TARGET_OPTIONS.map((option) => {
                  const isChecked = selectedTargets.includes(option.id);
                  const count = audienceCounts[option.id] ?? 0;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => toggleTarget(option.id)}
                      disabled={isSending}
                      className={cn(
                        "text-left p-3 rounded-2xl border-2 transition-all flex items-start gap-3",
                        isChecked
                          ? "border-primary bg-primary/[0.05] shadow-2xs"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      )}
                    >
                      <div
                        className={cn(
                          "h-5 w-5 rounded-md flex items-center justify-center border mt-0.5 shrink-0 transition-colors",
                          isChecked
                            ? "bg-primary border-primary text-white"
                            : "bg-white border-slate-300 text-transparent"
                        )}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-black text-slate-900 truncate">
                            {option.label}
                          </span>
                          <span className="text-[11px] font-bold px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-800 border border-slate-200 tabular-nums shrink-0">
                            {count}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium leading-snug mt-0.5 line-clamp-1">
                          {option.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Templates */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Quick Templates
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    disabled={isSending}
                    onClick={() => {
                      setTitle(tpl.title);
                      setContent(tpl.body);
                      setSelectedTargets(tpl.targets);
                    }}
                    className="px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 transition-colors"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Headline / Subject */}
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                2. Announcement Headline <span className="text-rose-600">*</span>
              </Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Official Notice of Mid-Term Examination Schedule"
                className="h-10 bg-white border-slate-300 rounded-xl text-sm font-semibold text-slate-900 placeholder:text-slate-500"
                disabled={isSending}
                required
              />
            </div>

            {/* Text Content */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  3. Message Text{" "}
                  <span className="text-[11px] font-semibold text-slate-600 normal-case">
                    (Optional if file attached)
                  </span>
                </Label>
                <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                  {content.length} chars
                </span>
              </div>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your announcement message here (or leave blank if sending only a file attachment)..."
                className="w-full min-h-[150px] p-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-500 bg-white border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-slate-50 leading-relaxed"
                disabled={isSending}
              />
            </div>

            {/* File Attachment (Up to 20 MB) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  4. File Attachment{" "}
                  <span className="text-[11px] font-semibold text-slate-600 normal-case">
                    (Optional • Max 20 MB)
                  </span>
                </Label>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                disabled={isSending}
              />

              {selectedFile ? (
                <div className="p-3.5 rounded-2xl border-2 border-primary/30 bg-primary/[0.04] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AttachmentIcon mimeType={selectedFile.type} />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-slate-900 truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs font-bold text-slate-700">
                        {formatBytes(selectedFile.size)} • Ready to attach
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isSending}
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="h-8 w-8 p-0 rounded-xl text-slate-600 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "cursor-pointer rounded-2xl border-2 border-dashed p-4 text-center transition-all",
                    isDragging
                      ? "border-primary bg-primary/5"
                      : "border-slate-300 bg-slate-50/70 hover:border-primary/50 hover:bg-slate-100/70"
                  )}
                >
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <div className="h-9 w-9 rounded-xl bg-white border border-slate-200 text-primary flex items-center justify-center shadow-2xs">
                      <Paperclip className="h-4 w-4" />
                    </div>
                    <p className="text-xs font-bold text-slate-800">
                      Click to attach a file or drag &amp; drop here
                    </p>
                    <p className="text-[11px] font-medium text-slate-600">
                      PDF, Word, Excel, PowerPoint, Images, Audio, or ZIP (up to 20 MB)
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Submit Controls */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
              {(title || content || selectedFile) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSending}
                  onClick={() => {
                    setTitle("");
                    setContent("");
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="h-10 px-4 rounded-xl text-xs font-bold border-slate-300 text-slate-800"
                >
                  Reset
                </Button>
              )}
              <Button
                type="submit"
                disabled={isSending}
                className="h-10 px-5 rounded-xl text-xs font-bold uppercase tracking-wider text-white shadow-sm gap-2"
                style={{ backgroundColor: themePrimary }}
              >
                {isSending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Publish Announcement
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>

        {/* Right Column: Published Announcements History */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-slate-900 uppercase tracking-tight">
                  Published Announcements ({filteredAnnouncements.length})
                </h2>
                <p className="text-xs text-slate-700 font-medium">
                  Broadcast history delivered to recipient Notification Centers.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search announcements..."
                  className="pl-9 pr-8 h-9 bg-white border-slate-300 rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Audience Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setTargetFilter("ALL")}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all border shrink-0",
                  targetFilter === "ALL"
                    ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                )}
              >
                All Audiences ({initialAnnouncements.length})
              </button>
              {ANNOUNCEMENT_TARGET_OPTIONS.map((opt) => {
                const count = initialAnnouncements.filter((a) =>
                  a.targets.includes(opt.id)
                ).length;
                const active = targetFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetFilter(opt.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all border shrink-0",
                      active
                        ? "bg-primary text-white border-primary shadow-2xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    {opt.shortLabel} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-slate-200 max-h-[720px] overflow-y-auto">
            {filteredAnnouncements.length === 0 ? (
              <div className="py-16 px-6 text-center space-y-2">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center mx-auto">
                  <Megaphone className="h-6 w-6" />
                </div>
                <p className="text-sm font-black text-slate-900">
                  {initialAnnouncements.length === 0
                    ? "No announcements published yet"
                    : "No announcements match your filter"}
                </p>
                <p className="text-xs text-slate-700 font-medium max-w-sm mx-auto">
                  {initialAnnouncements.length === 0
                    ? "Use the composer on the left to send your first targeted school announcement."
                    : "Try switching to All Audiences or clearing your search query."}
                </p>
              </div>
            ) : (
              filteredAnnouncements.map((item) => {
                const includesParents = item.targets.includes("PARENTS");
                const parentReadPct =
                  includesParents && audienceCounts.PARENTS > 0
                    ? Math.min(
                        100,
                        Math.round(((item.readCount || 0) / audienceCounts.PARENTS) * 100)
                      )
                    : 0;

                return (
                  <div
                    key={item.id}
                    className="p-5 sm:p-6 hover:bg-slate-50/60 transition-colors space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.targets.map((t) => {
                            const meta = getTargetOption(t);
                            if (!meta) return null;
                            return (
                              <Badge
                                key={t}
                                className={cn(
                                  "text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border",
                                  meta.badgeClass
                                )}
                              >
                                {meta.shortLabel}
                              </Badge>
                            );
                          })}
                          {item.attachment && (
                            <Badge className="bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                              <Paperclip className="h-3 w-3" /> Attachment
                            </Badge>
                          )}
                        </div>

                        <h3 className="text-base font-black text-slate-900 leading-snug">
                          {item.title}
                        </h3>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setItemToDelete(item)}
                        className="h-8 w-8 p-0 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                        title="Delete announcement"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    {item.body && (
                      <p className="text-xs sm:text-sm text-slate-800 font-medium whitespace-pre-line leading-relaxed">
                        {item.body}
                      </p>
                    )}

                    {item.attachment && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <AttachmentIcon mimeType={item.attachment.mimeType} />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-black text-slate-900 truncate">
                              {item.attachment.fileName}
                            </p>
                            <p className="text-xs font-semibold text-slate-700">
                              {formatBytes(item.attachment.fileSize)}
                            </p>
                          </div>
                        </div>

                        <a
                          href={`/api/announcements/${item.id}/download`}
                          download={item.attachment.fileName}
                          className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-slate-800 font-bold">
                          <UserCheck className="h-3.5 w-3.5 text-primary" />
                          {item.senderName}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-500" />
                          {new Date(item.createdAt).toLocaleDateString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      {includesParents && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 tabular-nums">
                          Parent Reads: {item.readCount || 0}/{audienceCounts.PARENTS} ({parentReadPct}%)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(itemToDelete)}
        onOpenChange={(open) => !open && setItemToDelete(null)}
      >
        <DialogContent className="sm:max-w-md rounded-3xl bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900">
              Delete Announcement?
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm font-medium text-slate-700">
              Are you sure you want to remove{" "}
              <span className="font-bold text-slate-900">
                &ldquo;{itemToDelete?.title}&rdquo;
              </span>
              ? It will be removed from all recipient Notification Centers.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setItemToDelete(null)}
              disabled={isDeleting}
              className="rounded-xl font-bold text-xs border-slate-300 text-slate-800"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="rounded-xl font-bold text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isDeleting ? "Deleting..." : "Delete Broadcast"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

