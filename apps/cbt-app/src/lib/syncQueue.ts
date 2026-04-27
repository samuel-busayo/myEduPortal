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
   */
  static async submitExam(examId: string, studentId: string, answers: any) {
    const submissionId = uuidv4();
    
    await cbtDb.queueSubmission({
        id: submissionId,
        examId,
        studentId,
        answers
    });

    // Attempt immediate sync
    this.processQueue();
    return submissionId;
  }

  /**
   * Background runner that pushes pending data to the cloud whenever online.
   */
  static async processQueue() {
    if (this.isSyncing) return;
    if (!navigator.onLine) return; // Wait for hardware event

    this.isSyncing = true;
    
    try {
        const pending = await cbtDb.getPendingSubmissions();
        
        for (const sub of (pending as any[])) {
            const success = await this.uploadToCloud(sub);
            if (success) {
                await cbtDb.markAsSynced(sub.id);
            }
        }
    } catch (e) {
        console.error("Queue Processing Error:", e);
    } finally {
        this.isSyncing = false;
    }
  }

  private static async uploadToCloud(submission: any) {
    try {
        const cloudUrl = "https://api.myeduportal.app/api/cbt/submissions";
        const response = await fetch(cloudUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                submissionId: submission.id,
                examId: submission.examId,
                studentId: submission.studentId,
                answers: JSON.parse(submission.answers_json),
                submittedAt: submission.createdAt
            })
        });
        
        // Backend must return 200/201 or 409 (Conflict/Duplicate) to mark as synced
        return response.status === 200 || response.status === 201 || response.status === 409;
    } catch {
        return false;
    }
  }
}
