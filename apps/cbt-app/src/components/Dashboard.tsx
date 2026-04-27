import { useState, useEffect } from "react";
import { DownloadCloud, BookOpen, Play, History, CheckCircle2, Monitor } from "lucide-react";
import { cbtDb } from "../lib/db";
import { syncAvailableExams } from "../lib/sync";
import { ConnectivityStatus } from "./ConnectivityStatus";
import { useNetwork } from "../hooks/useNetwork";

interface DashboardProps {
  student: any;
  onStartExam: (examId: string) => void;
  onOpenSettings: () => void;
}

export function Dashboard({ student, onStartExam, onOpenSettings }: DashboardProps) {
  const isOnline = useNetwork();
  const [exams, setExams] = useState<any[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState<"available" | "history">("available");

  const loadExams = async () => {
    const localExams = await cbtDb.getOfflineExams();
    setExams(localExams as any[]);
  };

  useEffect(() => {
    loadExams();
  }, []);

  const handleSync = async () => {
    if (!isOnline) return;
    setIsSyncing(true);
    await syncAvailableExams(student.id);
    await loadExams();
    setIsSyncing(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="h-24 bg-white border-b px-10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-5">
           <div className="h-14 w-14 bg-primary/5 rounded-2xl flex items-center justify-center p-3 border border-primary/10">
              <img src="/Myeduportal-logo.png" alt="Logo" className="h-full w-full object-contain grayscale opacity-60" />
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
           <button 
             onClick={onOpenSettings}
             className="h-12 w-12 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center text-slate-400 hover:text-primary hover:border-primary/20 transition-all shadow-sm"
           >
              <Monitor className="h-5 w-5" />
           </button>
           <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-2xl border border-slate-100">
              <div className="h-10 w-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-primary font-black uppercase text-xs">
                 {student.name.charAt(0)}
              </div>
              <div className="pr-2">
                 <p className="text-[11px] font-black text-primary leading-none uppercase">{student.name}</p>
                 <p className="text-[10px] font-bold text-slate-400 leading-none mt-1">{student.class}</p>
              </div>
           </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 p-10 max-w-7xl mx-auto w-full space-y-10">
        <div className="flex items-center justify-between">
           <div className="flex gap-1 bg-white p-1.5 rounded-2xl shadow-sm border border-slate-100">
              <button 
                onClick={() => setActiveTab("available")}
                className={`h-10 px-6 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
                  activeTab === "available" ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-slate-400 hover:text-primary"
                }`}
              >
                Available Exams
              </button>
              <button 
                onClick={() => setActiveTab("history")}
                className={`h-10 px-6 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
                  activeTab === "history" ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-slate-400 hover:text-primary"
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
            {exams.length > 0 ? exams.map((exam) => (
              <div key={exam.id} className="glass-card rounded-[2.5rem] overflow-hidden group hover:scale-[1.02] transition-all duration-500">
                <div className="p-8 space-y-6">
                  <div className="flex items-start justify-between">
                    <div className="h-14 w-14 bg-primary/5 rounded-2xl flex items-center justify-center text-primary border border-primary/5 group-hover:bg-primary group-hover:text-white transition-all duration-500">
                      <BookOpen className="h-7 w-7" />
                    </div>
                    <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-100 text-emerald-600 text-[10px] font-black uppercase tracking-widest rounded-lg">
                      Ready Offline
                    </div>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-800 tracking-tight group-hover:text-primary transition-colors line-clamp-1">{exam.title}</h2>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">{exam.subjectName}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-6 border-y border-slate-50">
                    <div className="space-y-1">
                      <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Timer</p>
                      <p className="text-sm font-bold text-slate-600">{exam.duration} Minutes</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Total</p>
                      <p className="text-sm font-bold text-slate-600">{exam.totalScore} Marks</p>
                    </div>
                  </div>

                  <button 
                    onClick={() => onStartExam(exam.id)}
                    className="btn-primary w-full flex items-center justify-center gap-3"
                  >
                    Start Examination <Play className="h-4 w-4 fill-white" />
                  </button>
                </div>
              </div>
            )) : (
              <div className="col-span-full h-96 border-4 border-dashed border-slate-100 rounded-[3rem] flex flex-col items-center justify-center text-center p-12">
                 <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                    <History className="h-10 w-10 text-slate-200" />
                 </div>
                 <h3 className="text-xl font-black text-slate-300 uppercase tracking-tight">No Exams Synced</h3>
                 <p className="text-slate-400 font-medium text-sm mt-2 max-w-sm">Tap the "Sync New Exams" button above to pull the latest papers from the school portal.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-[2.5rem] border border-slate-100 p-20 flex flex-col items-center text-center">
             <div className="h-24 w-24 bg-emerald-50 text-emerald-400 rounded-full flex items-center justify-center mb-8">
                <CheckCircle2 className="h-12 w-12" />
             </div>
             <h2 className="text-2xl font-black text-slate-800">Mission Accomplished</h2>
             <p className="text-slate-400 font-medium mt-3 max-w-lg">All your past exam submissions have been successfully synchronized and archived in the school cloud vault.</p>
          </div>
        )}
      </main>

      <footer className="h-16 border-t px-10 flex items-center justify-between text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] bg-white shrink-0">
          <span>Standalone Build v1.20</span>
          <div className="flex gap-6">
             <span className="flex items-center gap-2"><div className="h-1.5 w-1.5 bg-emerald-500 rounded-full" /> Local Vault Encrypted</span>
             <span className="flex items-center gap-2 text-slate-400"><Monitor className="h-3.5 w-3.5" /> Hardware: ID_{student.admissionNumber}</span>
          </div>
      </footer>
    </div>
  );
}
