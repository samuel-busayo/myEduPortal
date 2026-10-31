import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { 
  BookOpen, 
  Download, 
  ArrowLeft, 
  FileText, 
  FileSpreadsheet, 
  FileImage, 
  Film, 
  Music, 
  File
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.includes("pdf")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  if (mimeType.includes("word") || mimeType.includes("document")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
        <FileSpreadsheet className="h-5 w-5" />
      </div>
    );
  }
  if (mimeType.includes("presentation") || mimeType.includes("powerpoint")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  if (mimeType.includes("image")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100">
        <FileImage className="h-5 w-5" />
      </div>
    );
  }
  if (mimeType.includes("video")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0 border border-cyan-100">
        <Film className="h-5 w-5" />
      </div>
    );
  }
  if (mimeType.includes("audio")) {
    return (
      <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 border border-teal-100">
        <Music className="h-5 w-5" />
      </div>
    );
  }
  return (
    <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 border border-slate-200">
      <File className="h-5 w-5" />
    </div>
  );
}

export default async function StudentENotesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const user = session.user as any;

  // Parallelize student profile and exclusions
  const [studentProfile, exclusions] = await Promise.all([
    (prisma as any).studentProfile.findFirst({
      where: { userId: user.id },
      select: { 
        classId: true, 
        classArmId: true, 
        schoolId: true,
        school: { select: { themePrimary: true, name: true } }
      },
    }),
    (prisma as any).studentSubjectExclusion.findMany({
      where: { student: { userId: user.id } },
      select: { subjectId: true },
    }).catch(() => [])
  ]);

  if (!studentProfile) redirect("/student");

  const schoolThemeColor = studentProfile.school?.themePrimary || "#1d4ed8";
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
  }).catch(() => []);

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
  }).catch(() => []);

  // Group by subject
  const groupedBySubject: Record<string, { name: string; notes: typeof notes }> = {};
  for (const s of subjects) {
    groupedBySubject[s.id] = { name: s.name, notes: [] };
  }
  for (const note of notes) {
    const subjectGroup = note.subject?.id ? groupedBySubject[note.subject.id] : undefined;
    if (subjectGroup) {
      subjectGroup.notes.push(note);
    }
  }

  const subjectsWithNotes = Object.entries(groupedBySubject).filter(([, g]) => g.notes.length > 0);
  const subjectsWithoutNotes = Object.entries(groupedBySubject).filter(([, g]) => g.notes.length === 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      {/* Header */}
      <div 
        className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          border: `2px solid ${schoolThemeColor}`,
          outline: `2px solid ${schoolThemeColor}33`,
          outlineOffset: "2px"
        }}
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest leading-none">
            <BookOpen className="h-3.5 w-3.5" /> Study Materials
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">E-Notes & Resources</h1>
          <p className="text-slate-500 font-medium text-xs">
            Download and review syllabus study materials uploaded by your teachers and school admin.
          </p>
        </div>

        <Button asChild variant="outline" size="sm" className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-9 gap-2 border-slate-200 self-start sm:self-center shadow-sm shrink-0">
          <Link href="/student">
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>
        </Button>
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
              <div key={note.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors group">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <FileTypeIcon mimeType={note.mimeType} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-slate-800 group-hover:text-primary transition-colors truncate">{note.title}</p>
                    {note.description && (
                      <p className="text-xs text-slate-500 font-medium mt-0.5 line-clamp-2">{note.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1 flex-wrap text-[10px] text-slate-400 font-medium">
                      <span className="truncate max-w-[150px]">{note.fileName}</span>
                      <span>·</span>
                      <span>{formatBytes(note.fileSize)}</span>
                      <span>·</span>
                      <span>by {note.uploader?.name || "Teacher"}</span>
                      <span>·</span>
                      <span>
                        {new Date(note.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                      </span>
                    </div>
                  </div>
                </div>

                <a
                  href={`/api/enotes/${note.id}/download`}
                  download={note.fileName}
                  className="h-9 px-4 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary flex items-center justify-center gap-2 transition-all font-black text-[11px] uppercase tracking-widest shrink-0 self-start sm:self-center"
                >
                  <Download className="h-4 w-4" />
                  <span>Download</span>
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
