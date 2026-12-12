import { useState, useEffect, useMemo, useRef } from "react";
import {
  BookOpen, Play, History, Power, AlertTriangle, LogOut,
  BookOpenCheck, Monitor, FlaskConical, Layers, Target, Filter, Clock, Bell, CheckCircle2, RefreshCw, Lock
} from "lucide-react";
import { cbtDb, isExamNotStarted, isExamWindowClosed } from "../lib/db";
import { formatExamScheduleDate, formatExamStartCountdown } from "../lib/examHelpers";
import { getUpcomingWebExams, syncAvailableExams, checkAssessmentUpdates, AssessmentNotification, SyncProgressUpdate } from "../lib/sync";
import { SyncQueue } from "../lib/syncQueue";
import { ConnectivityStatus } from "./ConnectivityStatus";
import { NotificationToast } from "./NotificationToast";
import { NotificationCenter } from "./NotificationCenter";
import { SyncProgressBar } from "./SyncProgressBar";
import { triggerAppUpdateCheck } from "../lib/updateEvents";
import {
  CBT_OPEN_NOTIFICATION_CENTER_EVENT,
  dispatchSystemNotification,
  isAppMinimizedOrBackground,
  requestSystemNotificationPermission,
} from "../lib/systemNotification";
import { useNetwork } from "../hooks/useNetwork";
import { logSecurityEvent } from "../lib/auth";
import { resolvePortalAssetUrl } from "../lib/config";
import { closeWindowOrReturn, enterExamFullscreen, exitExamFullscreen, isTauriRuntime } from "../lib/runtime";

interface DashboardProps {
  student: any;
  schoolLogoUrl?: string;
  onStartExam: (examId: string) => void;
  onSignOut: () => void;
}

export function Dashboard({ student, schoolLogoUrl, onStartExam, onSignOut }: DashboardProps) {
  const isOnline = useNetwork();
  const [exams, setExams] = useState<any[]>([]);
  const [upcomingWebExams, setUpcomingWebExams] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotificationCenter, setShowNotificationCenter] = useState(false);
  const [activeToasts, setActiveToasts] = useState<AssessmentNotification[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  // Ticks every 10s so upcoming schedules auto-unlock on startTime and expired ones hide on endTime
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const autoUnlockedIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);
  const [syncProgress, setSyncProgress] = useState<SyncProgressUpdate | null>(null);
  const [activeTab, setActiveTab] = useState<"tests" | "assignments" | "history">("tests");
  const [historyFilter, setHistoryFilter] = useState<"ALL" | "TESTS" | "ASSIGNMENTS">("ALL");
  const [showExitModal, setShowExitModal] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  const triggerToast = (notif: AssessmentNotification) => {
    setActiveToasts((prev) => {
      const id = notif.id || `${notif.type}_${notif.examId}`;
      if (prev.some((t) => (t.id || `${t.type}_${t.examId}`) === id)) return prev;
      return [notif, ...prev];
    });

    // When the CBT window is minimized or unfocused, hand off to PC/Phone OS notifications
    void isAppMinimizedOrBackground().then((inBackground) => {
      if (inBackground) {
        void dispatchSystemNotification(notif);
      }
    });
  };

  const dismissToast = (id: string) => {
    setActiveToasts((prev) => prev.filter((t) => (t.id || `${t.type}_${t.examId}`) !== id));
  };

  const getFullLogoUrl = (url?: string) => resolvePortalAssetUrl(url);

  const loadDashboardData = async () => {
    try {
      const [localExams, subs, submittedIds, notifs, storedUpcoming] = await Promise.all([
        cbtDb.getOfflineExams(student.id, student.classId, student.classArmId),
        cbtDb.getSubmissions(student.id),
        cbtDb.getSubmittedExamIds(student.id),
        cbtDb.getNotifications(student.id),
        getUpcomingWebExams(student.id),
      ]);

      const submittedIdSet = new Set<string>([
        ...(subs as any[]).map((s: any) => String(s.examId || (s as any).exam_id || "").trim()).filter(Boolean),
        ...submittedIds.map((id: string) => String(id || "").trim()).filter(Boolean),
      ]);

      // Filter out any exam that has been submitted immediately at the source
      // AND ensure it has at least 1 verified question (absolute zero-question elimination)
      const unsubmittedExams = (localExams as any[]).filter(
        (e: any) => !submittedIdSet.has(String(e.id || "").trim()) && Number(e.questionCount || 0) > 0
      );

      setSubmissions(subs as any[]);
      setExams(unsubmittedExams);
      setUpcomingWebExams(
        storedUpcoming.filter((u: any) => !submittedIdSet.has(String(u?.id || "").trim()))
      );
      setNotifications(notifs as any[]);
    } catch (err) {
      console.error("[CBT] Error loading dashboard data:", err);
    }
  };

  const checkForUpdates = async (showProgress = false) => {
    if (showProgress) {
      setIsSyncing(true);
      setSyncProgress({
        stage: "connecting",
        percent: 10,
        message: "Initiating cloud sync...",
        totalExams: 0,
        completedExams: 0,
        totalQuestionsVerified: 0,
      });
    }

    try {
      if (isOnline) {
        // 1. Push any offline completed submissions to the server
        try {
          await SyncQueue.processQueue();
        } catch (qErr) {
          console.warn("[CBT] Queue flush error during sync:", qErr);
        }

        // 2. Check for assessment retake rejections and graded assessments
        await checkAssessmentUpdates(student.id, triggerToast);

        // 3. Download available exams with bundled questions and atomic verification
        const syncRes = await syncAvailableExams(student.id, (prog) => {
          if (showProgress) {
            setSyncProgress(prog);
          }
        });

        if (syncRes.failedExams && syncRes.failedExams.length > 0) {
          triggerToast({
            studentId: student.id,
            type: "INFO",
            title: "Sync Diagnostic Notice",
            message: `${syncRes.failedExams.length} assessment(s) skipped: ${syncRes.failedExams.map(f => f.title).join(", ")}. Tap 'Sync' again or check network.`,
          });
        }
      }

      // 4. Reload offline exams, submission history, and notifications atomically
      await loadDashboardData();
    } catch (e: any) {
      console.error("[CBT] Sync error:", e);
      if (showProgress) {
        setSyncProgress({
          stage: "error",
          percent: 0,
          message: e.message || "Sync encountered an error",
          totalExams: 0,
          completedExams: 0,
          totalQuestionsVerified: 0,
        });
      }
    } finally {
      if (showProgress) {
        setIsSyncing(false);
      }
    }
  };

  useEffect(() => {
    void requestSystemNotificationPermission();
    loadDashboardData();
    checkForUpdates(false);

    const handleOpenFromOsNotification = () => {
      setShowNotificationCenter(true);
    };
    window.addEventListener(CBT_OPEN_NOTIFICATION_CENTER_EVENT, handleOpenFromOsNotification);
    return () => {
      window.removeEventListener(CBT_OPEN_NOTIFICATION_CENTER_EVENT, handleOpenFromOsNotification);
    };
  }, []);

  // Poll assessment notifications (retakes & graded results) every 90s when app window is active
  useEffect(() => {
    if (!isOnline) return;
    const pollNotifications = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await checkAssessmentUpdates(student.id, triggerToast);
        if (res.resetsCount > 0 || res.newGradesCount > 0) {
          await loadDashboardData();
        }
      } catch (e) {
        console.warn("[CBT] Background notification poll error:", e);
      }
    };
    const interval = setInterval(pollNotifications, 90000);
    return () => clearInterval(interval);
  }, [isOnline, student.id]);

  const handleStartAssessment = async (examId: string) => {
    const targetExam = exams.find((e) => String(e.id).trim() === String(examId).trim());
    if (targetExam && (!targetExam.questionCount || Number(targetExam.questionCount) === 0)) {
      alert("This assessment has no questions configured or was not completely synced. Please tap 'Sync Assessments' to retrieve the full question package.");
      return;
    }

    if (targetExam && isExamWindowClosed(targetExam)) {
      alert("The scheduled window for this assessment has closed. It can no longer be taken.");
      setNowTick(Date.now());
      return;
    }

    if (targetExam && isExamNotStarted(targetExam)) {
      const startAt = targetExam.startAt ?? targetExam.startTime;
      alert(
        `This assessment has not started yet. Scheduled start: ${formatExamScheduleDate(startAt)}.`
      );
      setNowTick(Date.now());
      return;
    }

    // Request fullscreen synchronously within the click gesture so Web CBT enforces anti-cheat lock
    const rawType = (targetExam?.assessmentType || "CBT").toUpperCase().trim();
    const isCbpAssessment =
      rawType.endsWith("_CBP") ||
      rawType === "CBP" ||
      rawType.includes("PRACTICAL") ||
      rawType === "ASSIGNMENT" ||
      (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT") && !rawType.endsWith("_CBE"));
    if (!isCbpAssessment) {
      void enterExamFullscreen();
    }

    const submittedIds = await cbtDb.getSubmittedExamIds(student.id);
    const submittedIdSet = new Set([
      ...submittedIds.map((id: string) => String(id || "").trim()),
      ...submissions.map((s: any) => String(s.examId || (s as any).exam_id || "").trim()),
    ]);
    if (submittedIdSet.has(String(examId).trim())) {
      await exitExamFullscreen();
      alert("You have already submitted this assessment. Resitting is not permitted unless reset by your examiner.");
      await loadDashboardData();
      return;
    }
    onStartExam(examId);
  };

  const handleSync = async () => {
    if (!isOnline) return;
    await checkForUpdates(true);
  };

  const handleMarkNotificationRead = async (id: string) => {
    await cbtDb.markNotificationAsRead(id);
    const notifs = await cbtDb.getNotifications(student.id);
    setNotifications(notifs);
  };

  const handleMarkAllNotificationsRead = async () => {
    await cbtDb.markAllNotificationsAsRead(student.id);
    const notifs = await cbtDb.getNotifications(student.id);
    setNotifications(notifs);
  };

  const handleDeleteNotification = async (id: string) => {
    await cbtDb.deleteNotification(id);
    const notifs = await cbtDb.getNotifications(student.id);
    setNotifications(notifs);
  };

  const handleClearAllNotifications = async () => {
    await cbtDb.clearNotifications(student.id);
    const notifs = await cbtDb.getNotifications(student.id);
    setNotifications(notifs);
  };

  const handleRetakeFromNotification = async (examId: string) => {
    setShowNotificationCenter(false);
    const targetExam = exams.find((e) => String(e.id).trim() === String(examId).trim());
    if (targetExam) {
      if (isAssignmentType(targetExam.assessmentType)) {
        setActiveTab("assignments");
      } else {
        setActiveTab("tests");
      }
    }
    handleStartAssessment(examId);
  };

  const handleViewHistoryFromNotification = (examId?: string) => {
    setShowNotificationCenter(false);
    setActiveTab("history");
    if (examId) {
      const sub = submissions.find((s: any) => String(s.examId).trim() === String(examId).trim());
      if (sub && isAssignmentType(sub.assessmentType)) {
        setHistoryFilter("ASSIGNMENTS");
      } else if (sub) {
        setHistoryFilter("TESTS");
      }
    }
  };

  const handleTabChange = async (tab: "tests" | "assignments" | "history") => {
    setActiveTab(tab);
    await loadDashboardData();
  };

  const isAssignmentType = (type?: string | null) => {
    const t = (type || "CBT").toUpperCase();
    return t === "ASSIGNMENT" || t.startsWith("ASSIGNMENT");
  };

  // Partition assessments
  const testExams = useMemo(() => {
    return exams.filter((e) => !isAssignmentType(e.assessmentType));
  }, [exams]);

  const assignments = useMemo(() => {
    return exams.filter((e) => isAssignmentType(e.assessmentType));
  }, [exams]);

  // Set of submitted exam IDs to ensure instant, reactive card exclusion
  const submittedSet = useMemo(() => {
    const set = new Set<string>();
    for (const s of submissions) {
      const id = String(s.examId || (s as any).exam_id || "").trim();
      if (id) set.add(id);
    }
    return set;
  }, [submissions]);

  // Available tests/exams (unsubmitted, open now, not closed)
  const availableTestExams = useMemo(() => {
    return testExams.filter((exam) => {
      const examId = String(exam.id || "").trim();
      return (
        !submittedSet.has(examId) &&
        !isExamWindowClosed(exam, nowTick) &&
        !isExamNotStarted(exam, nowTick)
      );
    });
  }, [testExams, submittedSet, nowTick]);

  // Scheduled upcoming tests/exams (start time still in future)
  const upcomingTestExams = useMemo(() => {
    const localIds = new Set(testExams.map((e) => String(e.id || "").trim()));
    const combined = [
      ...testExams,
      ...upcomingWebExams
        .filter((e) => !isAssignmentType(e.assessmentType) && !localIds.has(String(e.id || "").trim()))
        .map((e) => ({ ...e, __upcomingMetaOnly: true })),
    ];
    return combined.filter((exam) => {
      const examId = String(exam.id || "").trim();
      return (
        !submittedSet.has(examId) &&
        !isExamWindowClosed(exam, nowTick) &&
        isExamNotStarted(exam, nowTick)
      );
    });
  }, [testExams, upcomingWebExams, submittedSet, nowTick]);

  // Available assignments (unsubmitted, open now, not closed)
  const availableAssignments = useMemo(() => {
    return assignments.filter((exam) => {
      const examId = String(exam.id || "").trim();
      return (
        !submittedSet.has(examId) &&
        !isExamWindowClosed(exam, nowTick) &&
        !isExamNotStarted(exam, nowTick)
      );
    });
  }, [assignments, submittedSet, nowTick]);

  // Scheduled upcoming assignments (start time still in future)
  const upcomingAssignments = useMemo(() => {
    const localIds = new Set(assignments.map((e) => String(e.id || "").trim()));
    const combined = [
      ...assignments,
      ...upcomingWebExams
        .filter((e) => isAssignmentType(e.assessmentType) && !localIds.has(String(e.id || "").trim()))
        .map((e) => ({ ...e, __upcomingMetaOnly: true })),
    ];
    return combined.filter((exam) => {
      const examId = String(exam.id || "").trim();
      return (
        !submittedSet.has(examId) &&
        !isExamWindowClosed(exam, nowTick) &&
        isExamNotStarted(exam, nowTick)
      );
    });
  }, [assignments, upcomingWebExams, submittedSet, nowTick]);

  // Auto-sync newly opened Web CBT assessments the moment their startAt arrives
  useEffect(() => {
    if (!isOnline || isSyncing || upcomingWebExams.length === 0) return;
    const newlyOpened = upcomingWebExams.filter((u) => {
      const id = String(u?.id || "").trim();
      if (!id || autoUnlockedIdsRef.current.has(id)) return false;
      return !isExamWindowClosed(u, nowTick) && !isExamNotStarted(u, nowTick);
    });
    if (newlyOpened.length > 0) {
      newlyOpened.forEach((u) => autoUnlockedIdsRef.current.add(String(u.id).trim()));
      void checkForUpdates(false);
    }
  }, [isOnline, isSyncing, upcomingWebExams, nowTick]);

  // Filtered submissions for History tab
  const filteredSubmissions = useMemo(() => {
    return submissions.filter((sub: any) => {
      const isAssignment = isAssignmentType(sub.assessmentType);
      if (historyFilter === "TESTS") return !isAssignment;
      if (historyFilter === "ASSIGNMENTS") return isAssignment;
      return true;
    });
  }, [submissions, historyFilter]);

  // Submission metrics
  const submissionStats = useMemo(() => {
    const total = submissions.length;
    const testCount = submissions.filter((s: any) => !isAssignmentType(s.assessmentType)).length;
    const assignmentCount = submissions.filter((s: any) => isAssignmentType(s.assessmentType)).length;

    // Gradable submissions (exclude CBP assessments that are awaiting manual teacher grading)
    const gradableSubmissions = submissions.filter((s: any) => {
      const raw = (s.assessmentType || "CBT").toUpperCase();
      const isCbe = raw.endsWith("_CBE") || raw === "CBE";
      const isCbp = !isCbe && (raw.endsWith("_CBP") || raw === "CBP" || raw.includes("PRACTICAL") || raw.includes("CBP"));
      if (isCbp) return false;
      if (isCbe) {
        // Only include in final grades when fully evaluated by examiner
        return s.status === "GRADED" && s.percentage !== null;
      }
      return true;
    });

    const gradableCount = gradableSubmissions.length;
    const avgScore = gradableCount > 0
      ? gradableSubmissions.reduce((acc: number, s: any) => {
        const raw = (s.assessmentType || "CBT").toUpperCase();
        const isCbe = raw.endsWith("_CBE") || raw === "CBE";
        if (isCbe && Number(s.cbtMaxScore) > 0) {
          return acc + Math.round(((Number(s.score) || 0) / Number(s.cbtMaxScore)) * 100);
        }
        return acc + (s.percentage ?? 0);
      }, 0) / gradableCount
      : null;

    const passCount = gradableSubmissions.filter((s: any) => {
      const raw = (s.assessmentType || "CBT").toUpperCase();
      const isCbe = raw.endsWith("_CBE") || raw === "CBE";
      if (isCbe && Number(s.cbtMaxScore) > 0) {
        return Math.round(((Number(s.score) || 0) / Number(s.cbtMaxScore)) * 100) >= 50;
      }
      return (s.percentage ?? 0) >= 50;
    }).length;
    const passRate = gradableCount > 0 ? (passCount / gradableCount) * 100 : null;

    return { total, testCount, assignmentCount, avgScore, passRate };
  }, [submissions]);

  const renderBadge = (assessmentType?: string) => {
    const raw = (assessmentType || "CBT").toUpperCase();
    const isAssignment = raw.startsWith("ASSIGNMENT");
    const cat = raw.endsWith("_CBP") || raw === "CBP" ? "CBP" : raw.endsWith("_CBE") || raw === "CBE" ? "CBE" : "CBT";

    if (isAssignment) {
      if (cat === "CBP") {
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 text-[10px] font-black uppercase tracking-wider">
            <FlaskConical className="h-3 w-3" /> Assignment • CBP Practical
          </span>
        );
      }
      if (cat === "CBE") {
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-black uppercase tracking-wider">
            <Layers className="h-3 w-3" /> Assignment • CBE Combined
          </span>
        );
      }
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase tracking-wider">
          <BookOpenCheck className="h-3 w-3" /> Assignment • CBT Objective
        </span>
      );
    }

    if (cat === "CBP") {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 text-[10px] font-black uppercase tracking-wider">
          <FlaskConical className="h-3 w-3" /> CBP • Practical Exam
        </span>
      );
    }
    if (cat === "CBE") {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-black uppercase tracking-wider">
          <Layers className="h-3 w-3" /> CBE • Combined Exam
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-black uppercase tracking-wider">
        <Monitor className="h-3 w-3" /> CBT • Objective Exam
      </span>
    );
  };

  return (
    <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
      {/* Top Bar — drag region */}
      <header
        data-tauri-drag-region
        className="h-16 sm:h-20 lg:h-24 bg-white border-b px-3 sm:px-6 lg:px-10 flex items-center justify-between shrink-0 gap-3 safe-area-pl safe-area-pr safe-area-pt"
      >
        <div className="flex items-center gap-2.5 sm:gap-4 lg:gap-5 min-w-0">
          {(() => {
            const candidateLogo = getFullLogoUrl(schoolLogoUrl);
            const showSchoolLogo = Boolean(candidateLogo && failedLogoSrc !== candidateLogo);
            return (
              <div className="h-10 w-10 sm:h-12 sm:w-12 lg:h-14 lg:w-14 bg-primary/5 rounded-xl sm:rounded-2xl flex items-center justify-center p-1.5 sm:p-2.5 lg:p-3 border border-primary/10 overflow-hidden shrink-0">
                <img
                  src={showSchoolLogo && candidateLogo ? candidateLogo : "./schmgt_logo.png"}
                  alt={showSchoolLogo ? `${student.schoolName} Logo` : "SchMgtPortal Logo"}
                  onError={() => {
                    if (candidateLogo && failedLogoSrc !== candidateLogo) {
                      setFailedLogoSrc(candidateLogo);
                    }
                  }}
                  className={`h-full w-full object-contain ${!showSchoolLogo ? "grayscale opacity-60" : ""}`}
                />
              </div>
            );
          })()}
          <div className="min-w-0">
            <h1 className="text-sm sm:text-lg lg:text-xl font-black text-primary leading-tight truncate">Assessment Hub</h1>
            <div className="flex items-center gap-2 sm:gap-3 mt-0.5 sm:mt-1">
              <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest truncate max-w-[120px] sm:max-w-[200px]">{student.schoolName}</p>
              <ConnectivityStatus />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 bg-slate-50 p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border border-slate-100">
            <div className="h-7 w-7 sm:h-9 sm:w-9 lg:h-10 lg:w-10 bg-white rounded-lg sm:rounded-xl shadow-xs flex items-center justify-center text-primary font-black uppercase text-xs">
              {student.name.charAt(0)}
            </div>
            <div className="pr-1 sm:pr-2 hidden sm:block">
              <p className="text-[11px] font-black text-primary leading-none uppercase truncate max-w-[110px]">{student.name}</p>
              <p className="text-[9px] font-bold text-slate-400 leading-none mt-1 truncate max-w-[110px]">{student.class}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            {/* Check for App Updates button (desktop/Android native only) */}
            {isTauriRuntime() && (
              <button
                onClick={triggerAppUpdateCheck}
                title="Check for App Updates"
                className="h-8 sm:h-10 px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center gap-1.5 text-indigo-600 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all shadow-xs text-[10px] sm:text-[11px] font-black uppercase tracking-wider"
              >
                <RefreshCw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden md:inline">Check Update</span>
              </button>
            )}

            {/* Notification Center button */}
            <button
              onClick={() => setShowNotificationCenter(true)}
              title="Notification Center"
              className="relative h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition-all shadow-xs"
            >
              <Bell className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[1rem] sm:h-5 sm:min-w-[1.25rem] px-1 rounded-full bg-red-500 text-white text-[9px] sm:text-[10px] font-black flex items-center justify-center shadow-xs animate-pulse ring-2 ring-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {/* Switch Student button */}
            <button
              onClick={() => setShowSignOutModal(true)}
              title="Sign Out"
              className="h-8 sm:h-10 px-2.5 sm:px-4 rounded-lg sm:rounded-xl bg-amber-50 border border-amber-100 flex items-center gap-1.5 sm:gap-2 text-amber-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 transition-all shadow-xs text-[10px] sm:text-[11px] font-black uppercase tracking-wider sm:tracking-widest"
            >
              <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden md:inline">Sign Out</span>
            </button>

            {/* Power-off / Return to Portal */}
            <button
              onClick={() => setShowExitModal(true)}
              title={isTauriRuntime() ? "Exit Application" : "Back to Web Portal"}
              className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-500 hover:bg-red-600 hover:text-white hover:border-red-600 transition-all shadow-xs"
            >
              <Power className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-3 sm:p-5 lg:p-8 xl:p-10 max-w-7xl mx-auto w-full space-y-4 sm:space-y-6 lg:space-y-8 overflow-y-auto safe-area-pl safe-area-pr safe-area-pb">
        {/* Dual Sub-Hub Tab Bar + Sync Button */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex gap-1 bg-white p-1 rounded-xl sm:rounded-2xl shadow-xs border border-slate-100 overflow-x-auto no-scrollbar max-w-full">
            {/* Sub-Hub 1: Test & Exam Hub */}
            <button
              onClick={() => handleTabChange("tests")}
              className={`h-8 sm:h-10 lg:h-11 px-2.5 sm:px-4 lg:px-6 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 ${activeTab === "tests"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                  : "text-slate-400 hover:text-indigo-600 hover:bg-slate-50"
                }`}
            >
              <Monitor className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="whitespace-nowrap">Test & Exam Hub</span>
              <span className={`px-1.5 py-0.2 sm:px-2 sm:py-0.5 rounded-full text-[9px] sm:text-[10px] ${activeTab === "tests" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}>
                {availableTestExams.length}
              </span>
            </button>

            {/* Sub-Hub 2: Assignment Hub */}
            <button
              onClick={() => handleTabChange("assignments")}
              className={`h-8 sm:h-10 lg:h-11 px-2.5 sm:px-4 lg:px-6 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 ${activeTab === "assignments"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "text-slate-400 hover:text-emerald-600 hover:bg-slate-50"
                }`}
            >
              <BookOpenCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="whitespace-nowrap">Assignment Hub</span>
              <span className={`px-1.5 py-0.2 sm:px-2 sm:py-0.5 rounded-full text-[9px] sm:text-[10px] ${activeTab === "assignments" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}>
                {availableAssignments.length}
              </span>
            </button>

            {/* Sub-Hub 3: Results History */}
            <button
              onClick={() => handleTabChange("history")}
              className={`h-8 sm:h-10 lg:h-11 px-2.5 sm:px-4 lg:px-6 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 ${activeTab === "history"
                  ? "bg-slate-900 text-white shadow-md"
                  : "text-slate-400 hover:text-slate-800 hover:bg-slate-50"
                }`}
            >
              <History className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="whitespace-nowrap">Submission History</span>
              <span className={`px-1.5 py-0.2 sm:px-2 sm:py-0.5 rounded-full text-[9px] sm:text-[10px] ${activeTab === "history" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}>
                {submissions.length}
              </span>
            </button>
          </div>

          <SyncProgressBar
            progress={syncProgress}
            isSyncing={isSyncing}
            isOnline={isOnline}
            onSync={handleSync}
            availableExamsCount={availableTestExams.length + availableAssignments.length}
            lastVerifiedCount={availableTestExams.length + availableAssignments.length}
          />
        </div>

        {/* ─── TAB 1: TEST & EXAM HUB ────────────────────────────────────────── */}
        {activeTab === "tests" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h2 className="text-xl font-black text-slate-800 tracking-tight">Test & Exam Hub</h2>
                <p className="text-xs text-slate-400 font-semibold mt-0.5">
                  Scheduled CBT, practical, and combined examinations.
                </p>
              </div>
              <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-xl">
                {availableTestExams.length} Available Examination{availableTestExams.length === 1 ? "" : "s"}
                {upcomingTestExams.length > 0 ? ` • ${upcomingTestExams.length} Scheduled` : ""}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-6">
              {(availableTestExams.length > 0 || upcomingTestExams.length > 0) ? (
                <>
                  {availableTestExams.map((exam) => (
                    <div
                      key={exam.id}
                      className="glass-card rounded-2xl sm:rounded-[2rem] overflow-hidden transition-all duration-300 hover:scale-[1.01] hover:shadow-xl border border-indigo-200/70 group"
                    >
                      <div className="p-4 sm:p-5 lg:p-7 space-y-3 sm:space-y-4 lg:space-y-5">
                        <div className="flex items-start justify-between gap-2">
                          <div className={`h-12 w-12 rounded-2xl flex items-center justify-center border transition-all duration-300 ${(exam.assessmentType || "CBT").toUpperCase() === "CBP"
                              ? "bg-violet-50 text-violet-600 border-violet-100 group-hover:bg-violet-600 group-hover:text-white"
                              : (exam.assessmentType || "CBT").toUpperCase() === "CBE"
                                ? "bg-teal-50 text-teal-600 border-teal-100 group-hover:bg-teal-600 group-hover:text-white"
                                : "bg-indigo-50 text-indigo-600 border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white"
                            }`}>
                            {(exam.assessmentType || "CBT").toUpperCase() === "CBP" ? (
                              <FlaskConical className="h-6 w-6" />
                            ) : (exam.assessmentType || "CBT").toUpperCase() === "CBE" ? (
                              <Layers className="h-6 w-6" />
                            ) : (
                              <Monitor className="h-6 w-6" />
                            )}
                          </div>
                          {renderBadge(exam.assessmentType)}
                        </div>

                        <div>
                          <h3 className="text-lg font-black text-slate-800 tracking-tight group-hover:text-indigo-600 transition-colors line-clamp-1">
                            {exam.title}
                          </h3>
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1 flex items-center gap-1">
                            <BookOpen className="h-3 w-3" />
                            {exam.subjectName}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2 py-4 border-y border-slate-100 text-center">
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Duration</p>
                            <p className="text-sm font-bold text-slate-700">{exam.duration ? `${exam.duration}m` : "Untimed"}</p>
                          </div>
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                              {(exam.assessmentType || "").toUpperCase() === "CBP" ? "Tasks" : "Questions"}
                            </p>
                            <p className="text-sm font-bold text-indigo-800 flex items-center justify-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                              <span>{exam.questionCount} {(exam.assessmentType || "").toUpperCase() === "CBP" ? "Tasks" : "Questions"}</span>
                            </p>
                          </div>
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Marks</p>
                            <p className="text-sm font-bold text-slate-700">{exam.totalScore} pts</p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleStartAssessment(exam.id)}
                          className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 active:scale-98"
                        >
                          Start Examination <Play className="h-3.5 w-3.5 fill-white" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {upcomingTestExams.map((exam) => {
                    const countdown = formatExamStartCountdown(exam, nowTick);
                    const startText = formatExamScheduleDate(exam.startAt ?? exam.startTime);
                    return (
                      <div
                        key={`upcoming-${exam.id}`}
                        className="glass-card rounded-2xl sm:rounded-[2rem] overflow-hidden border border-blue-200/80 bg-white/95 opacity-95"
                      >
                        <div className="p-4 sm:p-5 lg:p-7 space-y-3 sm:space-y-4 lg:space-y-5">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-black uppercase tracking-wider">
                              <Clock className="h-3 w-3" /> {countdown || "Scheduled"}
                            </span>
                            {renderBadge(exam.assessmentType)}
                          </div>

                          <div>
                            <h3 className="text-lg font-black text-slate-800 tracking-tight line-clamp-1">
                              {exam.title}
                            </h3>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1 flex items-center gap-1">
                              <BookOpen className="h-3 w-3" />
                              {exam.subjectName}
                            </p>
                            <p className="text-[11px] font-bold text-blue-700 mt-2">
                              Opens {startText}
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2 py-4 border-y border-slate-100 text-center">
                            <div className="space-y-0.5">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Duration</p>
                              <p className="text-sm font-bold text-slate-700">{exam.duration ? `${exam.duration}m` : "Untimed"}</p>
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                                {(exam.assessmentType || "").toUpperCase() === "CBP" ? "Tasks" : "Questions"}
                              </p>
                              <p className="text-sm font-bold text-slate-700">
                                {exam.questionCount}
                              </p>
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Marks</p>
                              <p className="text-sm font-bold text-slate-700">{exam.totalScore} pts</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled
                            className="w-full h-11 bg-slate-100 text-slate-500 border border-slate-200 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-not-allowed"
                          >
                            <Lock className="h-3.5 w-3.5" /> Not Yet Open
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              ) : (
                <div className="col-span-full h-80 border-2 border-dashed border-slate-200 rounded-[2.5rem] flex flex-col items-center justify-center text-center p-8 bg-white/50">
                  <div className="h-16 w-16 bg-indigo-50 text-indigo-500 rounded-2xl flex items-center justify-center mb-4">
                    <Monitor className="h-8 w-8" />
                  </div>
                  <h3 className="text-lg font-black text-slate-700 uppercase tracking-tight">No Exams Scheduled</h3>
                  <p className="text-slate-400 text-xs mt-1.5 max-w-sm">
                    No active examinations are currently assigned to your class. Tap &ldquo;Sync Assessments&rdquo; above to check for updates.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── TAB 2: ASSIGNMENT HUB ────────────────────────────────────────── */}
        {activeTab === "assignments" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h2 className="text-xl font-black text-slate-800 tracking-tight">Assignment Hub</h2>
                <p className="text-xs text-slate-400 font-semibold mt-0.5">
                  Coursework, homework briefs, and practical coursework tasks.
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                {availableAssignments.length} Available Assignment{availableAssignments.length === 1 ? "" : "s"}
                {upcomingAssignments.length > 0 ? ` • ${upcomingAssignments.length} Scheduled` : ""}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-6">
              {(availableAssignments.length > 0 || upcomingAssignments.length > 0) ? (
                <>
                  {availableAssignments.map((assignment) => (
                    <div
                      key={assignment.id}
                      className="glass-card rounded-2xl sm:rounded-[2rem] overflow-hidden transition-all duration-300 hover:scale-[1.01] hover:shadow-xl border border-emerald-200/70 group"
                    >
                      <div className="p-4 sm:p-5 lg:p-7 space-y-3 sm:space-y-4 lg:space-y-5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="h-12 w-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 border border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300">
                            <BookOpenCheck className="h-6 w-6" />
                          </div>
                          {renderBadge(assignment.assessmentType)}
                        </div>

                        <div>
                          <h3 className="text-lg font-black text-slate-800 tracking-tight group-hover:text-emerald-700 transition-colors line-clamp-1">
                            {assignment.title}
                          </h3>
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1 flex items-center gap-1">
                            <BookOpen className="h-3 w-3" />
                            {assignment.subjectName}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2 py-4 border-y border-slate-100 text-center">
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Timer</p>
                            <p className="text-sm font-bold text-slate-700">{assignment.duration ? `${assignment.duration}m` : "Untimed"}</p>
                          </div>
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                              {(assignment.assessmentType || "").toUpperCase().endsWith("CBP") || (assignment.assessmentType || "").toUpperCase() === "CBP" ? "Tasks" : "Questions"}
                            </p>
                            <p className="text-sm font-bold text-emerald-800 flex items-center justify-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                              <span>{assignment.questionCount} {(assignment.assessmentType || "").toUpperCase().endsWith("CBP") || (assignment.assessmentType || "").toUpperCase() === "CBP" ? "Tasks" : "Questions"}</span>
                            </p>
                          </div>
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Marks</p>
                            <p className="text-sm font-bold text-slate-700">{assignment.totalScore} pts</p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleStartAssessment(assignment.id)}
                          className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-98"
                        >
                          Start Assignment <BookOpenCheck className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {upcomingAssignments.map((assignment) => {
                    const countdown = formatExamStartCountdown(assignment, nowTick);
                    const startText = formatExamScheduleDate(assignment.startAt ?? assignment.startTime);
                    return (
                      <div
                        key={`upcoming-assn-${assignment.id}`}
                        className="glass-card rounded-2xl sm:rounded-[2rem] overflow-hidden border border-blue-200/80 bg-white/95 opacity-95"
                      >
                        <div className="p-4 sm:p-5 lg:p-7 space-y-3 sm:space-y-4 lg:space-y-5">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-black uppercase tracking-wider">
                              <Clock className="h-3 w-3" /> {countdown || "Scheduled"}
                            </span>
                            {renderBadge(assignment.assessmentType)}
                          </div>

                          <div>
                            <h3 className="text-lg font-black text-slate-800 tracking-tight line-clamp-1">
                              {assignment.title}
                            </h3>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1 flex items-center gap-1">
                              <BookOpen className="h-3 w-3" />
                              {assignment.subjectName}
                            </p>
                            <p className="text-[11px] font-bold text-blue-700 mt-2">
                              Opens {startText}
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2 py-4 border-y border-slate-100 text-center">
                            <div className="space-y-0.5">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Timer</p>
                              <p className="text-sm font-bold text-slate-700">{assignment.duration ? `${assignment.duration}m` : "Untimed"}</p>
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                                {(assignment.assessmentType || "").toUpperCase().endsWith("CBP") || (assignment.assessmentType || "").toUpperCase() === "CBP" ? "Tasks" : "Questions"}
                              </p>
                              <p className="text-sm font-bold text-slate-700">
                                {assignment.questionCount}
                              </p>
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Marks</p>
                              <p className="text-sm font-bold text-slate-700">{assignment.totalScore} pts</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled
                            className="w-full h-11 bg-slate-100 text-slate-500 border border-slate-200 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-not-allowed"
                          >
                            <Lock className="h-3.5 w-3.5" /> Not Yet Open
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              ) : (
                <div className="col-span-full h-80 border-2 border-dashed border-emerald-200 rounded-[2.5rem] flex flex-col items-center justify-center text-center p-8 bg-emerald-50/20">
                  <div className="h-16 w-16 bg-emerald-100/70 text-emerald-700 rounded-2xl flex items-center justify-center mb-4">
                    <BookOpenCheck className="h-8 w-8" />
                  </div>
                  <h3 className="text-lg font-black text-slate-700 uppercase tracking-tight">No Assignments Pending</h3>
                  <p className="text-slate-400 text-xs mt-1.5 max-w-sm">
                    You have no active coursework assignments to complete. Check back when your teachers issue new homework.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── TAB 3: SUBMISSION HISTORY & RESULTS ────────────────────────────── */}
        {activeTab === "history" && (
          <div className="space-y-6">
            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm">
                <div className="h-12 w-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <History className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Completed</p>
                  <p className="text-2xl font-black text-slate-900">{submissionStats.total}</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-indigo-100 p-4 flex items-center gap-4 shadow-sm">
                <div className="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <Monitor className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Exams Taken</p>
                  <p className="text-2xl font-black text-slate-900">{submissionStats.testCount}</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-emerald-100 p-4 flex items-center gap-4 shadow-sm">
                <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <BookOpenCheck className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Assignments</p>
                  <p className="text-2xl font-black text-slate-900">{submissionStats.assignmentCount}</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm">
                <div className="h-12 w-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Target className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Mean Average</p>
                  <p className="text-2xl font-black text-slate-900">
                    {submissionStats.avgScore !== null ? `${submissionStats.avgScore.toFixed(0)}%` : "N/A"}
                  </p>
                  {submissionStats.avgScore === null && (
                    <p className="text-[9px] font-bold text-violet-500">Manual review pending</p>
                  )}
                </div>
              </div>
            </div>

            {/* Sub-Filter Bar */}
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Filter className="h-3.5 w-3.5" /> Filter:
                </span>
                <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl">
                  {(["ALL", "TESTS", "ASSIGNMENTS"] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setHistoryFilter(filter)}
                      className={`px-3 py-1 text-xs font-black uppercase tracking-wider rounded-lg transition-all ${historyFilter === filter
                          ? "bg-slate-900 text-white shadow-sm"
                          : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                      {filter === "ALL" ? "All" : filter === "TESTS" ? "Tests & Exams" : "Assignments"}
                    </button>
                  ))}
                </div>
              </div>

              <span className="text-xs font-bold text-slate-400">
                Showing {filteredSubmissions.length} of {submissions.length} submission{submissions.length === 1 ? "" : "s"}
              </span>
            </div>

            {/* Submission Cards */}
            <div className="space-y-3">
              {filteredSubmissions.length > 0 ? (
                filteredSubmissions.map((sub: any) => {
                  const raw = (sub.assessmentType || "CBT").toUpperCase();
                  const isCbp = raw.endsWith("_CBP") || raw === "CBP";
                  const isCbe = raw.endsWith("_CBE") || raw === "CBE";
                  const subDate = sub.syncedAt || sub.submittedAt || sub.createdAt;
                  const formattedDate = subDate
                    ? new Date(subDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
                    : null;

                  if (isCbp) {
                    const isGraded = sub.score !== null && sub.score !== undefined && (sub.status === "GRADED" || sub.percentage !== null);
                    if (!isGraded) {
                      return (
                        <div
                          key={sub.id}
                          className="glass-card rounded-2xl p-5 flex items-center justify-between gap-6 border border-slate-200/80 hover:shadow-md transition-all"
                        >
                          <div className="flex items-center gap-4">
                            <div className="h-14 w-14 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 bg-violet-50 border-violet-200">
                              <FlaskConical className="h-6 w-6 text-violet-600" />
                              <span className="text-[7.5px] font-black uppercase tracking-wider text-violet-600 mt-0.5 leading-none">MANUAL</span>
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                {renderBadge(sub.assessmentType)}
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                                  {sub.subjectName}
                                </span>
                              </div>
                              <h3 className="font-black text-slate-800 text-base">{sub.examTitle || "Practical Assessment"}</h3>
                              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                Score: <strong className="text-violet-700 bg-violet-100/70 px-2 py-0.5 rounded-md font-bold">Awaiting Teacher Grading</strong>
                                <span className="text-slate-400 ml-1.5 font-medium">({sub.maxScore ?? 100} pts total)</span>
                                {formattedDate && (
                                  <span className="ml-3">• Submitted {formattedDate}</span>
                                )}
                              </p>
                            </div>
                          </div>

                          <span className="px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border bg-violet-50 border-violet-200 text-violet-700 flex items-center gap-1.5 shrink-0">
                            <Clock className="h-3 w-3 text-violet-500" /> Awaiting Teacher Grading
                          </span>
                        </div>
                      );
                    }

                    // Graded CBP Practical
                    const pct = sub.percentage != null
                      ? sub.percentage
                      : sub.maxScore > 0 ? Math.round(((sub.score ?? 0) / sub.maxScore) * 100) : 0;
                    const isPassing = pct >= 70;
                    const isAverage = pct >= 50 && pct < 70;
                    const gradeColor = isPassing ? "text-emerald-700" : isAverage ? "text-amber-700" : "text-rose-700";
                    const gradeBg = isPassing ? "bg-emerald-50 border-emerald-200" : isAverage ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200";
                    const gradeLabel = isPassing ? "PASS" : isAverage ? "AVERAGE" : "FAIL";

                    return (
                      <div
                        key={sub.id}
                        className="glass-card rounded-2xl p-5 flex items-center justify-between gap-6 border border-slate-200/80 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center gap-4">
                          <div className={`h-14 w-14 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 ${gradeBg}`}>
                            <span className={`text-base font-black ${gradeColor} leading-tight`}>{pct}%</span>
                            <span className="text-[7.5px] font-black uppercase tracking-wider text-slate-400 leading-none mt-0.5">PRACTICAL</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              {renderBadge(sub.assessmentType)}
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                                {sub.subjectName}
                              </span>
                            </div>
                            <h3 className="font-black text-slate-800 text-base">{sub.examTitle || "Practical Assessment"}</h3>
                            <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                              Practical Award: <strong className={gradeColor}>{sub.score ?? 0} / {sub.maxScore ?? 100} pts ({pct}%)</strong>
                              {formattedDate && (
                                <span className="ml-3">• Evaluated {formattedDate}</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <span className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${gradeBg} ${gradeColor} flex items-center gap-1.5 shrink-0`}>
                          <CheckCircle2 className="h-3 w-3" /> Graded ({gradeLabel})
                        </span>
                      </div>
                    );
                  }

                  if (isCbe) {
                    const cbtObtainable = Number(sub.cbtMaxScore) > 0 ? Number(sub.cbtMaxScore) : (Number(sub.maxScore) > 0 ? Math.round(Number(sub.maxScore) / 2) : 100);
                    const practicalObtainable = Number(sub.practicalMaxScore) > 0 ? Number(sub.practicalMaxScore) : Math.max(0, (Number(sub.maxScore) || 100) - cbtObtainable);
                    const isFullyGraded = sub.percentage !== null && sub.percentage !== undefined && sub.status === "GRADED";

                    if (isFullyGraded) {
                      // Final Combined Score
                      const combinedScore = sub.score ?? 0;
                      const combinedPct = sub.percentage ?? (sub.maxScore > 0 ? Math.round((combinedScore / sub.maxScore) * 100) : 0);
                      const isPassing = combinedPct >= 70;
                      const isAverage = combinedPct >= 50 && combinedPct < 70;
                      const gradeColor = isPassing ? "text-emerald-700" : isAverage ? "text-amber-700" : "text-rose-700";
                      const gradeBg = isPassing ? "bg-emerald-50 border-emerald-200" : isAverage ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200";
                      const gradeLabel = isPassing ? "PASS" : isAverage ? "AVERAGE" : "FAIL";

                      return (
                        <div
                          key={sub.id}
                          className="glass-card rounded-2xl p-5 flex items-center justify-between gap-6 border border-slate-200/80 hover:shadow-md transition-all"
                        >
                          <div className="flex items-center gap-4">
                            <div className={`h-14 w-14 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 ${gradeBg}`}>
                              <span className={`text-base font-black ${gradeColor} leading-tight`}>{combinedPct}%</span>
                              <span className="text-[7.5px] font-black uppercase tracking-wider text-slate-400 leading-none mt-0.5">COMBINED</span>
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                {renderBadge(sub.assessmentType)}
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                                  {sub.subjectName}
                                </span>
                              </div>
                              <h3 className="font-black text-slate-800 text-base">{sub.examTitle || "Combined Assessment"}</h3>
                              <p className="text-[11px] text-slate-400 font-medium mt-0.5 flex flex-wrap items-center gap-y-1">
                                <span>Total: <strong className={gradeColor}>{combinedScore} / {sub.maxScore ?? 100} pts ({combinedPct}%)</strong></span>
                                <span className="mx-2 text-slate-300">•</span>
                                <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                                  Practical Part Evaluated
                                </span>
                                {formattedDate && (
                                  <span className="ml-2">• Evaluated {formattedDate}</span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${gradeBg} ${gradeColor}`}>
                              COMBINED: {gradeLabel}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                              <CheckCircle2 className="h-2.5 w-2.5" /> Fully Graded
                            </span>
                          </div>
                        </div>
                      );
                    }

                    // CBE with practical pending
                    const cbtScoreVal = Number(sub.score) || 0;
                    const cbtPct = cbtObtainable > 0 ? Math.round((cbtScoreVal / cbtObtainable) * 100) : (sub.percentage ?? 0);
                    const isPassing = cbtPct >= 70;
                    const isAverage = cbtPct >= 50 && cbtPct < 70;
                    const gradeColor = isPassing ? "text-emerald-700" : isAverage ? "text-amber-700" : "text-rose-700";
                    const gradeBg = isPassing ? "bg-emerald-50 border-emerald-200" : isAverage ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200";
                    const gradeLabel = isPassing ? "PASS" : isAverage ? "AVERAGE" : "FAIL";

                    return (
                      <div
                        key={sub.id}
                        className="glass-card rounded-2xl p-5 flex items-center justify-between gap-6 border border-slate-200/80 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center gap-4">
                          <div className={`h-14 w-14 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 ${gradeBg}`}>
                            <span className={`text-base font-black ${gradeColor} leading-tight`}>{cbtPct}%</span>
                            <span className="text-[7.5px] font-black uppercase tracking-wider text-slate-400 leading-none mt-0.5">CBT PART</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              {renderBadge(sub.assessmentType)}
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                                {sub.subjectName}
                              </span>
                            </div>
                            <h3 className="font-black text-slate-800 text-base">{sub.examTitle || "Combined Assessment"}</h3>
                            <p className="text-[11px] text-slate-400 font-medium mt-0.5 flex flex-wrap items-center gap-y-1">
                              <span>CBT Part: <strong className={gradeColor}>{cbtScoreVal} / {cbtObtainable} pts ({cbtPct}%)</strong></span>
                              <span className="mx-2 text-slate-300">•</span>
                              <span className="text-violet-700 font-semibold bg-violet-50 px-2 py-0.5 rounded border border-violet-100 flex items-center gap-1">
                                <FlaskConical className="h-3 w-3 text-violet-500" />
                                Practical: Awaiting Teacher Grading{practicalObtainable > 0 ? ` (${practicalObtainable} pts)` : ""}
                              </span>
                              {formattedDate && (
                                <span className="ml-2">• Submitted {formattedDate}</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${gradeBg} ${gradeColor}`}>
                            CBT PART: {gradeLabel}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider bg-violet-50 text-violet-600 border border-violet-100 flex items-center gap-1">
                            <Clock className="h-2.5 w-2.5" /> Practical Pending
                          </span>
                        </div>
                      </div>
                    );
                  }

                  // Pure CBT
                  if (sub.score === null || sub.score === undefined) {
                    return (
                      <div
                        key={sub.id}
                        className="glass-card rounded-2xl p-5 flex items-center justify-between gap-6 border border-amber-200/80 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center gap-4">
                          <div className="h-14 w-14 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 bg-amber-50 border-amber-200">
                            <Clock className="h-5 w-5 text-amber-600" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              {renderBadge(sub.assessmentType)}
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                                {sub.subjectName}
                              </span>
                            </div>
                            <h3 className="font-black text-slate-800 text-base">{sub.examTitle || "Assessment"}</h3>
                            <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                              Saved in vault — awaiting cloud sync & grading
                              {formattedDate && <span className="ml-3 text-slate-400">• Submitted {formattedDate}</span>}
                            </p>
                          </div>
                        </div>

                        <span className="px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border bg-amber-50 border-amber-200 text-amber-700">
                          PENDING SYNC
                        </span>
                      </div>
                    );
                  }

                  const pct = sub.percentage ?? 0;
                  const isPassing = pct >= 70;
                  const isAverage = pct >= 50 && pct < 70;
                  const gradeColor = isPassing ? "text-emerald-700" : isAverage ? "text-amber-700" : "text-rose-700";
                  const gradeBg = isPassing ? "bg-emerald-50 border-emerald-200" : isAverage ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200";
                  const gradeLabel = isPassing ? "PASS" : isAverage ? "AVERAGE" : "FAIL";

                  return (
                    <div
                      key={sub.id}
                      className="glass-card rounded-2xl p-5 flex items-center justify-between gap-6 border border-slate-200/80 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`h-14 w-14 rounded-2xl flex flex-col items-center justify-center border-2 shrink-0 ${gradeBg}`}>
                          <span className={`text-xl font-black ${gradeColor}`}>{pct.toFixed(0)}%</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            {renderBadge(sub.assessmentType)}
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                              {sub.subjectName}
                            </span>
                          </div>
                          <h3 className="font-black text-slate-800 text-base">{sub.examTitle || "Assessment"}</h3>
                          <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                            Score: <strong className="text-slate-700">{sub.score ?? 0} / {sub.maxScore ?? "?"} pts</strong>
                            {formattedDate && (
                              <span className="ml-3">• Submitted {formattedDate}</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${gradeBg} ${gradeColor}`}>
                        {gradeLabel}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="bg-white rounded-3xl border border-slate-100 p-16 flex flex-col items-center text-center">
                  <div className="h-20 w-20 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mb-6">
                    <History className="h-10 w-10" />
                  </div>
                  <h3 className="text-xl font-black text-slate-800">No Submissions Recorded</h3>
                  <p className="text-slate-400 text-xs mt-1.5 max-w-sm">
                    {historyFilter !== "ALL"
                      ? "No records found matching the selected filter."
                      : "Your completed assessments and exam results will appear here once submitted."}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="h-16 border-t px-10 flex items-center justify-between text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] bg-white shrink-0">
        <span>{isTauriRuntime() ? "Standalone Build v2.0.6" : "Web CBT Player v2.0.6"}</span>
        <div className="flex gap-6">
          <span className="flex items-center gap-2">
            <div className="h-1.5 w-1.5 bg-emerald-500 rounded-full" /> {isTauriRuntime() ? "Local Vault Encrypted" : "Browser Offline Vault Active"}
          </span>
        </div>
      </footer>

      {/* Exit Modal — gracefully logs security event before closing */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl sm:rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[92dvh] sm:max-h-[90vh] my-auto animate-in zoom-in-95 duration-200">
            <div className="p-5 sm:p-6 text-center space-y-3 overflow-y-auto flex-1">
              <div className="mx-auto w-12 h-12 sm:w-14 sm:h-14 bg-red-50 rounded-2xl flex items-center justify-center border border-red-100 text-red-500 mb-2 sm:mb-3">
                <AlertTriangle className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-800">
                {isTauriRuntime() ? "Exit Application?" : "Return to Student Portal?"}
              </h3>
              <p className="text-xs sm:text-sm font-medium text-slate-500 leading-relaxed px-1">
                {isTauriRuntime()
                  ? "Are you sure you want to close the application? Any active exam syncs will be interrupted."
                  : "You will be returned to the SchMgtPortal web portal. Your offline browser vault will remain saved."}
              </p>
            </div>
            <div className="p-3 sm:p-4 bg-slate-50 border-t shrink-0 flex gap-2.5 sm:gap-3">
              <button
                onClick={() => setShowExitModal(false)}
                className="flex-1 h-10 sm:h-11 bg-white border border-slate-200 text-slate-600 text-xs font-black uppercase tracking-wider rounded-xl hover:border-slate-300 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await logSecurityEvent(student, "APP_CLOSED_DASHBOARD");
                  } finally {
                    await closeWindowOrReturn("/student/cbt").catch((err) => {
                      console.error(err);
                    });
                  }
                }}
                className="flex-1 h-10 sm:h-11 bg-red-600 text-white text-xs font-black uppercase tracking-wider rounded-xl hover:bg-red-700 transition-colors shadow-md shadow-red-200"
              >
                {isTauriRuntime() ? "Yes, Exit" : "Go to Portal"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign Out / Switch Student Modal — Responsive on Android & any screen */}
      {showSignOutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl sm:rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[92dvh] sm:max-h-[90vh] my-auto animate-in zoom-in-95 duration-200">
            <div className="p-5 sm:p-6 text-center space-y-3 overflow-y-auto flex-1">
              <div className="mx-auto w-12 h-12 sm:w-14 sm:h-14 bg-amber-50 rounded-2xl flex items-center justify-center border border-amber-100 text-amber-500 mb-2 sm:mb-3">
                <LogOut className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-800">Sign Out?</h3>
              <p className="text-xs sm:text-sm font-medium text-slate-500 leading-relaxed px-1">
                This will sign out <span className="font-black text-primary">{student.name}</span> and return to the login screen. The application will stay open for the next candidate.
              </p>
              {isOnline ? (
                <div className="mt-2 px-3.5 py-2.5 bg-emerald-50 border border-emerald-100 rounded-xl text-[11px] sm:text-xs font-bold text-emerald-700 text-left flex items-start gap-2">
                  <span className="text-sm leading-none shrink-0 text-emerald-600 font-black">✓</span>
                  <span className="leading-snug">Online — any pending submissions will sync automatically before sign-out.</span>
                </div>
              ) : (
                <div className="mt-2 px-3.5 py-2.5 bg-amber-50 border border-amber-100 rounded-xl text-[11px] sm:text-xs font-bold text-amber-700 text-left flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                  <span className="leading-snug">Offline — unsynced work is securely saved in local storage and will sync once connected.</span>
                </div>
              )}
            </div>
            <div className="p-3 sm:p-4 bg-slate-50 border-t shrink-0 flex gap-2.5 sm:gap-3">
              <button
                onClick={() => setShowSignOutModal(false)}
                className="flex-1 h-10 sm:h-11 bg-white border border-slate-200 text-slate-600 text-xs font-black uppercase tracking-wider rounded-xl hover:border-slate-300 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setShowSignOutModal(false);
                  onSignOut();
                }}
                className="flex-1 h-10 sm:h-11 bg-amber-500 text-white text-xs font-black uppercase tracking-wider rounded-xl hover:bg-amber-600 transition-colors shadow-md shadow-amber-200"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <NotificationToast
        toasts={activeToasts}
        onDismiss={dismissToast}
        onRetake={handleRetakeFromNotification}
        onViewHistory={handleViewHistoryFromNotification}
      />

      {/* Notification Center Slide-over Drawer */}
      <NotificationCenter
        isOpen={showNotificationCenter}
        onClose={() => setShowNotificationCenter(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onClearAll={handleClearAllNotifications}
        onMarkRead={handleMarkNotificationRead}
        onDelete={handleDeleteNotification}
        onRetake={handleRetakeFromNotification}
        onViewHistory={handleViewHistoryFromNotification}
      />
    </div>
  );
}
