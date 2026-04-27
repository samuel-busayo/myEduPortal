import { cbtDb } from "./db";

/**
 * Orchestrates the synchronization between the Portal Cloud and the Standalone Engine.
 */
export async function syncAvailableExams(studentId: string): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    // Stage 1: Fetch metadata from cloud
    const cloudUrl = `https://api.myeduportal.app/api/cbt/student/${studentId}/exams`;
    const response = await fetch(cloudUrl);
    
    if (!response.ok) throw new Error("Could not reach cloud server.");
    
    const exams = await response.json();

    // Stage 2: Deep sync each exam (Fetch full question sets)
    for (const exam of exams) {
        const detailUrl = `https://api.myeduportal.app/api/cbt/exams/${exam.id}/full`;
        const detailRes = await fetch(detailUrl);
        if (detailRes.ok) {
            const fullData = await detailRes.json();
            await cbtDb.saveExam(fullData.exam, fullData.questions);
        }
    }

    return { success: true, count: exams.length };
  } catch (error: any) {
    console.error("Sync Error:", error);
    return { success: false, count: 0, error: error.message };
  }
}
