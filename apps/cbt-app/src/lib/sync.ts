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
    console.log(`[CBT] Sync found ${exams.length} exams`);

    // ── Nuclear cache wipe ──────────────────────────────────────────────────
    // Before saving anything, delete all old exams so this student never sees
    // data that belonged to a different student (different class/arm).
    // This is the authoritative list from the server; stale local data is wrong.
    // Order matters (FK constraints): options → questions → exams
    const db = await (await import("./db")).cbtDb.getDb();
    await db.execute("DELETE FROM options");
    await db.execute("DELETE FROM questions");
    await db.execute("DELETE FROM exams");
    console.log("[CBT] Exam cache cleared — ready for fresh download.");
    // ────────────────────────────────────────────────────────────────────────

    let savedCount = 0;

    // Deep sync each exam (fetch full question sets)
    for (const exam of exams) {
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
                await cbtDb.saveExam(fullData.exam, fullData.questions);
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

