import { fetch } from "@tauri-apps/plugin-http";
import { v4 as uuidv4 } from "uuid";
import { ENDPOINTS } from "./config";
import { cbtDb } from "./db";

/**
 * Robust Sync Engine for the CBT standalone app.
 * Handles the background queueing and execution of exam submissions.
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

    // Attempt immediate cloud upload so server has record before student returns to dashboard
    try {
      await this.processQueue();
    } catch (err) {
      console.warn("[CBT] Immediate submit sync deferred to background:", err);
    }
  }

  /**
   * Background runner that pushes pending submissions to the cloud whenever online.
   * If a sync is already in flight, callers will await the ongoing promise.
   */
  static async processQueue(): Promise<void> {
    if (this.currentSyncPromise) {
      return this.currentSyncPromise;
    }
    if (!navigator.onLine) return;

    this.currentSyncPromise = (async () => {
      try {
        const pending = await cbtDb.getPendingSubmissions();

        for (const sub of pending as any[]) {
          const result = await this.uploadToCloud(sub);
          if (result.success) {
            await cbtDb.markAsSynced(sub.id, result.score, result.percentage);
          }
        }
      } catch (e) {
        console.error("Queue Processing Error:", e);
      } finally {
        this.currentSyncPromise = null;
      }
    })();

    return this.currentSyncPromise;
  }

  private static async uploadToCloud(submission: any): Promise<{ success: boolean; score?: number; percentage?: number }> {
    try {
      const response = await fetch(ENDPOINTS.submissions, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submission.id,
          examId: submission.examId,
          studentId: submission.studentId,
          answers: JSON.parse(submission.answers_json),
          submittedAt: submission.createdAt,
          startedAt: submission.startedAt,
          submissionMethod: submission.submissionMethod,
        }),
      });

      if (response.status === 409) return { success: true }; // Already submitted — idempotent

      if (response.status === 201) {
        const data = await response.json();
        return { success: true, score: data.score, percentage: data.percentage };
      }

      return { success: false };
    } catch {
      return { success: false };
    }
  }
}
