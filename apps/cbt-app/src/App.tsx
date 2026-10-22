import { useState, useEffect } from "react";
import { Login } from "./components/Login";
import { Dashboard } from "./components/Dashboard";
import { ExamPlayer } from "./components/ExamPlayer";
import { Settings } from "./components/Settings";
import { Student, SchoolConfig, getStoredAuth, getSchoolConfig, fetchSchoolMetadata, saveSchoolConfig } from "./lib/auth";
import { cbtDb } from "./lib/db";
import { SyncQueue } from "./lib/syncQueue";
import { syncAvailableExams, syncStudentHistory } from "./lib/sync";

function App() {
  const [student, setStudent] = useState<Student | null>(null);
  const [schoolConfig, setSchoolConfig] = useState<SchoolConfig | null>(null);
  const [appState, setAppState] = useState<"loading" | "auth" | "syncing" | "dashboard" | "exam" | "settings">("loading");
  const [activeExam, setActiveExam] = useState<any>(null);
  const [syncMessage, setSyncMessage] = useState("Syncing your exams...");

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
      // EXCEPTION: allow clipboard in practical (CBP/CBE) and assignment mode
      const rawType = (activeExam?.exam?.assessmentType || "CBT").toUpperCase();
      const isPracticalOrAssignment = rawType.startsWith("ASSIGNMENT") || rawType.endsWith("_CBP") || rawType === "CBP" || rawType.endsWith("_CBE") || rawType === "CBE";
      if (!isPracticalOrAssignment && (e.ctrlKey || e.metaKey) && (e.key === "c" || e.key === "v" || e.key === "x" || e.key === "a")) {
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

    const preventAction = (e: any) => {
      // Allow clipboard events in practical exam mode & assignments
      const rawType = (activeExam?.exam?.assessmentType || "CBT").toUpperCase();
      const isPractical = rawType.startsWith("ASSIGNMENT") || rawType.endsWith("_CBP") || rawType === "CBP" || rawType.endsWith("_CBE") || rawType === "CBE";
      if (!isPractical) e.preventDefault();
    };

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

    if (navigator.onLine) {
      // Bug 5: Show blocking syncing screen so student sees exams immediately on dashboard
      setAppState("syncing");
      setSyncMessage("Syncing your exams from the portal...");

      // 15s safety timeout — if offline or server is slow, proceed anyway
      const timeout = setTimeout(() => {
        setAppState("dashboard");
      }, 15000);

      try {
        SyncQueue.processQueue();
        setSyncMessage("Checking assessment status...");
        // 1. Pull existing submission history first to register already taken assessments
        await syncStudentHistory(loggedInStudent.id);
        // 2. Download available exam papers (server excludes already submitted assessments)
        setSyncMessage("Downloading assessment papers...");
        await syncAvailableExams(loggedInStudent.id);
        setSyncMessage("Done! Opening dashboard...");
      } catch (e) {
        console.warn("[CBT] Auto-sync on login failed:", e);
        setSyncMessage("Sync failed. Proceeding offline.");
      } finally {
        clearTimeout(timeout);
        setAppState("dashboard");
      }
    } else {
      setAppState("dashboard");
    }
  };

  const handleStartExam = async (examId: string) => {
    if (student) {
      const submittedIds = await cbtDb.getSubmittedExamIds(student.id);
      if (submittedIds.includes(examId)) {
        alert("You have already submitted this assessment. Resitting is not permitted unless reset by your examiner.");
        return;
      }
    }
    const details = await cbtDb.getExamDetails(examId, student?.id);
    setActiveExam(details);
    setAppState("exam");
  };

  const handleFinishExam = () => {
    setAppState("dashboard");
    setActiveExam(null);
  };

  const handleLogout = async () => {
    // 1. Push any pending results to the server
    if (navigator.onLine) {
      try { await SyncQueue.processQueue(); } catch {}
    }
    // 2. Clear all local records for this student (answers, sessions, submissions)
    if (student) {
      try { await cbtDb.clearStudentData(student.id); } catch {}
    }
    // 3. Clear auth tokens from persistent store
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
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


      {/* Bug 5: Syncing overlay — blocks UI until exam data is downloaded */}
      {appState === "syncing" && (
        <div className="h-full w-full flex flex-col items-center justify-center bg-white space-y-8 px-8">
          <div className="flex flex-col items-center space-y-6 max-w-sm text-center">
            <div className="relative h-20 w-20 flex items-center justify-center">
              <div className="absolute h-20 w-20 animate-spin rounded-full border-4 border-slate-100 border-t-primary" />
              <img src="/schmgt_logo.png" alt="" className="h-8 w-8 object-contain opacity-60" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-800">Preparing Your Exams</h2>
              <p className="text-sm font-medium text-primary animate-pulse">{syncMessage}</p>
              <p className="text-[11px] text-slate-400 font-medium">Please wait — do not close the application.</p>
            </div>
          </div>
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
