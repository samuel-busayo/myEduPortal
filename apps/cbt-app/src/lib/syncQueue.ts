import { fetch } from "@tauri-apps/plugin-http";
import { v4 as uuidv4 } from "uuid";
import { cbtDb } from "./db";

/**
 * Robust Sync Engine for the CBT standalone app.
 * Handles the background queueing and execution of exam submissions.
 */
export class SyncQueue {
  private static isSyncing = false;

  /**
   * Finalizes an exam locally and adds it to the persistent sync queue.
   * Returns the score result once synced (if online).
   */
  static async submitExam(
    examId: string,
    studentId: string,
    answers: any,
    startedAt: string,
    graded?: { score: number; maxScore: number; percentage: number },
    submissionMethod: "NORMAL" | "APP_EXIT" | "TIMEOUT" = "NORMAL"
  ): Promise<void> {
    const submissionId = uuidv4();

    await cbtDb.queueSubmission({
      id: submissionId,
      examId,
      studentId,
      answers,
      startedAt,
      submissionMethod,
    });

    // Save local score immediately so history tab shows it right away
    if (graded) {
      await cbtDb.saveLocalScore(submissionId, graded.score, graded.maxScore, graded.percentage);
    }

    // Fire-and-forget server sync
    this.processQueue();
  }

  /**
   * Background runner that pushes pending data to the cloud whenever online.
   */
  static async processQueue(): Promise<void> {
    if (this.isSyncing) return;
    if (!navigator.onLine) return;

    this.isSyncing = true;

    try {
      const pending = await cbtDb.getPendingSubmissions();

      for (const sub of pending as any[]) {
        const result = await this.uploadToCloud(sub);
        if (result.success) {
          // Update with server score if available, otherwise keep local score
          await cbtDb.markAsSynced(sub.id, result.score, result.percentage);
        }
      }
    } catch (e) {
      console.error("Queue Processing Error:", e);
    } finally {
      this.isSyncing = false;
    }
  }

  private static async uploadToCloud(submission: any): Promise<{ success: boolean; score?: number; percentage?: number }> {
    try {
      const isLocal = window.location.hostname === "localhost" || window.location.hostname === "tauri.localhost";
      const cloudUrl = isLocal
        ? "http://localhost:3001/api/cbt/submissions"
        : "https://api.myeduportal.app/api/cbt/submissions";

      const response = await fetch(cloudUrl, {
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

      if (response.status === 409) return { success: true };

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
