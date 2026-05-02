import { useState, useEffect } from "react";
import { Login } from "./components/Login";
import { Dashboard } from "./components/Dashboard";
import { ExamPlayer } from "./components/ExamPlayer";
import { Settings } from "./components/Settings";
import { Student, SchoolConfig, getStoredAuth, getSchoolConfig, fetchSchoolMetadata, saveSchoolConfig } from "./lib/auth";
import { cbtDb } from "./lib/db";
import { SyncQueue } from "./lib/syncQueue";
import { syncAvailableExams } from "./lib/sync";

function App() {
  const [student, setStudent] = useState<Student | null>(null);
  const [schoolConfig, setSchoolConfig] = useState<SchoolConfig | null>(null);
  const [appState, setAppState] = useState<"loading" | "auth" | "dashboard" | "exam" | "settings">("loading");
  const [activeExam, setActiveExam] = useState<any>(null);

  useEffect(() => {
    // Process any pending data on launch
    SyncQueue.processQueue();

    // Listen for connectivity to purge queue
    window.addEventListener("online", () => SyncQueue.processQueue());

    const restoreSession = async () => {
      // 1. Check for school configuration (One-time provisioning)
      let config = await getSchoolConfig();
      
      // Proactively refresh config if online to catch logo changes
      if (config && navigator.onLine) {
        try {
          const fresh = await fetchSchoolMetadata(config.subdomain);
          if (fresh.success && fresh.config) {
              await saveSchoolConfig(fresh.config);
              config = fresh.config;
          }
        } catch (e) {
          // ignore network errors on refresh
        }
      }
      
      if (config) setSchoolConfig(config);

      // 2. Check for active student session
      const auth = await getStoredAuth();
      if (auth) {
        setStudent(auth.student);
        setAppState("dashboard");
      } else {
        setAppState("auth");
      }
    };
    
    restoreSession();
  }, []);

  // --- ANTI-CHEAT: only active during an exam session ---
  useEffect(() => {
    if (appState !== "exam") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Block Navigation & Refresh
      if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && (e.key === "r" || e.key === "R"))) {
        e.preventDefault();
        return false;
      }
      // Block Copy / Paste / Cut / Select-All
      if ((e.ctrlKey || e.metaKey) && (e.key === "c" || e.key === "v" || e.key === "x" || e.key === "a")) {
        e.preventDefault();
        return false;
      }
      // Block Alt+Tab / Win+Tab
      if (e.altKey || e.key === "Meta" || e.key === "OS") {
        e.preventDefault();
      }
      // Emergency supervisor exit: Ctrl+Shift+X
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "x" || e.key === "X")) {
        import("@tauri-apps/plugin-process").then(m => m.exit(0));
        return false;
      }
    };

    const handleFocusBack = async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      setTimeout(() => win.setFocus(), 10);
    };

    const preventAction = (e: any) => e.preventDefault();

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("blur", handleFocusBack);
    window.addEventListener("contextmenu", preventAction);
    window.addEventListener("copy", preventAction);
    window.addEventListener("cut", preventAction);
    window.addEventListener("paste", preventAction);
    window.addEventListener("dragstart", preventAction);
    window.addEventListener("drop", preventAction);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("blur", handleFocusBack);
      window.removeEventListener("contextmenu", preventAction);
      window.removeEventListener("copy", preventAction);
      window.removeEventListener("cut", preventAction);
      window.removeEventListener("paste", preventAction);
      window.removeEventListener("dragstart", preventAction);
      window.removeEventListener("drop", preventAction);
    };
  }, [appState]);

  // Update brand colors dynamically
  useEffect(() => {
    if (schoolConfig?.themePrimary) {
      document.documentElement.style.setProperty("--primary-color", schoolConfig.themePrimary);
    } else {
      document.documentElement.style.removeProperty("--primary-color");
    }
  }, [schoolConfig]);

  const handleLoginSuccess = async (loggedInStudent: Student) => {
    setStudent(loggedInStudent);
    getSchoolConfig().then(config => setSchoolConfig(config));
    setAppState("dashboard");

    // Auto-sync in background after login (non-blocking)
    if (navigator.onLine) {
      try {
        SyncQueue.processQueue();
        await syncAvailableExams(loggedInStudent.id);
      } catch (e) {
        console.warn("[CBT] Auto-sync on login failed:", e);
      }
    }
  };

  const handleStartExam = async (examId: string) => {
    const details = await cbtDb.getExamDetails(examId);
    setActiveExam(details);
    setAppState("exam");
  };

  const handleFinishExam = () => {
    setAppState("dashboard");
    setActiveExam(null);
  };

  const handleLogout = async () => {
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    // Clear student tokens but keep schoolConfig!
    await store.delete("student");
    await store.delete("token");
    await store.save();
    setStudent(null);
    setAppState("auth");
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-50">
      {appState === "loading" && (
        <div className="h-full w-full flex flex-col items-center justify-center space-y-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-primary"></div>
          <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Loading CBT Engine...</p>
        </div>
      )}

      {appState === "auth" && (
        <Login onLoginSuccess={handleLoginSuccess} />
      )}

      {appState === "dashboard" && student && (
        <Dashboard 
          student={student} 
          schoolLogoUrl={schoolConfig?.logoUrl}
          onStartExam={handleStartExam}
          onSignOut={handleLogout}
        />
      )}

      {appState === "settings" && student && (
        <div className="h-screen flex flex-col">
            <header className="h-20 bg-white border-b px-8 flex items-center shrink-0">
                <button 
                  onClick={() => setAppState("dashboard")}
                  className="h-10 px-6 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs uppercase tracking-widest hover:bg-slate-200 transition-all"
                >
                  Back to Hub
                </button>
            </header>
            <div className="flex-1 overflow-auto bg-slate-50/50">
                <Settings student={student} onLogout={handleLogout} />
            </div>
        </div>
      )}

      {appState === "exam" && activeExam && student && (
        <ExamPlayer 
          exam={activeExam.exam} 
          questions={activeExam.questions} 
          student={student} 
          onFinish={handleFinishExam}
        />
      )}
    </div>
  );
}

export default App;
