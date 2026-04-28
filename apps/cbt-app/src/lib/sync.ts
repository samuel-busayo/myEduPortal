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

    // Deep sync each exam (fetch full question sets)
    for (const exam of exams) {
        try {
            const detailUrl = ENDPOINTS.examDetail(exam.id);
            console.log(`[CBT] Deep Syncing Exam: ${exam.title} from ${detailUrl}`);

            const detailRes = await fetch(detailUrl);

            if (detailRes.ok) {
                const fullData = await detailRes.json();
                console.log(`[CBT] Saving Exam Data: ${exam.title} (${fullData.questions.length} questions)`);
                await cbtDb.saveExam(fullData.exam, fullData.questions);
            } else {
                console.warn(`[CBT] Failed to fetch exam details for ${exam.id}: ${detailRes.status}`);
            }
        } catch (examErr) {
            console.error(`[CBT] Error syncing exam ${exam.id}:`, examErr);
        }
    }

    return { success: true, count: exams.length };
  } catch (error: any) {
    console.error("Sync Error:", error);
    return { success: false, count: 0, error: error.message };
  }
}
