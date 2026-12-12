import { describe, it, expect, beforeEach } from "vitest";
import { WebVaultDatabase } from "./webVaultDb";
import {
  formatExamStartCountdown,
  getOptionDisplayLetter,
  isExamNotStarted,
  isExamWindowClosed,
} from "./examHelpers";
import { detectIosSafari, isStandalonePwa } from "./pwa";
import {
  extractWebSubdomainFromHost,
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  isSameOriginRequestUrl,
  isTauriRuntime,
  isWebManualSignout,
  kvDelete,
  kvGet,
  kvSet,
  setWebManualSignout,
} from "./runtime";

describe("cbt-app web runtime shims", () => {
  it("detects non-Tauri runtime cleanly in standard browser/test environment", () => {
    expect(isTauriRuntime()).toBe(false);
  });

  it("persists and removes KV settings with memory/localStorage fallback", async () => {
    await kvSet("schoolConfig", { subdomain: "demo", name: "Demo School" });
    expect(await kvGet("schoolConfig")).toEqual({
      subdomain: "demo",
      name: "Demo School",
    });
    await kvDelete("schoolConfig");
    expect(await kvGet("schoolConfig")).toBeNull();
  });

  it("tracks manual sign-out flag so Web SSO does not trap user on sign-out", () => {
    setWebManualSignout(true);
    expect(isWebManualSignout()).toBe(true);
    setWebManualSignout(false);
    expect(isWebManualSignout()).toBe(false);
  });

  it("distinguishes same-origin relative API paths cleanly", () => {
    expect(isSameOriginRequestUrl("/api/cbt/web/exams")).toBe(true);
    expect(isSameOriginRequestUrl("//malicious.example.com/hook")).toBe(false);
    expect(isSameOriginRequestUrl("https://bucket.supabase.co/storage/v1/object/sign/abc")).toBe(false);
  });

  it("extracts tenant school subdomains cleanly across portal hosts", () => {
    expect(extractWebSubdomainFromHost("itgen.schmgtportal.com")).toBe("itgen");
    expect(extractWebSubdomainFromHost("royal-academy.schmgtportal.vercel.app")).toBe("royal-academy");
    expect(extractWebSubdomainFromHost("demo.localhost:3000")).toBe("demo");
    expect(extractWebSubdomainFromHost("schmgtportal.com")).toBe("");
    expect(extractWebSubdomainFromHost("www.schmgtportal.com")).toBe("");
    expect(extractWebSubdomainFromHost("localhost:3000")).toBe("");
  });

  it("maps shuffled option positions to sequential alphabetical letters", () => {
    expect(getOptionDisplayLetter(0)).toBe("A");
    expect(getOptionDisplayLetter(1)).toBe("B");
    expect(getOptionDisplayLetter(2)).toBe("C");
    expect(getOptionDisplayLetter(3)).toBe("D");
    expect(getOptionDisplayLetter(25)).toBe("Z");
    expect(getOptionDisplayLetter(26)).toBe("AA");
    expect(getOptionDisplayLetter(-1)).toBe("");
  });

  it("preserves remembered login details when active web session auth is cleared", async () => {
    await kvSet("savedCredentials:itgen", {
      admissionNumber: "ADM-001",
      pin: "123456",
      rememberMe: true,
    });
    await kvSet("student", { id: "stu-1", name: "Ada Obi" });
    await kvSet("token", "jwt-token");

    await kvDelete("student");
    await kvDelete("token");

    expect(await kvGet("student")).toBeNull();
    expect(await kvGet("token")).toBeNull();
    expect(await kvGet("savedCredentials:itgen")).toEqual({
      admissionNumber: "ADM-001",
      pin: "123456",
      rememberMe: true,
    });
    await kvDelete("savedCredentials:itgen");
  });
});

describe("WebVaultDatabase", () => {
  let db: WebVaultDatabase;

  beforeEach(() => {
    db = new WebVaultDatabase();
  });

  const sampleExam = {
    id: "exam-1",
    title: "Midterm Mathematics CBT",
    subjectName: "Mathematics",
    subjectId: "subj-math",
    duration: 45,
    totalScore: 40,
    startAt: new Date(Date.now() - 3600_000).toISOString(),
    endAt: new Date(Date.now() + 3600_000).toISOString(),
    classId: "cls-1",
    classArmId: null,
    targetArmIds: [],
    assessmentType: "CBT",
    status: "PUBLISHED",
  };

  const sampleQuestions = [
    {
      id: "q1",
      body: "2 + 2 = ?",
      orderIndex: 1,
      scoreValue: 20,
      questionType: "MCQ",
      options: [
        { id: "o1", label: "A", body: "3" },
        { id: "o2", label: "B", body: "4" },
      ],
    },
    {
      id: "q2",
      body: "5 + 5 = ?",
      orderIndex: 2,
      scoreValue: 20,
      questionType: "MCQ",
      options: [
        { id: "o3", label: "A", body: "10" },
        { id: "o4", label: "B", body: "12" },
      ],
    },
  ];

  it("saves exams, isolates by student, and purges closed/broken papers", async () => {
    const saveRes = await db.saveExam(sampleExam, sampleQuestions, "stu-1");
    expect(saveRes).toEqual({ skipped: false, savedCount: 2 });

    const offline = await db.getOfflineExams("stu-1", "cls-1", "arm-a");
    expect(offline).toHaveLength(1);
    expect(offline[0].questionCount).toBe(2);

    // Student 2 should not see Student 1's exam
    expect(await db.getOfflineExams("stu-2", "cls-1", "arm-a")).toHaveLength(0);

    // Closed window exam is excluded automatically
    await db.saveExam(
      {
        ...sampleExam,
        id: "exam-closed",
        endAt: new Date(Date.now() - 60_000).toISOString(),
      },
      sampleQuestions.map((q) => ({
        ...q,
        id: `${q.id}-closed`,
        options: q.options.map((o) => ({ ...o, id: `${o.id}-closed` })),
      })),
      "stu-1"
    );
    const activeOnly = await db.getOfflineExams("stu-1", "cls-1", "arm-a");
    expect(activeOnly.map((e) => e.id)).toEqual(["exam-1"]);
  });

  it("persists draft MCQ/practical answers and preserves active session during re-sync", async () => {
    await db.saveExam(sampleExam, sampleQuestions, "stu-1");
    await db.saveMcqAnswer("stu-1", "exam-1", "q1", "o2");
    await db.updateExamSession("stu-1", "exam-1", 1, 1200, 0);

    const saved = await db.getSavedAnswers("stu-1", "exam-1");
    expect(saved).toHaveLength(1);
    expect(saved[0].selectedOptionId).toBe("o2");

    // Re-sync while active session exists should preserve candidate session
    const resync = await db.saveExam(sampleExam, sampleQuestions, "stu-1");
    expect(resync).toEqual({ skipped: true, activeSession: true });
  });

  it("queues submissions, removes exam card immediately, and protects pending_sync on clearSubmission", async () => {
    await db.saveExam(sampleExam, sampleQuestions, "stu-1");
    await db.queueSubmission({
      id: "sub-1",
      examId: "exam-1",
      studentId: "stu-1",
      answers: [{ questionId: "q1", selectedOptionId: "o2" }],
      startedAt: new Date().toISOString(),
      assessmentType: "CBT",
    });

    // Available exam paper is immediately removed so student cannot re-sit
    expect(await db.getOfflineExams("stu-1", "cls-1", null)).toHaveLength(0);
    expect(await db.getPendingSubmissions()).toHaveLength(1);

    // Resets never wipe an un-synced pending_sync submission
    await db.clearSubmission("exam-1", "stu-1");
    expect(await db.getPendingSubmissions()).toHaveLength(1);

    await db.markAsSynced("sub-1", 40, 100);
    expect(await db.getPendingSubmissions()).toHaveLength(0);
    expect(await db.getSyncedExamIds("stu-1")).toEqual(["exam-1"]);

    // Once synced, an examiner reset clears the submission so retake is unlocked
    await db.clearSubmission("exam-1", "stu-1");
    expect(await db.getSubmittedExamIds("stu-1")).toHaveLength(0);
  });

  it("deduplicates retake/grade notifications cleanly", async () => {
    const id1 = await db.addNotification({
      studentId: "stu-1",
      type: "RETAKE_RESET",
      examId: "exam-1",
      title: "Retake Required",
      message: "Attempt reset",
      reason: "Connection drop",
    });
    const dupId = await db.addNotification({
      studentId: "stu-1",
      type: "RETAKE_RESET",
      examId: "exam-1",
      title: "Retake Required",
      message: "Attempt reset",
      reason: "Connection drop",
    });
    expect(id1).toBeTruthy();
    expect(dupId).toBeNull();
    expect(await db.getNotifications("stu-1")).toHaveLength(1);
  });

  it("enforces startAt and endAt exam availability windows accurately", () => {
    const now = new Date("2026-12-12T10:00:00Z").getTime();

    const upcoming = {
      startAt: "2026-12-12T10:45:00Z",
      endAt: "2026-12-12T12:00:00Z",
    };
    expect(isExamNotStarted(upcoming, now)).toBe(true);
    expect(isExamWindowClosed(upcoming, now)).toBe(false);
    expect(formatExamStartCountdown(upcoming, now)).toBe("Opens in 45m");

    const liveNow = {
      startTime: "2026-12-12T09:30:00Z",
      endTime: "2026-12-12T11:00:00Z",
    };
    expect(isExamNotStarted(liveNow, now)).toBe(false);
    expect(isExamWindowClosed(liveNow, now)).toBe(false);
    expect(formatExamStartCountdown(liveNow, now)).toBeNull();

    const expired = {
      startAt: "2026-12-12T07:00:00Z",
      endAt: "2026-12-12T09:00:00Z",
    };
    expect(isExamNotStarted(expired, now)).toBe(false);
    expect(isExamWindowClosed(expired, now)).toBe(true);
    expect(formatExamStartCountdown(expired, now)).toBeNull();
  });

  it("handles browser fullscreen guards safely in headless/test runtime", () => {
    expect(isBrowserFullscreenSupported()).toBe(false);
    expect(isBrowserFullscreenActive()).toBe(false);
  });

  it("detects iOS Safari and non-standalone test state accurately for PWA install prompt", () => {
    const iosSafariUa =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    const iosChromeUa =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.0.0 Mobile/15E148 Safari/604.1";
    const androidChromeUa =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36";

    expect(detectIosSafari(iosSafariUa, 5)).toBe(true);
    expect(detectIosSafari(iosChromeUa, 5)).toBe(false);
    expect(detectIosSafari(androidChromeUa, 5)).toBe(false);
    expect(isStandalonePwa()).toBe(false);
  });
});
