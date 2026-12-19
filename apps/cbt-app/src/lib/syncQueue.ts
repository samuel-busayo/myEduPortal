import { v4 as uuidv4 } from "uuid";
import { ENDPOINTS, PORTAL_BASE_URL } from "./config";
import { cbtDb } from "./db";
import { isTauriRuntime, runtimeFetch } from "./runtime";

export interface SubmissionSyncGrading {
  score: number | null;
  maxScore: number;
  percentage: number | null;
  cbtScore?: number;
  cbtMaxScore?: number;
  cbtPercentage?: number;
  practicalMaxScore?: number;
  totalMaxScore?: number;
  isCbe?: boolean;
  grade?: string | null;
  status?: string;
}

function decodeDataUrlToBytes(dataUrl: string): { mimeType: string; bytes: Uint8Array } | null {
  if (!dataUrl || !dataUrl.startsWith("data:")) return null;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;

  const header = dataUrl.slice(5, commaIdx);
  const isBase64 = header.includes(";base64");
  const mimeType = header.split(";")[0] || "application/octet-stream";
  const raw = dataUrl.slice(commaIdx + 1);

  try {
    if (isBase64) {
      const binary = atob(raw);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return { mimeType, bytes };
    }
    const decoded = decodeURIComponent(raw);
    return { mimeType, bytes: new TextEncoder().encode(decoded) };
  } catch {
    return null;
  }
}

function stripOpenAnswerDuplicateDataUrl(
  openAnswer: string | null | undefined,
  replacementUrl?: string | null
): { cleaned: string | null; extractedDataUrl: string | null; extractedFileName: string | null } {
  if (!openAnswer || !openAnswer.trim().startsWith("{")) {
    return { cleaned: openAnswer ?? null, extractedDataUrl: null, extractedFileName: null };
  }
  try {
    const parsed = JSON.parse(openAnswer);
    if (parsed && parsed.__multiTool && parsed.fileAttachment && typeof parsed.fileAttachment === "object") {
      const rawUrl = typeof parsed.fileAttachment.dataUrl === "string" ? parsed.fileAttachment.dataUrl : "";
      const extractedDataUrl = rawUrl.startsWith("data:") ? rawUrl : null;
      const extractedFileName = typeof parsed.fileAttachment.name === "string" ? parsed.fileAttachment.name : null;
      const nextUrl =
        replacementUrl && !replacementUrl.startsWith("data:")
          ? replacementUrl
          : !rawUrl.startsWith("data:")
            ? rawUrl
            : "";
      return {
        cleaned: JSON.stringify({
          ...parsed,
          fileAttachment: {
            ...parsed.fileAttachment,
            dataUrl: nextUrl,
          },
        }),
        extractedDataUrl,
        extractedFileName,
      };
    }
  } catch {
    // Ignore parse error
  }
  return { cleaned: openAnswer, extractedDataUrl: null, extractedFileName: null };
}

/**
 * Robust Sync Engine for the CBT standalone app.
 * Handles background queueing, direct-to-storage file uploads for CBP/CBE, and submission syncing.
 */
export class SyncQueue {
  private static currentSyncPromise: Promise<void> | null = null;

  static async submitExam(
    examId: string,
    studentId: string,
    answers: any,
    startedAt: string,
    graded?: { score: number; maxScore: number; percentage: number | null; isCbe?: boolean },
    submissionMethod: "NORMAL" | "APP_EXIT" | "TIMEOUT" = "NORMAL",
    assessmentType?: string
  ): Promise<{ synced: boolean; grading?: SubmissionSyncGrading }> {
    const submissionId = uuidv4();

    const createdAt = new Date().toISOString();
    const queuedInput = {
      id: submissionId,
      examId,
      studentId,
      answers,
      startedAt,
      createdAt,
      submissionMethod,
      assessmentType: assessmentType || "CBT",
    };

    if (!isTauriRuntime() && typeof navigator !== "undefined" && navigator.onLine) {
      const queuePromise = cbtDb.queueSubmission(queuedInput);
      const uploadPromise = this.uploadToCloud(
        {
          id: submissionId,
          examId,
          studentId,
          answers,
          startedAt,
          createdAt,
          submissionMethod,
        },
        { maxAttempts: 1, timeoutMs: 15000, skipDbRewrite: true }
      );

      const [, result] = await Promise.all([queuePromise, uploadPromise]);
      if (result.mutated && result.updatedAnswers) {
        await cbtDb.updateQueuedSubmissionAnswers(submissionId, result.updatedAnswers).catch(() => { });
      }
      if (result.success) {
        if (result.grading) {
          const g = result.grading;
          const maxToSave = g.isCbe ? (g.cbtMaxScore ?? g.maxScore) : g.maxScore;
          const pctToSave = g.isCbe ? null : g.percentage;
          await cbtDb.saveLocalScore(submissionId, g.score, maxToSave, pctToSave);
        }
        await cbtDb.markAsSynced(
          submissionId,
          result.score ?? undefined,
          result.percentage ?? undefined
        );
        return { synced: true, grading: result.grading };
      }

      this.processQueue().catch((err) => {
        console.warn("[CBT SyncQueue] Background submit upload notice:", err);
      });
      return { synced: false };
    }

    await cbtDb.queueSubmission(queuedInput);

    if (graded && isTauriRuntime()) {
      const localPercentage = graded.isCbe ? null : (graded.percentage ?? null);
      await cbtDb.saveLocalScore(submissionId, graded.score, graded.maxScore, localPercentage);
    }

    this.processQueue().catch((err) => {
      console.warn("[CBT SyncQueue] Background submit upload notice:", err);
    });
    return { synced: false };
  }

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
              if (result.grading) {
                const maxToSave = result.grading.isCbe
                  ? (result.grading.cbtMaxScore ?? result.grading.maxScore)
                  : result.grading.maxScore;
                const pctToSave = result.grading.isCbe ? null : result.grading.percentage;
                await cbtDb.saveLocalScore(sub.id, result.grading.score, maxToSave, pctToSave);
              }
              await cbtDb.markAsSynced(sub.id, result.score ?? undefined, result.percentage ?? undefined);
              syncedAny = true;
            }
          }

          const nextPending = (await cbtDb.getPendingSubmissions()) as any[];
          if (!syncedAny || nextPending.length >= pending.length) {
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

  /**
   * Offloads any inline Base64 practical files directly to cloud object storage via presigned PUT
   * concurrently BEFORE posting lightweight JSON metadata to `/api/cbt/submissions`.
   */
  private static async offloadAttachmentsIfNeeded(
    submission: any,
    answers: any[],
    skipDbRewrite = false
  ): Promise<{ updatedAnswers: any[]; mutated: boolean }> {
    let mutated = false;

    const updatedAnswers = await Promise.all(
      answers.map(async (ans) => {
        if (!ans) return ans;

        const dedup = stripOpenAnswerDuplicateDataUrl(ans.openAnswer);
        let fileUrl: string | null = ans.fileUploadUrl || dedup.extractedDataUrl || null;
        const fileName: string = ans.fileUploadName || dedup.extractedFileName || "practical-work";

        if (dedup.cleaned !== ans.openAnswer) {
          mutated = true;
        }

        if (fileUrl && fileUrl.startsWith("data:")) {
          const decoded = decodeDataUrlToBytes(fileUrl);
          if (decoded) {
            try {
              const presignRes = await runtimeFetch(ENDPOINTS.attachmentPresign, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  examId: submission.examId,
                  studentId: submission.studentId,
                  fileName,
                  fileSize: decoded.bytes.byteLength,
                  supportsBlobFailover: true,
                }),
                connectTimeout: 15000,
              });

              let uploadedPublicUrl = "";
              if (presignRes.ok) {
                const presignData: any = await presignRes.json();
                if (presignData?.signedUrl) {
                  try {
                    const putRes = await runtimeFetch(presignData.signedUrl, {
                      method: "PUT",
                      headers: {
                        "Content-Type": decoded.mimeType,
                        ...(presignData.signedHeaders || {}),
                      },
                      body: decoded.bytes.buffer.slice(
                        decoded.bytes.byteOffset,
                        decoded.bytes.byteOffset + decoded.bytes.byteLength
                      ) as ArrayBuffer,
                      connectTimeout: 60000,
                    });

                    if (putRes.ok) {
                      uploadedPublicUrl = presignData.publicUrl || "";
                      if (presignData.provider === "local" || presignData.provider === "vercel-blob") {
                        const localJson: any = await putRes.json().catch(() => null);
                        uploadedPublicUrl =
                          localJson?.publicUrl || localJson?.storagePath || localJson?.url || "";
                      }
                    }
                  } catch (putErr) {
                    console.warn("[CBT SyncQueue] Direct storage PUT failed:", putErr);
                  }
                }
              }

              // Web CORS fallback: proxy upload via same-origin endpoint if <= 4 MB
              if (!uploadedPublicUrl && !isTauriRuntime() && decoded.bytes.byteLength <= 4 * 1024 * 1024) {
                const fallbackUrl = `${ENDPOINTS.attachmentUploadFallback}?examId=${encodeURIComponent(
                  submission.examId
                )}&studentId=${encodeURIComponent(submission.studentId)}&fileName=${encodeURIComponent(fileName)}`;
                const fallbackRes = await runtimeFetch(fallbackUrl, {
                  method: "PUT",
                  headers: { "Content-Type": decoded.mimeType },
                  body: decoded.bytes.buffer.slice(
                    decoded.bytes.byteOffset,
                    decoded.bytes.byteOffset + decoded.bytes.byteLength
                  ) as ArrayBuffer,
                  connectTimeout: 60000,
                });
                if (fallbackRes.ok) {
                  const fallbackJson: any = await fallbackRes.json().catch(() => null);
                  uploadedPublicUrl = fallbackJson?.publicUrl || "";
                }
              }

              if (uploadedPublicUrl) {
                fileUrl = uploadedPublicUrl;
                mutated = true;
              }
            } catch (uploadErr) {
              console.warn("[CBT SyncQueue] Direct storage upload unavailable, falling back to API bridge:", uploadErr);
            }
          }
        }

        const finalClean = stripOpenAnswerDuplicateDataUrl(dedup.cleaned, fileUrl);
        return {
          ...ans,
          openAnswer: finalClean.cleaned,
          fileUploadUrl: fileUrl,
          fileUploadName: fileUrl ? fileName : ans.fileUploadName || null,
        };
      })
    );

    if (mutated && !skipDbRewrite) {
      try {
        await cbtDb.updateQueuedSubmissionAnswers(submission.id, updatedAnswers);
      } catch (e) {
        console.warn("[CBT SyncQueue] Could not persist compacted answers_json:", e);
      }
    }

    return { updatedAnswers, mutated };
  }

  private static async uploadToCloud(
    submission: any,
    options?: { maxAttempts?: number; timeoutMs?: number; skipDbRewrite?: boolean }
  ): Promise<{
    success: boolean;
    score?: number | null;
    percentage?: number | null;
    grading?: SubmissionSyncGrading;
    mutated?: boolean;
    updatedAnswers?: any[];
  }> {
    let parsedAnswers: any[] = [];
    if (Array.isArray(submission.answers)) {
      parsedAnswers = submission.answers;
    } else {
      try {
        parsedAnswers = JSON.parse(submission.answers_json);
      } catch (e) {
        console.error("[CBT SyncQueue] Failed to parse answers_json for submission:", submission.id, e);
        parsedAnswers = [];
      }
    }

    // 1. Deduplicate & upload binary attachments directly to object storage first
    const offloaded = await this.offloadAttachmentsIfNeeded(
      submission,
      parsedAnswers,
      Boolean(options?.skipDbRewrite)
    );
    parsedAnswers = offloaded.updatedAnswers;

    const payload = JSON.stringify({
      submissionId: submission.id,
      examId: submission.examId,
      studentId: submission.studentId,
      answers: parsedAnswers,
      submittedAt: submission.createdAt,
      startedAt: submission.startedAt,
      submissionMethod: submission.submissionMethod,
    });

    // Avoid sending >4 MB fallback payloads to serverless portal route if direct upload was skipped
    const isLargeFallbackPayload = payload.length > 4 * 1024 * 1024;
    const targetUrls = !isTauriRuntime()
      ? [ENDPOINTS.submissions]
      : isLargeFallbackPayload
        ? [ENDPOINTS.submissions]
        : [ENDPOINTS.submissions, `${PORTAL_BASE_URL}/api/cbt/submissions`];

    const maxAttempts = options?.maxAttempts ?? (isLargeFallbackPayload ? 2 : 3);
    const timeoutMs = options?.timeoutMs ?? (isLargeFallbackPayload ? 60000 : 35000);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let shouldRetry = false;
      for (const url of targetUrls) {
        try {
          console.log(`[CBT SyncQueue] Attempting cloud upload (${attempt}/${maxAttempts}) to: ${url}`);
          const response = await runtimeFetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            connectTimeout: timeoutMs,
          });

          if (response.status === 409) {
            console.log(`[CBT SyncQueue] Submission ${submission.id} was already accepted (idempotent 409)`);
            const existing = await response.json().catch(() => null);
            return {
              success: true,
              score: existing?.score,
              percentage: existing?.percentage,
              grading: existing?.grading,
              mutated: offloaded.mutated,
              updatedAnswers: parsedAnswers,
            };
          }

          if (response.status === 200 || response.status === 201) {
            const data = await response.json();
            console.log(`[CBT SyncQueue] Submission ${submission.id} successfully synced via ${url}:`, data);
            const grading: SubmissionSyncGrading | undefined =
              data && typeof data.score !== "undefined"
                ? {
                  score: data.score ?? null,
                  maxScore: data.maxScore ?? 100,
                  percentage: data.percentage ?? null,
                  cbtScore: data.cbtScore,
                  cbtMaxScore: data.cbtMaxScore,
                  cbtPercentage: data.cbtPercentage,
                  practicalMaxScore: data.practicalMaxScore,
                  totalMaxScore: data.totalMaxScore,
                  isCbe: data.isCbe,
                  grade: data.grade,
                  status: data.status,
                }
                : undefined;
            return {
              success: true,
              score: data.score,
              percentage: data.percentage,
              grading,
              mutated: offloaded.mutated,
              updatedAnswers: parsedAnswers,
            };
          }

          const errText = await response.text().catch(() => "");
          console.warn(`[CBT SyncQueue] Upload to ${url} returned HTTP ${response.status}: ${errText}`);
          if (response.status >= 500 || response.status === 408 || response.status === 429) {
            shouldRetry = true;
          }
        } catch (netErr: any) {
          console.warn(`[CBT SyncQueue] Network error connecting to ${url}:`, netErr?.message || netErr);
          shouldRetry = true;
        }
      }

      if (!shouldRetry) break;
      if (attempt < maxAttempts) {
        await new Promise((res) => setTimeout(res, 2500 * attempt));
      }
    }

    return {
      success: false,
      mutated: offloaded.mutated,
      updatedAnswers: parsedAnswers,
    };
  }
}
