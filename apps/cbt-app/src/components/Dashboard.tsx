import { useState, useEffect } from "react";
import { DownloadCloud, BookOpen, Play, History, Power, AlertTriangle, LogOut } from "lucide-react";
import { cbtDb } from "../lib/db";
import { syncAvailableExams } from "../lib/sync";
import { API_BASE_URL } from "../lib/config";
import { ConnectivityStatus } from "./ConnectivityStatus";
import { UpdateChecker } from "./UpdateChecker";
import { useNetwork } from "../hooks/useNetwork";
import { logSecurityEvent } from "../lib/auth";
import { getCurrentWindow } from "@tauri-apps/api/window";

interface DashboardProps {
  student: any;
  schoolLogoUrl?: string;
  onStartExam: (examId: string) => void;
  onSignOut: () => void;
}

export function Dashboard({ student, schoolLogoUrl, onStartExam, onSignOut }: DashboardProps) {
  const isOnline = useNetwork();
  const [exams, setExams] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState<"available" | "history">("available");
  const [showExitModal, setShowExitModal] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  const getFullLogoUrl = (url?: string) => {
    if (!url) return null;
    if (url.startsWith("http")) return url;
    const baseUrl = (window.location.hostname === "localhost" || window.location.hostname === "tauri.localhost")
      ? "http://localhost:3000"
      : "https://schmgtportal.app";
    return `${baseUrl}${url}`;
  };

  const loadExams = async () => {
    // PRIMARY KEY: pass student.id first so only THIS student's exams are returned.
    // The studentId tag on each exam row is the hard isolation boundary.
    const localExams = await cbtDb.getOfflineExams(student.id, student.classId, student.classArmId);
    setExams(localExams as any[]);
  };

  const loadSubmissions = async () => {
    const subs = await cbtDb.getSubmissions(student.id);
    setSubmissions(subs as any[]);
  };

  useEffect(() => {
    loadExams();
    loadSubmissions();
    // NOTE: We do NOT auto-sync here anymore.
    // The login flow in App.tsx (handleLoginSuccess) already runs a full sync
    // (syncAvailableExams + syncStudentHistory) before the dashboard mounts.
    // A second sync here was redundant and caused a race condition where:
    //   - the login sync was mid-save when the dashboard's sync nuked the table
    //   - or the dashboard sync ran with stale state from the previous student
    // Students can still trigger a manual sync via the "Sync New Exams" button.
  }, []);

  const handleSync = async () => {
    if (!isOnline) return;
    setIsSyncing(true);
    try {
      // 1. Push any pending submissions to the server
      await syncAvailableExams(student.id);

      // 2. Pull reset info — clear local submissions for exams reset by admin
      const submittedIds = await cbtDb.getSubmittedExamIds(student.id);
      if (submittedIds.length > 0) {
        const res = await fetch(`${API_BASE_URL}/api/cbt/resets/${student.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ submittedExamIds: submittedIds }),
        });
        if (res.ok) {
          const { resetExamIds } = await res.json();
          for (const examId of resetExamIds) {
            await cbtDb.clearSubmission(examId, student.id);
            console.log(`[CBT] Exam ${examId} reset by admin — local record cleared.`);
          }
        }
      }

      await loadExams();
      await loadSubmissions();
    } catch (e) {
      console.error("[CBT] Sync error:", e);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTabChange = async (tab: "available" | "history") => {
    setActiveTab(tab);
    // Always refresh submissions so badges stay current
    await loadSubmissions();
  };

  return (
    <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
      {/* Top Bar — drag region */}
      <header
        data-tauri-drag-region
        className="h-24 bg-white border-b px-10 flex items-center justify-between shrink-0"
      >
        <div className="flex items-center gap-5">
          <div className="h-14 w-14 bg-primary/5 rounded-2xl flex items-center justify-center p-3 border border-primary/10 overflow-hidden">
            <img
              src={getFullLogoUrl(schoolLogoUrl) || "/schmgt_logo.png"}
              alt="Logo"
              className={`h-full w-full object-contain ${!schoolLogoUrl ? "grayscale opacity-60" : ""}`}
            />
          </div>
          <div>
            <h1 className="text-xl font-black text-primary leading-tight">Student Dashboard</h1>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{student.schoolName}</p>
              <ConnectivityStatus />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-2xl border border-slate-100">
            <div className="h-10 w-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-primary font-black uppercase text-xs">
              {student.name.charAt(0)}
            </div>
            <div className="pr-2">
              <p className="text-[11px] font-black text-primary leading-none uppercase">{student.name}</p>
              <p className="text-[10px] font-bold text-slate-400 leading-none mt-1">{student.class}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Switch Student button */}
            <button
              onClick={() => setShowSignOutModal(true)}
              title="Sign Out"
              className="h-10 px-4 rounded-xl bg-amber-50 border border-amber-100 flex items-center gap-2 text-amber-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 transition-all shadow-sm text-[11px] font-black uppercase tracking-widest"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>

            {/* Power-off — saves any pending progress then closes */}
            <button
              onClick={() => setShowExitModal(true)}
              title="Exit Application"
              className="h-10 w-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-500 hover:bg-red-600 hover:text-white hover:border-red-600 transition-all shadow-sm"
            >
              <Power className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-10 max-w-7xl mx-auto w-full space-y-10 overflow-y-auto">
        {/* Tab Bar + Sync Button */}
        <div className="flex items-center justify-between">
          <div className="flex gap-1 bg-white p-1.5 rounded-2xl shadow-sm border border-slate-100">
            <button
              onClick={() => handleTabChange("available")}
              className={`h-10 px-6 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
                activeTab === "available" ? "bg-primary text-white shadow-lg" : "text-slate-400 hover:text-primary"
              }`}
            >
              Available Exams
            </button>
            <button
              onClick={() => handleTabChange("history")}
              className={`h-10 px-6 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
                activeTab === "history" ? "bg-primary text-white shadow-lg" : "text-slate-400 hover:text-primary"
              }`}
            >
              Submission History
            </button>
          </div>

          <button
            onClick={handleSync}
            disabled={isSyncing || !isOnline}
            className={`h-12 px-8 bg-white border-2 border-slate-100 rounded-2xl flex items-center gap-3 transition-all active:scale-95 group shadow-sm ${
              !isOnline ? "opacity-50 cursor-not-allowed" : "hover:border-primary/30"
            }`}
          >
            <DownloadCloud className={`h-5 w-5 text-slate-400 group-hover:text-primary transition-colors ${isSyncing ? "animate-bounce" : ""}`} />
            <span className="text-[11px] font-black text-slate-500 group-hover:text-primary uppercase tracking-widest">
              {!isOnline ? "Sync Unavailable (Offline)" : isSyncing ? "Syncing Cloud..." : "Sync New Exams"}
            </span>
          </button>
        </div>

        {/* Exam Grid */}
        {activeTab === "available" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {exams.length > 0 ? exams
              .filter((exam) => {
                const now = new Date();
                const isExpired = exam.endTime ? new Date(exam.endTime) < now : false;
                return !isExpired && !submissions.some((s: any) => s.examId === exam.id);
              })
              .map((exam) => {
                const alreadySubmitted = false;
                const now = new Date();
              const isExpired = exam.endTime ? new Date(exam.endTime) < now : false;

              return (
                <div
                  key={exam.id}
                  className={`glass-card rounded-[2.5rem] overflow-hidden transition-all duration-500 ${
                    alreadySubmitted ? "opacity-70" : "group hover:scale-[1.02]"
                  }`}
                >
                  <div className="p-8 space-y-6">
                    {/* Card Header */}
                    <div className="flex items-start justify-between">
                      <div className="h-14 w-14 bg-primary/5 rounded-2xl flex items-center justify-center text-primary border border-primary/5 group-hover:bg-primary group-hover:text-white transition-all duration-500">
                        <BookOpen className="h-7 w-7" />
                      </div>
                      {alreadySubmitted ? (
                        <div className="px-3 py-1.5 bg-slate-100 border border-slate-200 text-slate-400 text-[10px] font-black uppercase tracking-widest rounded-lg">
                          Submitted
                        </div>
                      ) : isExpired ? (
                        <div className="px-3 py-1.5 bg-red-50 border border-red-100 text-red-600 text-[10px] font-black uppercase tracking-widest rounded-lg">
                          Expired
                        </div>
                      ) : (
                        <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-100 text-emerald-600 text-[10px] font-black uppercase tracking-widest rounded-lg">
                          Ready
                        </div>
                      )}
                    </div>

                    {/* Title */}
                    <div>
                      <h2 className="text-xl font-bold text-slate-800 tracking-tight group-hover:text-primary transition-colors line-clamp-1">
                        {exam.title}
                      </h2>
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">{exam.subjectName}</p>
                    </div>

                    {/* Meta */}
                    <div className="grid grid-cols-3 gap-3 py-6 border-y border-slate-50">
                      <div className="space-y-1">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Timer</p>
                        <p className="text-sm font-bold text-slate-600">{exam.duration} mins</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Questions</p>
                        <p className="text-sm font-bold text-slate-600">{exam.questionCount > 0 ? exam.questionCount : '—'}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Total</p>
                        <p className="text-sm font-bold text-slate-600">{exam.totalScore} Marks</p>
                      </div>
                    </div>

                    {/* Action */}
                    {alreadySubmitted ? (
                      <div className="w-full h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center gap-2 text-[11px] font-black text-slate-400 uppercase tracking-widest">
                        ✓ Already Submitted
                      </div>
                    ) : isExpired ? (
                      <div className="w-full h-11 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center gap-2 text-[11px] font-black text-red-500 uppercase tracking-widest">
                        Access Expired
                      </div>
                    ) : (
                      <button
                        onClick={() => onStartExam(exam.id)}
                        className="btn-primary w-full flex items-center justify-center gap-3"
                      >
                        Start Examination <Play className="h-4 w-4 fill-white" />
                      </button>
                    )}
                  </div>
                </div>
              );
            }) : (
              <div className="col-span-full h-96 border-4 border-dashed border-slate-100 rounded-[3rem] flex flex-col items-center justify-center text-center p-12">
                <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                  <History className="h-10 w-10 text-slate-200" />
                </div>
                <h3 className="text-xl font-black text-slate-300 uppercase tracking-tight">No Exams Synced</h3>
                <p className="text-slate-400 font-medium text-sm mt-2 max-w-sm">
                  Tap the "Sync New Exams" button above to pull the latest papers from the school portal.
                </p>
              </div>
            )}
          </div>
        ) : (
          // Submission History Tab
          <div className="space-y-4">
            {submissions.length > 0 ? submissions.map((sub: any) => {
              const pct = sub.percentage ?? 0;
              const isPassing = pct >= 70;
              const isAverage = pct >= 50 && pct < 70;
              const gradeColor = isPassing ? "text-emerald-600" : isAverage ? "text-amber-600" : "text-red-600";
              const gradeBg = isPassing ? "bg-emerald-50 border-emerald-200" : isAverage ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200";
              const gradeLabel = isPassing ? "PASS" : isAverage ? "AVERAGE" : "FAIL";
              return (
                <div key={sub.id} className="glass-card rounded-3xl p-8 flex items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                    <div className={`h-14 w-14 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 ${gradeBg}`}>
                      <span className={`text-xl font-black ${gradeColor}`}>{pct}%</span>
                    </div>
                    <div>
                      <h3 className="font-black text-slate-800 text-base">{sub.examTitle || "Exam"}</h3>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                        {sub.subjectName} • Score: {sub.score ?? 0} / {sub.maxScore ?? "?"}
                      </p>
                      <p className="text-[10px] text-slate-300 font-bold mt-1">
                        Submitted {sub.syncedAt ? new Date(sub.syncedAt).toLocaleDateString() : "—"}
                      </p>
                    </div>
                  </div>
                  <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${gradeBg} ${gradeColor}`}>
                    {gradeLabel}
                  </span>
                </div>
              );
            }) : (
              <div className="bg-white rounded-[2.5rem] border border-slate-100 p-20 flex flex-col items-center text-center">
                <div className="h-24 w-24 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mb-8">
                  <History className="h-12 w-12" />
                </div>
                <h2 className="text-2xl font-black text-slate-800">No Submissions Yet</h2>
                <p className="text-slate-400 font-medium mt-3 max-w-lg">Your completed exam results will appear here once you submit.</p>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="h-16 border-t px-10 flex items-center justify-between text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] bg-white shrink-0">
        <span>Standalone Build v1.20</span>
        <div className="flex gap-6">
          <span className="flex items-center gap-2"><div className="h-1.5 w-1.5 bg-emerald-500 rounded-full" /> Local Vault Encrypted</span>
        </div>
      </footer>

      {/* Modern Exit Modal Component */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl shadow-red-900/10 border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="p-8 text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center border-2 border-red-100 text-red-500 mb-6">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-black text-slate-800">Exit Application?</h3>
              <p className="text-sm font-medium text-slate-500 leading-relaxed px-2">
                Are you sure you want to close the application? Any active exam syncs will be interrupted.
              </p>
            </div>
            <div className="p-4 bg-slate-50 border-t flex gap-3">
              <button
                onClick={() => setShowExitModal(false)}
                className="flex-1 h-12 bg-white border-2 border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest rounded-xl hover:border-slate-300 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await logSecurityEvent(student, "APP_CLOSED_DASHBOARD");
                  } finally {
                    getCurrentWindow().close().catch((err) => {
                      alert("Close failed! Please restart your Dev Server so the new Window permissions apply.");
                      console.error(err);
                    });
                  }
                }}
                className="flex-1 h-12 bg-red-600 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
              >
                Yes, Exit
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Auto-update checker — shows floating card when new version is available */}
      <UpdateChecker isOnline={isOnline} />

      {/* Sign Out / Switch Student Modal */}
      {showSignOutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl shadow-amber-900/10 border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="p-8 text-center space-y-3">
              <div className="mx-auto w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center border-2 border-amber-100 text-amber-500 mb-6">
                <LogOut className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-black text-slate-800">Sign Out?</h3>
              <p className="text-sm font-medium text-slate-500 leading-relaxed px-2">
                This will sign out <span className="font-black text-primary">{student.name}</span> and return to the login screen. The application will stay open for the next student.
              </p>
              {isOnline && (
                <div className="mt-3 px-4 py-3 bg-emerald-50 border border-emerald-100 rounded-xl text-xs font-bold text-emerald-700 text-left flex items-start gap-2">
                  <span className="text-base leading-none">✓</span>
                  <span>You&apos;re online — any pending submissions will be synced automatically before sign-out.</span>
                </div>
              )}
              {!isOnline && (
                <div className="mt-3 px-4 py-3 bg-amber-50 border border-amber-100 rounded-xl text-xs font-bold text-amber-700 text-left flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>You&apos;re offline. Unsynced submissions are safely stored and will sync when the next student comes online.</span>
                </div>
              )}
            </div>
            <div className="p-4 bg-slate-50 border-t flex gap-3">
              <button
                onClick={() => setShowSignOutModal(false)}
                className="flex-1 h-12 bg-white border-2 border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest rounded-xl hover:border-slate-300 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setShowSignOutModal(false);
                  onSignOut(); // App.tsx handleLogout handles: submit pending → clear data → clear store
                }}
                className="flex-1 h-12 bg-amber-500 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-amber-600 transition-colors shadow-lg shadow-amber-200"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
