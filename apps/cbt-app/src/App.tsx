import { useState, useEffect } from "react";
import { Login } from "./components/Login";
import { Dashboard } from "./components/Dashboard";
import { ExamPlayer } from "./components/ExamPlayer";
import { Settings } from "./components/Settings";
import { Student, getStoredAuth } from "./lib/auth";
import { cbtDb } from "./lib/db";
import { SyncQueue } from "./lib/syncQueue";

function App() {
  const [student, setStudent] = useState<Student | null>(null);
  const [appState, setAppState] = useState<"auth" | "dashboard" | "exam" | "settings">("auth");
  const [activeExam, setActiveExam] = useState<any>(null);

  useEffect(() => {
    // Process any pending data on launch
    SyncQueue.processQueue();

    // Listen for connectivity to purge queue
    window.addEventListener("online", () => SyncQueue.processQueue());

    const restoreSession = async () => {
      const auth = await getStoredAuth();
      if (auth) {
        setStudent(auth.student);
        setAppState("dashboard");
      }
    };
    restoreSession();
  }, []);

  const handleLoginSuccess = (loggedInStudent: Student) => {
    setStudent(loggedInStudent);
    setAppState("dashboard");
  };

  const handleStartExam = async (examId: string) => {
    const details = await cbtDb.getExamDetails(examId);
    setActiveExam(details);
    setAppState("exam");
  };

  const handleFinishExam = async () => {
    if (activeExam && student) {
        // Collect answers from local DB
        const db = await cbtDb.getDb();
        const answers: any[] = await db.select(
            "SELECT questionId, selectedOptionId FROM answers WHERE examId = ?",
            [activeExam.exam.id]
        );
        
        // Push to Sync Queue
        await SyncQueue.submitExam(activeExam.exam.id, student.id, answers);
    }
    
    setAppState("dashboard");
    setActiveExam(null);
  };

  const handleLogout = async () => {
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    await store.clear();
    await store.save();
    setStudent(null);
    setAppState("auth");
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-50">
      {appState === "auth" && (
        <Login onLoginSuccess={handleLoginSuccess} />
      )}

      {appState === "dashboard" && student && (
        <Dashboard 
          student={student} 
          onStartExam={handleStartExam} 
          onOpenSettings={() => setAppState("settings")}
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
