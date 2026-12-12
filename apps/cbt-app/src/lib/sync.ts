import { ENDPOINTS } from "./config";
import { cbtDb } from "./db";
import { kvGet, kvSet, runtimeFetch } from "./runtime";

export async function getUpcomingWebExams(studentId: string): Promise<any[]> {
  if (!studentId) return [];
  const list = await kvGet<any[]>(`upcomingExams:${studentId}`);
  return Array.isArray(list) ? list : [];
}

export interface SyncProgressUpdate {
  stage: "idle" | "connecting" | "fetching" | "bundling" | "verifying" | "completed" | "error";
  percent: number; // 0 - 100
  message: string;
  totalExams: number;
  completedExams: number;
  currentExamTitle?: string;
  totalQuestionsVerified: number;
}

/**
 * Orchestrates the synchronization between the Portal Cloud and the Standalone Engine.
 * Complete questions and practical tasks are bundled together and atomically committed.
 * Zero-question or incomplete assessments are strictly prevented from ever saving or rendering.
 */
type SyncResult = Awaited<ReturnType<typeof runSyncAvailableExams>>;

// Every caller (login auto-sync, dashboard auto-sync, manual "Sync" button) funnels through
// ONE queue. Previously these ran concurrently and could overwrite each other's SQLite writes,
// leaving a question with only some of its options.
let syncChain: Promise<unknown> = Promise.resolve();
let activeSync: { studentId: string; promise: Promise<SyncResult> } | null = null;
const progressListeners = new Set<(progress: SyncProgressUpdate) => void>();

export function syncAvailableExams(
  studentId: string,
  onProgress?: (progress: SyncProgressUpdate) => void
): Promise<SyncResult> {
  if (onProgress) progressListeners.add(onProgress);
  const detach = () => {
    if (onProgress) progressListeners.delete(onProgress);
  };

  // Same student already syncing: join the in-flight run instead of starting another one.
  if (activeSync && activeSync.studentId === studentId) {
    return activeSync.promise.finally(detach);
  }

  const promise: Promise<SyncResult> = syncChain
    .catch(() => undefined)
    .then(() =>
      runSyncAvailableExams(studentId, (progress) => {
        progressListeners.forEach((listener) => listener(progress));
      })
    )
    .finally(() => {
      if (activeSync?.promise === promise) activeSync = null;
      detach();
    });

  syncChain = promise;
  activeSync = { studentId, promise };
  return promise;
}

async function runSyncAvailableExams(
  studentId: string,
  onProgress?: (progress: SyncProgressUpdate) => void
): Promise<{
  success: boolean;
  count: number;
  totalQuestions: number;
  failedExams?: { title: string; reason: string }[];
  error?: string;
}> {
  let savedCount = 0;
  let totalQuestionsVerified = 0;
  const failedExams: { title: string; reason: string }[] = [];

  try {
    onProgress?.({
      stage: "connecting",
      percent: 10,
      message: "Connecting to Assessment Portal...",
      totalExams: 0,
      completedExams: 0,
      totalQuestionsVerified: 0,
    });

    const url = `${ENDPOINTS.exams}?studentId=${studentId}`;
    console.log(`[CBT] Syncing assessment bundle from: ${url}`);

    onProgress?.({
      stage: "fetching",
      percent: 25,
      message: "Downloading bundled assessment packages...",
      totalExams: 0,
      completedExams: 0,
      totalQuestionsVerified: 0,
    });

    const response = await runtimeFetch(url);
    console.log(`[CBT] Sync Response Status: ${response.status}`);

    if (!response.ok) throw new Error(`Server returned status ${response.status}`);

    const rawData: any = await response.json();
    const rawExams: any[] = Array.isArray(rawData) ? rawData : (Array.isArray(rawData?.exams) ? rawData.exams : []);
    const rawUpcoming: any[] = Array.isArray(rawData?.upcomingExams) ? rawData.upcomingExams : [];
    console.log(`[CBT] Sync received ${rawExams?.length || 0} open and ${rawUpcoming.length} upcoming assessment(s) for student ${studentId}`);

    await kvSet(`upcomingExams:${studentId}`, rawUpcoming).catch(() => { });

    // Reconcile unpublished exams: Purge any local unsubmitted assessments that are no longer published/active on server
    const publishedExamIds = [...rawExams, ...rawUpcoming].map((e: any) => String(e.id).trim());
    await cbtDb.reconcilePublishedExams(studentId, publishedExamIds);

    // Fetch submitted exam IDs so we NEVER download or save an exam the student has already taken
    const submittedIds = await cbtDb.getSubmittedExamIds(studentId);
    const submittedIdSet = new Set(submittedIds.map((id) => String(id).trim()));

    const candidateExams = rawExams.filter(
      (exam: any) => !submittedIdSet.has(String(exam.id).trim())
    );

    console.log(`[CBT] ${candidateExams.length} active unsubmitted assessment(s) to process.`);

    if (candidateExams.length === 0) {
      await cbtDb.cleanBrokenExams(studentId);
      onProgress?.({
        stage: "completed",
        percent: 100,
        message: "100% Synced • All assessments & questions up to date",
        totalExams: 0,
        completedExams: 0,
        totalQuestionsVerified: 0,
      });
      return { success: true, count: 0, totalQuestions: 0, failedExams: [] };
    }

    // Process each exam: questions are already bundled in the payload from server!
    for (let i = 0; i < candidateExams.length; i++) {
      const exam = candidateExams[i];
      let questions: any[] = [];

      // Check if complete questions are bundled in the response (default server behavior)
      if (exam.questions && Array.isArray(exam.questions) && exam.questions.length > 0) {
        questions = exam.questions;
        console.log(`[CBT] Using server bundled questions for "${exam.title}" (${questions.length} questions).`);
      } else {
        // Fallback for standalone endpoints
        try {
          const detailUrl = ENDPOINTS.examDetail(exam.id);
          console.log(`[CBT] Deep Syncing Exam: ${exam.title} from ${detailUrl}`);
          const detailRes = await runtimeFetch(detailUrl);
          if (detailRes.ok) {
            const fullData = await detailRes.json();
            if (fullData.questions && Array.isArray(fullData.questions)) {
              questions = fullData.questions;
            }
          }
        } catch (detailErr) {
          console.warn(`[CBT] Fallback fetch failed for exam ${exam.id}:`, detailErr);
        }
      }

      // STRICT VALIDATION: If an assessment has 0 questions or failed to fetch,
      // record the diagnostic failure reason and continue with other exams
      if (!questions || questions.length === 0) {
        console.warn(`[CBT] ⚠️ REJECTING exam "${exam.title}" (${exam.id}) — received 0 questions.`);
        failedExams.push({
          title: exam.title || "Untitled Assessment",
          reason: "0 questions received from portal",
        });
        continue;
      }

      const progressPercent = Math.min(92, Math.round(30 + ((i + 1) / candidateExams.length) * 60));
      const qLabel = exam.assessmentType === "CBP" ? "tasks" : "questions";

      onProgress?.({
        stage: "bundling",
        percent: progressPercent,
        message: `Bundling ${exam.title} (${questions.length}/${questions.length} ${qLabel} intact)...`,
        totalExams: candidateExams.length,
        completedExams: i,
        currentExamTitle: exam.title,
        totalQuestionsVerified,
      });

      // Commit to local SQLite vault with verification
      try {
        const saveRes = await cbtDb.saveExam(exam, questions, studentId);
        savedCount++;
        totalQuestionsVerified += questions.length;
        if (saveRes?.skipped && saveRes?.activeSession) {
          console.log(`[CBT] Assessment "${exam.title}" active candidate session preserved.`);
        }
      } catch (examSaveErr: any) {
        console.error(`[CBT] Error saving assessment "${exam.title}":`, examSaveErr);
        failedExams.push({
          title: exam.title || "Untitled Assessment",
          reason: examSaveErr?.message || "Storage verification failed",
        });
      }
    }

    if (candidateExams.length > 0 && savedCount === 0) {
      const reasons = failedExams.map(f => `"${f.title}": ${f.reason}`).join("; ");
      throw new Error(`Unable to save assessments to local vault (${reasons || "verification failed"}).`);
    }

    // Verifying phase
    onProgress?.({
      stage: "verifying",
      percent: 96,
      message: "Verifying local assessment vault & question integrity...",
      totalExams: candidateExams.length,
      completedExams: savedCount,
      totalQuestionsVerified,
    });

    // Clean up any legacy orphan/0-question records from SQLite
    await cbtDb.cleanBrokenExams(studentId);

    const hasFailures = failedExams.length > 0;
    const completionMsg = hasFailures
      ? `Synced ${savedCount}/${candidateExams.length} assessments (${failedExams.length} failed: ${failedExams.map(f => f.title).join(", ")})`
      : `100% Synced • ${savedCount} Assessment(s) with ${totalQuestionsVerified} Questions 100% Verified Intact!`;

    onProgress?.({
      stage: "completed",
      percent: 100,
      message: completionMsg,
      totalExams: candidateExams.length,
      completedExams: savedCount,
      totalQuestionsVerified,
    });

    console.log(`[CBT] Sync completed: ${savedCount}/${candidateExams.length} saved (${failedExams.length} failed).`);
    return {
      success: true,
      count: savedCount,
      totalQuestions: totalQuestionsVerified,
      failedExams,
    };
  } catch (error: any) {
    console.error("[CBT] Sync Error:", error);
    onProgress?.({
      stage: "error",
      percent: 0,
      message: `Sync interrupted: ${error.message || "Network timeout"}. Existing verified questions preserved.`,
      totalExams: 0,
      completedExams: 0,
      totalQuestionsVerified: 0,
    });
    return { success: false, count: 0, totalQuestions: 0, failedExams, error: error.message };
  }
}

/**
 * Pulls the student's already-submitted exam history from the server and
 * imports it into the local SQLite DB. Called during the sign-in sync phase
 * so the Submission History tab is populated even for first-time logins on
 * a new machine.
 */
export async function syncStudentHistory(studentId: string): Promise<void> {
  try {
    const url = ENDPOINTS.studentHistory(studentId);
    console.log(`[CBT] Fetching submission history from: ${url}`);
    const response = await runtimeFetch(url);
    if (!response.ok) {
      console.warn(`[CBT] History sync returned ${response.status} — skipping.`);
      return;
    }
    const submissions: any[] = await response.json();
    console.log(`[CBT] History sync: ${submissions.length} submission(s) from server.`);
    await cbtDb.importSubmissions(submissions);
  } catch (e) {
    // Non-fatal — history will populate on next successful sync
    console.warn("[CBT] syncStudentHistory failed:", e);
  }
}

export interface AssessmentNotification {
  id?: string;
  studentId: string;
  type: "RETAKE_RESET" | "GRADED" | "INFO";
  examId?: string | null;
  title: string;
  message: string;
  reason?: string | null;
  score?: number | null;
  maxScore?: number | null;
  percentage?: number | null;
  createdAt?: string;
  metadata?: any;
}

/**
 * Checks for examiner retake rejections and graded assessments.
 * Automatically saves new notifications to SQLite and triggers the toast callback.
 */
export async function checkAssessmentUpdates(
  studentId: string,
  onNotifyToast?: (notification: AssessmentNotification) => void
): Promise<{ resetsCount: number; newGradesCount: number; newNotifications: AssessmentNotification[] }> {
  const result = {
    resetsCount: 0,
    newGradesCount: 0,
    newNotifications: [] as AssessmentNotification[],
  };

  try {
    // 1. Check for resets / retake rejections (ONLY for submissions previously synced to the cloud)
    const submittedIds = await cbtDb.getSyncedExamIds(studentId);
    if (submittedIds.length > 0) {
      try {
        const resetUrl = ENDPOINTS.resets(studentId);
        const resetRes = await runtimeFetch(resetUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ submittedExamIds: submittedIds }),
        });

        if (resetRes.ok) {
          const { resetExamIds, rejectedExams } = await resetRes.json();
          if (Array.isArray(resetExamIds) && resetExamIds.length > 0) {
            for (const examId of resetExamIds) {
              await cbtDb.clearSubmission(examId, studentId);
            }

            const rejectedList = Array.isArray(rejectedExams) && rejectedExams.length > 0
              ? rejectedExams
              : resetExamIds.map((id: string) => ({ examId: id }));

            for (const item of rejectedList) {
              const examId = item.examId;
              const title = item.examTitle || "Assessment";
              const subject = item.subjectName || "Subject";
              const reason = item.reason || "Examiner has reset your assessment attempt. You can now retake this assessment.";

              const notifData: AssessmentNotification = {
                studentId,
                type: "RETAKE_RESET",
                examId,
                title: `Retake Required: ${title}`,
                message: `${title} (${subject}) was reset by examiner: "${reason}". Please retake your assessment.`,
                reason,
                metadata: item,
              };

              const addedId = await cbtDb.addNotification(notifData);
              if (addedId) {
                result.resetsCount++;
                result.newNotifications.push({ ...notifData, id: addedId });
                if (onNotifyToast) {
                  onNotifyToast({ ...notifData, id: addedId });
                }
              }
            }
          }
        }
      } catch (resetErr) {
        console.warn("[CBT] Reset check error:", resetErr);
      }
    }

    // 2. Check for graded assessments from student history
    try {
      const historyUrl = ENDPOINTS.studentHistory(studentId);
      const histRes = await runtimeFetch(historyUrl);
      if (histRes.ok) {
        const submissions: any[] = await histRes.json();
        if (Array.isArray(submissions) && submissions.length > 0) {
          await cbtDb.importSubmissions(submissions);

          for (const sub of submissions) {
            if (sub.score !== null && sub.score !== undefined) {
              const notifData: AssessmentNotification = {
                studentId,
                type: "GRADED",
                examId: sub.examId,
                title: `Assessment Graded: ${sub.examTitle}`,
                message: `${sub.examTitle} (${sub.subjectName}) has been graded! Final Score: ${sub.score} / ${sub.maxScore ?? 100} (${sub.percentage ?? 0}%)`,
                score: sub.score,
                maxScore: sub.maxScore,
                percentage: sub.percentage,
                metadata: sub,
              };

              const addedId = await cbtDb.addNotification(notifData);
              if (addedId) {
                result.newGradesCount++;
                result.newNotifications.push({ ...notifData, id: addedId });
                if (onNotifyToast) {
                  onNotifyToast({ ...notifData, id: addedId });
                }
              }
            }
          }
        }
      }
    } catch (histErr) {
      console.warn("[CBT] History notification check error:", histErr);
    }
  } catch (err) {
    console.warn("[CBT] checkAssessmentUpdates error:", err);
  }

  return result;
}

