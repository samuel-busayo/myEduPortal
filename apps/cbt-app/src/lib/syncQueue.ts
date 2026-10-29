import { fetch } from "@tauri-apps/plugin-http";
import { v4 as uuidv4 } from "uuid";
import { ENDPOINTS, PORTAL_BASE_URL } from "./config";
import { cbtDb } from "./db";

/**
 * Robust Sync Engine for the CBT standalone app.
 * Handles the background queueing, retries, and execution of exam submissions.
 */
export class SyncQueue {
  private static currentSyncPromise: Promise<void> | null = null;

  /**
   * Finalizes an exam locally and adds it to the persistent sync queue.
   * The score is saved locally immediately; server sync is triggered and awaited if online.
   */
  static async submitExam(
    examId: string,
    studentId: string,
    answers: any,
    startedAt: string,
    graded?: { score: number; maxScore: number; percentage: number | null; isCbe?: boolean },
    submissionMethod: "NORMAL" | "APP_EXIT" | "TIMEOUT" = "NORMAL",
    assessmentType?: string
  ): Promise<void> {
    const submissionId = uuidv4();

    await cbtDb.queueSubmission({
      id: submissionId,
      examId,
      studentId,
      answers,
      startedAt,
      submissionMethod,
      assessmentType: assessmentType || "CBT",
    });

    // Save local score immediately so history tab shows it right away
    if (graded) {
      const localPercentage = graded.isCbe ? null : (graded.percentage ?? null);
      await cbtDb.saveLocalScore(submissionId, graded.score, graded.maxScore, localPercentage);
    }

    // Fire cloud upload asynchronously in the background — DO NOT block the UI!
    // The student sees their grade and the "Back to Dashboard" button instantly,
    // while the offline engine pushes the submission reliably in the background.
    this.processQueue().catch((err) => {
      console.warn("[CBT SyncQueue] Background submit upload notice:", err);
    });
  }

  /**
   * Background runner that pushes pending submissions to the cloud whenever online.
   * Eliminates race conditions by awaiting any existing run and re-evaluating the queue.
   */
  static async processQueue(): Promise<void> {
    if (this.currentSyncPromise) {
      await this.currentSyncPromise;
      const remaining = (await cbtDb.getPendingSubmissions()) as any[];
      if (!remaining || remaining.length === 0) return;
    }
    if (!navigator.onLine) return;

    this.currentSyncPromise = (async () => {
      try {
        let pending = (await cbtDb.getPendingSubmissions()) as any[];

        while (pending && pending.length > 0 && navigator.onLine) {
          let syncedAny = false;
          for (const sub of pending) {
            const result = await this.uploadToCloud(sub);
            if (result.success) {
              await cbtDb.markAsSynced(sub.id, result.score, result.percentage);
              syncedAny = true;
            }
          }

          // Check if newly queued submissions arrived while syncing
          const nextPending = (await cbtDb.getPendingSubmissions()) as any[];
          if (!syncedAny || nextPending.length >= pending.length) {
            // Either failed or no progress made — break to avoid spinning
            break;
          }
          pending = nextPending;
        }
      } catch (e) {
        console.error("[CBT SyncQueue] Queue processing error:", e);
      } finally {
        this.currentSyncPromise = null;
      }
    })();

    return this.currentSyncPromise;
  }

  private static async uploadToCloud(submission: any): Promise<{ success: boolean; score?: number; percentage?: number }> {
    let parsedAnswers: any[] = [];
    try {
      parsedAnswers = JSON.parse(submission.answers_json);
    } catch (e) {
      console.error("[CBT SyncQueue] Failed to parse answers_json for submission:", submission.id, e);
      parsedAnswers = [];
    }

    const payload = JSON.stringify({
      submissionId: submission.id,
      examId: submission.examId,
      studentId: submission.studentId,
      answers: parsedAnswers,
      submittedAt: submission.createdAt,
      startedAt: submission.startedAt,
      submissionMethod: submission.submissionMethod,
    });

    const targetUrls = [
      ENDPOINTS.submissions,
      `${PORTAL_BASE_URL}/api/cbt/submissions`,
    ];

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      for (const url of targetUrls) {
        try {
          console.log(`[CBT SyncQueue] Attempting cloud upload (${attempt}/${maxAttempts}) to: ${url}`);
          const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            connectTimeout: 35000,
          } as any);

          if (response.status === 409) {
            console.log(`[CBT SyncQueue] Submission ${submission.id} was already accepted (idempotent 409)`);
            return { success: true };
          }

          if (response.status === 200 || response.status === 201) {
            const data = await response.json();
            console.log(`[CBT SyncQueue] Submission ${submission.id} successfully synced via ${url}:`, data);
            return { success: true, score: data.score, percentage: data.percentage };
          }

          const errText = await response.text().catch(() => "");
          console.warn(`[CBT SyncQueue] Upload to ${url} returned HTTP ${response.status}: ${errText}`);
        } catch (netErr: any) {
          console.warn(`[CBT SyncQueue] Network error connecting to ${url}:`, netErr?.message || netErr);
        }
      }

      if (attempt < maxAttempts) {
        await new Promise((res) => setTimeout(res, 2000 * attempt));
      }
    }

    return { success: false };
  }
}
