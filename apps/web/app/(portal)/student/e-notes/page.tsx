import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BookOpen, Download } from "lucide-react";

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
  return "📎";
}

export default async function StudentENotesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const user = session.user as any;

  const studentProfile = await (prisma as any).studentProfile.findFirst({
    where: { userId: user.id },
    select: { classId: true, classArmId: true, schoolId: true },
  });

  if (!studentProfile) redirect("/student");

  // Get opted-out subject IDs
  const exclusions = await (prisma as any).studentSubjectExclusion.findMany({
    where: { student: { userId: user.id } },
    select: { subjectId: true },
  });
  const excludedIds = exclusions.map((e: any) => e.subjectId);

  // Get subjects for this student's class
  const subjectWhere: any = {
    classId: studentProfile.classId,
    status: "ACTIVE",
    id: { notIn: excludedIds },
  };
  if (studentProfile.classArmId) {
    subjectWhere.OR = [
      { classArmId: studentProfile.classArmId },
      { classArmId: null },
    ];
  }

  const subjects = await (prisma as any).subject.findMany({
    where: subjectWhere,
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const subjectIds = subjects.map((s: any) => s.id);

  // Notes for those subjects
  const notes = await (prisma as any).eNote.findMany({
    where: {
      schoolId: studentProfile.schoolId,
      subjectId: { in: subjectIds },
    },
    include: {
      subject: { select: { id: true, name: true } },
      uploader: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Group by subject
  const groupedBySubject: Record<string, { name: string; notes: typeof notes }> = {};
  for (const s of subjects) {
    groupedBySubject[s.id] = { name: s.name, notes: [] };
  }
  for (const note of notes) {
    groupedBySubject[note.subject?.id]?.notes.push(note);
  }

  const subjectsWithNotes = Object.entries(groupedBySubject).filter(([, g]) => g.notes.length > 0);
  const subjectsWithoutNotes = Object.entries(groupedBySubject).filter(([, g]) => g.notes.length === 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 text-primary font-bold text-[11px] uppercase tracking-widest mb-0.5">
          <BookOpen className="h-3.5 w-3.5" /> Study Materials
        </div>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">E-Notes</h1>
        <p className="text-slate-400 font-medium italic text-xs">
          Download study materials uploaded by your teachers and school admin.
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <p className="text-3xl font-black text-primary">{notes.length}</p>
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mt-1">Total Notes</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <p className="text-3xl font-black text-primary">{subjectsWithNotes.length}</p>
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mt-1">Subjects Covered</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 hidden sm:block">
          <p className="text-3xl font-black text-primary">{subjects.length}</p>
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mt-1">My Subjects</p>
        </div>
      </div>

      {/* Notes by subject */}
      {subjectsWithNotes.length === 0 && (
        <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-16 text-center">
          <div className="h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="h-7 w-7 text-slate-300" />
          </div>
          <p className="text-slate-400 font-bold italic text-lg">No notes available yet.</p>
          <p className="text-slate-400 text-sm mt-1">Your teachers haven&apos;t uploaded any materials yet. Check back later.</p>
        </div>
      )}

      {subjectsWithNotes.map(([subjectId, group]) => (
        <div key={subjectId} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <BookOpen className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight">{group.name}</h2>
              <p className="text-[11px] text-slate-400 font-medium">{group.notes.length} file{group.notes.length !== 1 ? "s" : ""}</p>
            </div>
          </div>

          <div className="divide-y divide-slate-50">
            {group.notes.map((note: any) => (
              <div key={note.id} className="px-6 py-4 flex items-center gap-4 hover:bg-slate-50/60 transition-colors group">
                <span className="text-2xl shrink-0">{getFileIcon(note.mimeType)}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black text-slate-800 group-hover:text-primary transition-colors">{note.title}</p>
                  {note.description && (
                    <p className="text-xs text-slate-500 font-medium mt-0.5 line-clamp-2">{note.description}</p>
                  )}
                  <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                    <span className="text-[10px] text-slate-400 font-medium">{note.fileName}</span>
                    <span className="text-slate-200">·</span>
                    <span className="text-[10px] text-slate-400 font-medium">{formatBytes(note.fileSize)}</span>
                    <span className="text-slate-200">·</span>
                    <span className="text-[10px] text-slate-400 font-medium">by {note.uploader?.name || "Teacher"}</span>
                    <span className="text-slate-200">·</span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {new Date(note.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                    </span>
                  </div>
                </div>
                <a
                  href={note.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={note.fileName}
                  className="h-10 px-4 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary flex items-center gap-2 transition-all font-black text-[11px] uppercase tracking-widest shrink-0"
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Download</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Subjects with no notes yet */}
      {subjectsWithoutNotes.length > 0 && subjectsWithNotes.length > 0 && (
        <div className="bg-slate-50 rounded-2xl border border-slate-100 p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">Subjects — No Notes Yet</p>
          <div className="flex flex-wrap gap-2">
            {subjectsWithoutNotes.map(([id, g]) => (
              <span key={id} className="text-[11px] font-bold uppercase tracking-widest text-slate-400 bg-white border border-slate-100 px-3 py-1.5 rounded-lg">
                {g.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
