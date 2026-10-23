import { fetch } from "@tauri-apps/plugin-http";
import { ENDPOINTS } from "./config";
import { cbtDb } from "./db";

/**
 * Orchestrates the synchronization between the Portal Cloud and the Standalone Engine.
 */
export async function syncAvailableExams(studentId: string): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    const url = `${ENDPOINTS.exams}?studentId=${studentId}`;
    console.log(`[CBT] Syncing from: ${url}`);

    const response = await fetch(url);
    console.log(`[CBT] Sync Response Status: ${response.status}`);

    if (!response.ok) throw new Error(`Server returned ${response.status}`);

    const exams = await response.json();
    console.log(`[CBT] Sync found ${exams.length} exams for student ${studentId}`);

    // ── Targeted cache wipe ─────────────────────────────────────────────────
    // Delete ONLY this student's previously cached exams before re-downloading.
    // We no longer wipe the ENTIRE table because that caused a race condition:
    //   1. Student A logs out → their clear runs → deletes all exams
    //   2. Student B logs in → their sync starts → saves exams to DB
    //   3. RACE: if Student A's clear ran AFTER Student B's save, B's exams vanish
    //
    // By tagging each exam with studentId, each student owns their own rows.
    // Student B's login-sync deletes Student B's old rows, then re-adds fresh ones.
    // Student A's logout-clear deletes Student A's rows — they never overlap.
    const db = await (await import("./db")).cbtDb.getDb();
    await db.execute(
      "DELETE FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId IN (SELECT id FROM exams WHERE studentId = ?))",
      [studentId]
    );
    await db.execute(
      "DELETE FROM questions WHERE examId IN (SELECT id FROM exams WHERE studentId = ?)",
      [studentId]
    );
    await db.execute("DELETE FROM exams WHERE studentId = ?", [studentId]);
    console.log(`[CBT] Cleared old exam cache for student ${studentId} — ready for fresh download.`);
    // ────────────────────────────────────────────────────────────────────────

    let savedCount = 0;

    // Fetch submitted exam IDs so we NEVER download or save an exam the student has already taken
    const submittedIds = await cbtDb.getSubmittedExamIds(studentId);
    const submittedIdSet = new Set(submittedIds.map((id) => String(id).trim()));

    // Deep sync each exam (fetch full question sets)
    for (const exam of exams) {
        if (submittedIdSet.has(String(exam.id).trim())) {
            console.log(`[CBT] Skipping exam "${exam.title}" (${exam.id}) — student has already submitted this assessment.`);
            continue;
        }

        try {
            const detailUrl = ENDPOINTS.examDetail(exam.id);
            console.log(`[CBT] Deep Syncing Exam: ${exam.title} from ${detailUrl}`);

            const detailRes = await fetch(detailUrl);

            if (detailRes.ok) {
                const fullData = await detailRes.json();

                // Validate question data before saving — a partial response (e.g. timeout
                // mid-stream) can return 0 questions, which would wipe all locally-stored
                // questions for this exam.
                if (!fullData.questions || fullData.questions.length === 0) {
                    console.warn(`[CBT] Skipping exam "${exam.title}" — server returned 0 questions. Will retry on next sync.`);
                    continue;
                }

                console.log(`[CBT] Saving Exam Data: ${exam.title} (${fullData.questions.length} questions)`);
                // CRITICAL: Pass studentId so the exam row is tagged to this student only.
                // This is the primary isolation guarantee — prevents cross-student exam leakage.
                await cbtDb.saveExam(fullData.exam, fullData.questions, studentId);
                savedCount++;
            } else {
                console.warn(`[CBT] Failed to fetch exam details for ${exam.id}: ${detailRes.status}`);
            }
        } catch (examErr) {
            // Log the error but continue syncing remaining exams
            console.error(`[CBT] Error syncing exam ${exam.id}:`, examErr);
        }
    }

    return { success: true, count: savedCount };
  } catch (error: any) {
    console.error("Sync Error:", error);
    return { success: false, count: 0, error: error.message };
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
    const response = await fetch(url);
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
    // 1. Check for resets / retake rejections
    const submittedIds = await cbtDb.getSubmittedExamIds(studentId);
    if (submittedIds.length > 0) {
      try {
        const resetUrl = `${ENDPOINTS.submissions.replace(/\/submissions$/, "")}/resets/${studentId}`;
        const resetRes = await fetch(resetUrl, {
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
      const histRes = await fetch(historyUrl);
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

