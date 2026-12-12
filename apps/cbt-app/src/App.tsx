import { useState, useEffect } from "react";
import { Login } from "./components/Login";
import { Dashboard } from "./components/Dashboard";
import { ExamPlayer } from "./components/ExamPlayer";
import { Settings } from "./components/Settings";
import {
  Student,
  SchoolConfig,
  clearStoredAuth,
  getStoredAuth,
  getSchoolConfig,
  fetchSchoolMetadata,
  hydrateWebPortalSession,
  saveSchoolConfig,
  mergeSchoolConfig,
  cacheLogoDataUrl,
} from "./lib/auth";
import { resolvePortalAssetUrl } from "./lib/config";
import { cbtDb, isExamNotStarted, isExamWindowClosed } from "./lib/db";
import { formatExamScheduleDate } from "./lib/examHelpers";
import { SyncQueue } from "./lib/syncQueue";
import { syncAvailableExams, syncStudentHistory } from "./lib/sync";
import { UpdateChecker } from "./components/UpdateChecker";
import {
  exitApplicationOrReturn,
  exitExamFullscreen,
  extractWebSubdomainFromHost,
  focusAppWindow,
  isBrowserPageReload,
  isTauriRuntime,
  setWebManualSignout,
} from "./lib/runtime";

function App() {
  const [student, setStudent] = useState<Student | null>(null);
  const [schoolConfig, setSchoolConfig] = useState<SchoolConfig | null>(null);
  const [appState, setAppState] = useState<"loading" | "auth" | "syncing" | "dashboard" | "exam" | "settings">("loading");
  const [activeExam, setActiveExam] = useState<any>(null);
  const [isAntiCheatActive, setIsAntiCheatActive] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState("Syncing your exams...");
  const [syncProgressPercent, setSyncProgressPercent] = useState<number>(0);

  useEffect(() => {
    // Process any pending data on launch
    SyncQueue.processQueue();

    // Listen for connectivity to purge queue
    window.addEventListener("online", () => SyncQueue.processQueue());

    const restoreSession = async () => {
      const searchParams =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const forceSso = searchParams?.get("sso") === "1";
      if (forceSso && typeof window !== "undefined") {
        window.history.replaceState({}, "", window.location.pathname);
      }

      if (!isTauriRuntime() && forceSso && navigator.onLine) {
        const ssoResult = await hydrateWebPortalSession(true);
        if (ssoResult?.student) {
          if (ssoResult.schoolConfig) {
            const resolvedUrl = resolvePortalAssetUrl(ssoResult.schoolConfig.logoUrl);
            if (resolvedUrl && !ssoResult.schoolConfig.logoDataUrl) {
              const dataUrl = await cacheLogoDataUrl(resolvedUrl);
              if (dataUrl) {
                ssoResult.schoolConfig.logoDataUrl = dataUrl;
                await saveSchoolConfig(ssoResult.schoolConfig).catch(() => { });
              }
            }
            setSchoolConfig(ssoResult.schoolConfig);
          }
          await handleLoginSuccess(ssoResult.student);
          return;
        }
        await clearStoredAuth();
      }

      // 1. Check for school configuration (or auto-resolve tenant subdomain in Web mode)
      let config = await getSchoolConfig();
      const hostSubdomain = !isTauriRuntime() ? extractWebSubdomainFromHost() : "";
      const hostChanged = Boolean(
        hostSubdomain && config && config.subdomain.toLowerCase() !== hostSubdomain
      );
      const targetSubdomain = hostSubdomain || config?.subdomain || "";

      // Proactively refresh config if online to catch logo/campus changes, switch host tenant, or cache offline logo
      if (targetSubdomain && navigator.onLine) {
        try {
          const fresh = await fetchSchoolMetadata(targetSubdomain);
          if (fresh.success && fresh.config) {
            const baseConfig = hostChanged ? null : config;
            const merged = mergeSchoolConfig(baseConfig, fresh.config);
            const resolvedUrl = resolvePortalAssetUrl(merged.logoUrl);
            if (resolvedUrl && !merged.logoDataUrl) {
              const dataUrl = await cacheLogoDataUrl(resolvedUrl);
              if (dataUrl) merged.logoDataUrl = dataUrl;
            }
            await saveSchoolConfig(merged);
            config = merged;
          } else if (hostChanged) {
            config = null;
          }
        } catch {
          if (hostChanged) config = null;
        }
      } else if (hostChanged) {
        config = null;
      } else if (config && config.logoUrl && !config.logoDataUrl && navigator.onLine) {
        const resolvedUrl = resolvePortalAssetUrl(config.logoUrl);
        const dataUrl = await cacheLogoDataUrl(resolvedUrl);
        if (dataUrl) {
          config = { ...config, logoDataUrl: dataUrl };
          await saveSchoolConfig(config).catch(() => { });
        }
      }

      if (config) setSchoolConfig(config);

      // 2. Active session check:
      // Direct Web CBT loads (without Student Portal `?sso=1` handoff and not an F5 reload)
      // must land cleanly on the Login page instead of auto-entering the dashboard.
      if (!isTauriRuntime() && !forceSso && !isBrowserPageReload()) {
        await clearStoredAuth();
        setAppState("auth");
        return;
      }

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

  // --- ANTI-CHEAT: only active during an exam session when anti-cheat is enabled ---
  useEffect(() => {
    if (appState !== "exam" || !isAntiCheatActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const keyLower = (e.key || "").toLowerCase();
      // Emergency supervisor exit: Ctrl+Shift+X
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && keyLower === "x") {
        void exitApplicationOrReturn("/student/cbt");
        return false;
      }
      // Block Navigation, Refresh, New Tab/Window, Address Bar, DevTools & Fullscreen Escape
      if (
        e.key === "F5" ||
        e.key === "F11" ||
        e.key === "F12" ||
        e.key === "F6" ||
        e.key === "Escape" ||
        ((e.ctrlKey || e.metaKey) &&
          ["r", "t", "n", "w", "l", "u", "p"].includes(keyLower)) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(keyLower))
      ) {
        e.preventDefault();
        return false;
      }
      // Block Copy / Paste / Cut / Select-All
      if ((e.ctrlKey || e.metaKey) && ["c", "v", "x", "a"].includes(keyLower)) {
        e.preventDefault();
        return false;
      }
      // Block Alt+Tab / Win+Tab / Alt+D
      if (e.altKey || e.key === "Meta" || e.key === "OS") {
        e.preventDefault();
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    const handleFocusBack = async () => {
      try {
        setTimeout(() => {
          void focusAppWindow();
        }, 10);
      } catch { }
    };

    const preventAction = (e: any) => {
      e.preventDefault();
    };

    // Lock native Android controls (Home, Back, Recents)
    if (typeof window !== "undefined") {
      (window as any).AndroidAntiCheat?.setExamActive(true);
    }

    const handlePopState = () => {
      window.history.pushState(null, "", window.location.href);
    };
    window.history.pushState(null, "", window.location.href);
    window.addEventListener("popstate", handlePopState);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("blur", handleFocusBack);
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("contextmenu", preventAction);
    window.addEventListener("copy", preventAction);
    window.addEventListener("cut", preventAction);
    window.addEventListener("paste", preventAction);
    window.addEventListener("dragstart", preventAction);
    window.addEventListener("drop", preventAction);

    return () => {
      if (typeof window !== "undefined") {
        (window as any).AndroidAntiCheat?.setExamActive(false);
      }
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("blur", handleFocusBack);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("contextmenu", preventAction);
      window.removeEventListener("copy", preventAction);
      window.removeEventListener("cut", preventAction);
      window.removeEventListener("paste", preventAction);
      window.removeEventListener("dragstart", preventAction);
      window.removeEventListener("drop", preventAction);
    };
  }, [appState, isAntiCheatActive]);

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
      setAppState("syncing");
      setSyncProgressPercent(10);
      setSyncMessage("Connecting to Assessment Portal...");

      // 25s safety timeout — if offline or server is slow, proceed anyway
      const timeout = setTimeout(() => {
        setAppState("dashboard");
      }, 25000);

      try {
        SyncQueue.processQueue();
        setSyncProgressPercent(20);
        setSyncMessage("Checking assessment status & submission history...");
        // 1. Pull existing submission history first to register already taken assessments
        await syncStudentHistory(loggedInStudent.id);

        // 2. Download available exam papers with bundled complete questions
        await syncAvailableExams(loggedInStudent.id, (prog) => {
          setSyncProgressPercent(prog.percent);
          setSyncMessage(prog.message);
        });

        setSyncProgressPercent(100);
        setSyncMessage("All assessments & questions 100% verified intact!");
        // Brief pause to let user see 100% completion before dashboard opens
        await new Promise((r) => setTimeout(r, 600));
      } catch (e) {
        console.warn("[CBT] Auto-sync on login failed:", e);
        setSyncMessage("Sync failed. Proceeding with offline vault.");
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
        await exitExamFullscreen();
        alert("You have already submitted this assessment. Resitting is not permitted unless reset by your examiner.");
        return;
      }
    }
    const details = await cbtDb.getExamDetails(examId, student?.id);
    if (!details?.exam || (details.exam.status && details.exam.status !== "PUBLISHED" && details.exam.status !== "ACTIVE")) {
      await exitExamFullscreen();
      alert("This assessment has been unpublished or is no longer available.");
      await cbtDb.cleanBrokenExams(student?.id);
      setAppState("dashboard");
      return;
    }

    if (isExamWindowClosed(details.exam)) {
      await exitExamFullscreen();
      alert("The scheduled window for this assessment has closed. It can no longer be taken.");
      setAppState("dashboard");
      return;
    }

    if (isExamNotStarted(details.exam)) {
      await exitExamFullscreen();
      const startAt = details.exam.startAt ?? details.exam.startTime;
      alert(
        `This assessment is not open yet. It is scheduled to start on ${formatExamScheduleDate(startAt)}.`
      );
      setAppState("dashboard");
      return;
    }

    const rawType = (details?.exam?.assessmentType || "CBT").toUpperCase().trim();
    const safeQs = Array.isArray(details?.questions) ? details.questions : [];
    const hasPracticalQuestion = safeQs.some((q: any) => (q.questionType || "").toUpperCase() === "PRACTICAL");
    const hasObjectiveQuestion = safeQs.some((q: any) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL");

    const isExplicitCbe = rawType.endsWith("_CBE") || rawType === "CBE" || rawType.includes("COMBINED");
    const isExplicitCbp = rawType.endsWith("_CBP") || rawType === "CBP" || rawType.includes("CBP") || rawType.includes("PRACTICAL") || rawType === "ASSIGNMENT" || (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT"));

    const isCbe = isExplicitCbe || (hasPracticalQuestion && hasObjectiveQuestion && !isExplicitCbp);
    const isCbp = !isCbe && (isExplicitCbp || hasPracticalQuestion);

    // CBP strictly deactivates anti-cheat; CBT and CBE start with anti-cheat active
    if (isCbp) {
      await exitExamFullscreen();
    }
    setIsAntiCheatActive(!isCbp);
    setActiveExam(details);
    setAppState("exam");
  };

  const handleFinishExam = () => {
    setIsAntiCheatActive(false);
    if (typeof window !== "undefined") {
      (window as any).AndroidAntiCheat?.setExamActive(false);
    }
    setAppState("dashboard");
    setActiveExam(null);
  };

  const handleLogout = async () => {
    // 1. Push any pending results to the server
    if (navigator.onLine) {
      try { await SyncQueue.processQueue(); } catch { }
    }
    // 2. Clear all local records for this student (answers, sessions, submissions)
    if (student) {
      try { await cbtDb.clearStudentData(student.id); } catch { }
    }
    // 3. Clear auth tokens from persistent store & pause web auto-SSO so user can switch student
    setWebManualSignout(true);
    await clearStoredAuth();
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


      {/* Syncing overlay — shows live progress bar while bundling complete questions */}
      {appState === "syncing" && (
        <div className="h-full w-full flex flex-col items-center justify-center bg-white space-y-8 px-8">
          <div className="flex flex-col items-center space-y-6 max-w-md w-full text-center">
            <div className="relative h-20 w-20 flex items-center justify-center">
              <div className="absolute h-20 w-20 animate-spin rounded-full border-4 border-slate-100 border-t-primary" />
              <img src="./schmgt_logo.png" alt="" className="h-8 w-8 object-contain opacity-60" />
            </div>
            <div className="space-y-3 w-full">
              <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-700 px-1">
                <span>Preparing Assessments</span>
                <span className="font-mono text-primary font-bold">{syncProgressPercent}%</span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 transition-all duration-300 relative overflow-hidden"
                  style={{ width: `${Math.max(8, syncProgressPercent)}%` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
                </div>
              </div>
              <p className="text-xs font-semibold text-primary truncate" title={syncMessage}>{syncMessage}</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center justify-center gap-1">
                <span>Atomic Integrity Protection • Do not close app</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {appState === "auth" && (
        <Login onLoginSuccess={handleLoginSuccess} initialSchoolConfig={schoolConfig} />
      )}

      {appState === "dashboard" && student && (
        <Dashboard
          student={student}
          schoolLogoUrl={schoolConfig?.logoDataUrl || schoolConfig?.logoUrl}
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
          onAntiCheatChange={setIsAntiCheatActive}
        />
      )}

      {/* Update checker banner (active across login and dashboard, disabled during exam) */}
      {appState !== "exam" && (
        <UpdateChecker isOnline={typeof navigator !== "undefined" ? navigator.onLine : true} />
      )}
    </div>
  );
}

export default App;
