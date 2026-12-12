/**
 * IndexedDB + in-memory fallback assessment vault used when `cbt-app` runs inside
 * a standard browser (Web Portal CBT Player). Mirrors all methods of `CBTDatabase`
 * so `App`, `Dashboard`, `ExamPlayer`, `sync`, and `SyncQueue` behave identically
 * with full offline answer persistence and attachment queuing.
 */

type StoreName =
  | "exams"
  | "questions"
  | "options"
  | "answers"
  | "exam_sessions"
  | "submissions"
  | "notifications";

const DB_NAME = "schmgt_cbt_web_vault";
const DB_VERSION = 1;

const ALL_STORES: { name: StoreName; keyPath: string }[] = [
  { name: "exams", keyPath: "id" },
  { name: "questions", keyPath: "id" },
  { name: "options", keyPath: "id" },
  { name: "answers", keyPath: "key" },
  { name: "exam_sessions", keyPath: "key" },
  { name: "submissions", keyPath: "id" },
  { name: "notifications", keyPath: "id" },
];

export function isWebExamWindowClosed(exam: any, now: number = Date.now()): boolean {
  const raw = exam?.endAt ?? exam?.endTime ?? null;
  if (!raw) return false;
  const end = new Date(raw).getTime();
  if (Number.isNaN(end)) return false;
  return end < now;
}

function nowIso(): string {
  return new Date().toISOString();
}

export class WebVaultDatabase {
  private idbPromise: Promise<IDBDatabase | null> | null = null;
  private memoryStores = new Map<StoreName, Map<string, any>>(
    ALL_STORES.map((s) => [s.name, new Map<string, any>()])
  );
  private saveExamLock: Promise<unknown> = Promise.resolve();

  private async openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === "undefined") {
      return null;
    }
    if (!this.idbPromise) {
      this.idbPromise = new Promise<IDBDatabase | null>((resolve) => {
        try {
          const req = indexedDB.open(DB_NAME, DB_VERSION);
          req.onupgradeneeded = () => {
            const db = req.result;
            for (const store of ALL_STORES) {
              if (!db.objectStoreNames.contains(store.name)) {
                db.createObjectStore(store.name, { keyPath: store.keyPath });
              }
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
    return this.idbPromise;
  }

  private async getAll(store: StoreName): Promise<any[]> {
    const db = await this.openDb();
    if (!db) {
      return Array.from(this.memoryStores.get(store)!.values()).map((v) => ({ ...v }));
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  }

  private async getOne(store: StoreName, key: string): Promise<any | null> {
    const db = await this.openDb();
    if (!db) {
      const item = this.memoryStores.get(store)!.get(key);
      return item ? { ...item } : null;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  private async putMany(store: StoreName, items: any[]): Promise<void> {
    if (items.length === 0) return;
    const keyPath = ALL_STORES.find((s) => s.name === store)!.keyPath;
    const db = await this.openDb();
    if (!db) {
      const map = this.memoryStores.get(store)!;
      for (const item of items) {
        map.set(String(item[keyPath]), { ...item });
      }
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const os = tx.objectStore(store);
      for (const item of items) {
        os.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private async putOne(store: StoreName, item: any): Promise<void> {
    return this.putMany(store, [item]);
  }

  private async deleteByKeys(store: StoreName, keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    const db = await this.openDb();
    if (!db) {
      const map = this.memoryStores.get(store)!;
      for (const k of keys) map.delete(k);
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const os = tx.objectStore(store);
      for (const k of keys) {
        os.delete(k);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getSavedAnswers(
    studentId: string,
    examId: string
  ): Promise<{ questionId: string; selectedOptionId?: string | null; openAnswer?: string | null }[]> {
    const all = await this.getAll("answers");
    return all.filter((row) => row.studentId === studentId && row.examId === examId);
  }

  async saveMcqAnswer(
    studentId: string,
    examId: string,
    questionId: string,
    selectedOptionId: string
  ): Promise<void> {
    const key = `${studentId}::${questionId}`;
    const existing = await this.getOne("answers", key);
    await this.putOne("answers", {
      ...(existing || {}),
      key,
      studentId,
      examId,
      questionId,
      selectedOptionId,
      updatedAt: nowIso(),
    });
  }

  async saveOpenAnswer(
    studentId: string,
    examId: string,
    questionId: string,
    openAnswer: string
  ): Promise<void> {
    const key = `${studentId}::${questionId}`;
    const existing = await this.getOne("answers", key);
    await this.putOne("answers", {
      ...(existing || {}),
      key,
      studentId,
      examId,
      questionId,
      openAnswer,
      updatedAt: nowIso(),
    });
  }

  async getPracticalTransition(studentId: string, examId: string): Promise<boolean> {
    const row = await this.getOne("exam_sessions", `${studentId}::${examId}`);
    return Boolean(row?.hasTransitionedToPractical);
  }

  private async purgeExamPaper(
    examId: string,
    studentId?: string | null,
    prefetchedQuestions?: any[]
  ): Promise<void> {
    const [allQuestions, allOptions, allAnswers, allSessions, allExams] = await Promise.all([
      prefetchedQuestions ? Promise.resolve(prefetchedQuestions) : this.getAll("questions"),
      this.getAll("options"),
      this.getAll("answers"),
      this.getAll("exam_sessions"),
      this.getAll("exams"),
    ]);

    const qIds = new Set(
      allQuestions.filter((q) => q.examId === examId).map((q) => String(q.id))
    );
    const optKeys = allOptions
      .filter((o) => qIds.has(String(o.questionId)))
      .map((o) => String(o.id));
    const qKeys = Array.from(qIds);

    const ansKeys = allAnswers
      .filter((a) => a.examId === examId && (!studentId || a.studentId === studentId))
      .map((a) => String(a.key));
    const sesKeys = allSessions
      .filter((s) => s.examId === examId && (!studentId || s.studentId === studentId))
      .map((s) => String(s.key));
    const exKeys = allExams
      .filter((e) => e.id === examId && (!studentId || e.studentId === studentId || !e.studentId))
      .map((e) => String(e.id));

    if (
      optKeys.length === 0 &&
      qKeys.length === 0 &&
      ansKeys.length === 0 &&
      sesKeys.length === 0 &&
      exKeys.length === 0
    ) {
      return;
    }

    const db = await this.openDb();
    if (!db) {
      for (const k of optKeys) this.memoryStores.get("options")!.delete(k);
      for (const k of qKeys) this.memoryStores.get("questions")!.delete(k);
      for (const k of ansKeys) this.memoryStores.get("answers")!.delete(k);
      for (const k of sesKeys) this.memoryStores.get("exam_sessions")!.delete(k);
      for (const k of exKeys) this.memoryStores.get("exams")!.delete(k);
      return;
    }

    const stores: StoreName[] = ["options", "questions", "answers", "exam_sessions", "exams"];
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(stores, "readwrite");
      const deleteFrom = (store: StoreName, keys: string[]) => {
        if (keys.length === 0) return;
        const os = tx.objectStore(store);
        for (const k of keys) os.delete(k);
      };
      deleteFrom("options", optKeys);
      deleteFrom("questions", qKeys);
      deleteFrom("answers", ansKeys);
      deleteFrom("exam_sessions", sesKeys);
      deleteFrom("exams", exKeys);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async queueSubmission(submission: any) {
    const [exam, allQuestions] = await Promise.all([
      this.getOne("exams", submission.examId),
      this.getAll("questions"),
    ]);
    const examQuestions = allQuestions.filter((q) => q.examId === submission.examId);

    const cbtMax = examQuestions
      .filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
      .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);
    const practicalMax = examQuestions
      .filter((q) => (q.questionType || "").toUpperCase() === "PRACTICAL")
      .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);

    await this.putOne("submissions", {
      id: submission.id,
      examId: submission.examId,
      studentId: submission.studentId,
      status: "pending_sync",
      submissionMethod: submission.submissionMethod || "NORMAL",
      answers_json: JSON.stringify(submission.answers),
      score: null,
      maxScore: exam?.totalScore ?? null,
      percentage: null,
      startedAt: submission.startedAt ?? nowIso(),
      createdAt: submission.createdAt ?? nowIso(),
      syncedAt: null,
      assessmentType: submission.assessmentType ?? exam?.assessmentType ?? "CBT",
      examTitle: exam?.title ?? null,
      subjectName: exam?.subjectName ?? null,
      cbtMaxScore: cbtMax > 0 ? cbtMax : null,
      practicalMaxScore: practicalMax > 0 ? practicalMax : null,
    });

    await this.purgeExamPaper(submission.examId, submission.studentId, allQuestions);
  }

  async getPendingSubmissions() {
    const all = await this.getAll("submissions");
    return all.filter((s) => s.status === "pending_sync");
  }

  async updateQueuedSubmissionAnswers(submissionId: string, answers: any[]) {
    const existing = await this.getOne("submissions", submissionId);
    if (!existing) return;
    await this.putOne("submissions", {
      ...existing,
      answers_json: JSON.stringify(answers),
    });
  }

  async markAsSynced(submissionId: string, score?: number, percentage?: number) {
    const existing = await this.getOne("submissions", submissionId);
    if (!existing) return;
    await this.putOne("submissions", {
      ...existing,
      status: "synced",
      syncedAt: nowIso(),
      score: score ?? existing.score ?? null,
      percentage: percentage ?? existing.percentage ?? null,
    });
  }

  async getSubmissions(studentId?: string) {
    const [allSubs, allExams] = await Promise.all([
      this.getAll("submissions"),
      this.getAll("exams"),
    ]);
    const examMap = new Map(allExams.map((e) => [e.id, e]));
    const filtered = studentId
      ? allSubs.filter((s) => s.studentId === studentId)
      : allSubs;
    return filtered
      .map((s) => {
        const exam = examMap.get(s.examId);
        return {
          ...s,
          examTitle: exam?.title || s.examTitle || "Assessment",
          subjectName: exam?.subjectName || s.subjectName || "General",
          maxScore: exam?.totalScore ?? s.maxScore ?? 100,
          assessmentType: exam?.assessmentType || s.assessmentType || "CBT",
        };
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt || b.syncedAt || 0).getTime() -
          new Date(a.createdAt || a.syncedAt || 0).getTime()
      );
  }

  async updateExamSession(
    studentId: string,
    examId: string,
    lastActiveIndex: number,
    timeLeftSeconds: number,
    hasTransitionedToPractical: number = 0
  ) {
    const key = `${studentId}::${examId}`;
    const existing = await this.getOne("exam_sessions", key);
    await this.putOne("exam_sessions", {
      key,
      studentId,
      examId,
      lastActiveIndex,
      timeLeftSeconds,
      hasTransitionedToPractical: existing?.hasTransitionedToPractical
        ? 1
        : hasTransitionedToPractical,
      updatedAt: nowIso(),
    });
  }

  async recordPracticalTransition(studentId: string, examId: string) {
    const key = `${studentId}::${examId}`;
    const existing = await this.getOne("exam_sessions", key);
    await this.putOne("exam_sessions", {
      key,
      studentId,
      examId,
      lastActiveIndex: existing?.lastActiveIndex ?? 0,
      timeLeftSeconds: existing?.timeLeftSeconds ?? null,
      hasTransitionedToPractical: 1,
      updatedAt: nowIso(),
    });
  }

  async gradeExam(examId: string, answers: Record<string, string>) {
    const [exam, allQuestions, allOptions] = await Promise.all([
      this.getOne("exams", examId),
      this.getAll("questions"),
      this.getAll("options"),
    ]);

    const totalMaxScore: number = exam?.totalScore ?? 100;
    const rawType = (exam?.assessmentType || "CBT").toUpperCase().trim();
    const isCbe =
      rawType.endsWith("_CBE") || rawType === "CBE" || rawType.includes("COMBINED");
    const isCbp =
      !isCbe &&
      (rawType.endsWith("_CBP") ||
        rawType === "CBP" ||
        rawType.includes("CBP") ||
        rawType.includes("PRACTICAL") ||
        rawType === "ASSIGNMENT" ||
        (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT")));

    if (isCbp) {
      return {
        score: 0,
        maxScore: totalMaxScore,
        percentage: null,
        cbtScore: 0,
        cbtMaxScore: 0,
        cbtPercentage: 0,
        practicalMaxScore: totalMaxScore,
        totalMaxScore,
        isCbe: false,
      };
    }

    const examQuestions = allQuestions.filter((q) => q.examId === examId);
    const sumCbtVal = examQuestions
      .filter((q) => !q.questionType || q.questionType !== "PRACTICAL")
      .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);
    const cbtMaxScore =
      sumCbtVal > 0 ? sumCbtVal : isCbe ? Math.round(totalMaxScore / 2) : totalMaxScore;
    const sumPracticalVal = examQuestions
      .filter((q) => q.questionType === "PRACTICAL")
      .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);
    const practicalMaxScore =
      sumPracticalVal > 0 ? sumPracticalVal : Math.max(0, totalMaxScore - cbtMaxScore);

    const qMap = new Map(examQuestions.map((q) => [q.id, q]));
    const optMap = new Map(allOptions.map((o) => [o.id, o]));

    let score = 0;
    for (const [questionId, selectedOptionId] of Object.entries(answers)) {
      if (!selectedOptionId) continue;
      const q = qMap.get(questionId);
      if (!q || q.questionType === "PRACTICAL") continue;
      const opt = optMap.get(selectedOptionId);
      if (opt && opt.questionId === questionId && (opt.isCorrect === 1 || opt.isCorrect === true)) {
        score += Number(q.scoreValue) || 0;
      }
    }

    const cbtPercentage = cbtMaxScore > 0 ? Math.round((score / cbtMaxScore) * 100) : 0;
    const maxScore = isCbe ? cbtMaxScore : totalMaxScore;
    const percentage = isCbe
      ? null
      : totalMaxScore > 0
        ? Math.round((score / totalMaxScore) * 100)
        : 0;

    return {
      score,
      maxScore,
      percentage,
      cbtScore: score,
      cbtMaxScore,
      cbtPercentage,
      practicalMaxScore,
      totalMaxScore,
      isCbe,
    };
  }

  async saveLocalScore(
    submissionId: string,
    score: number | null,
    maxScore: number,
    percentage: number | null
  ) {
    const existing = await this.getOne("submissions", submissionId);
    if (!existing) return;
    await this.putOne("submissions", {
      ...existing,
      score,
      maxScore,
      percentage,
    });
  }

  saveExam(exam: any, questions: any[], studentId?: string) {
    const run = this.saveExamLock
      .catch(() => undefined)
      .then(() => this.saveExamUnlocked(exam, questions, studentId));
    this.saveExamLock = run;
    return run;
  }

  private async saveExamUnlocked(exam: any, questions: any[], studentId?: string) {
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      throw new Error(
        `[CBT] Refusing to save exam "${exam?.title}" (${exam?.id}): questions payload is empty or invalid.`
      );
    }

    const uniqueMap = new Map<string, any>();
    for (const q of questions) {
      if (q && q.id) uniqueMap.set(String(q.id).trim(), q);
    }
    const uniqueQuestions = Array.from(uniqueMap.values());
    if (uniqueQuestions.length === 0) {
      throw new Error(`[CBT] Refusing to save exam "${exam?.title}" (${exam?.id}): no valid question IDs found.`);
    }

    const ownerStudentId = studentId ?? exam.studentId ?? null;
    const existingExam = await this.getOne("exams", exam.id);
    const activeSession = ownerStudentId
      ? await this.getOne("exam_sessions", `${ownerStudentId}::${exam.id}`)
      : null;

    if (activeSession) {
      const [localQs, localOpts] = await Promise.all([
        this.getAll("questions"),
        this.getAll("options"),
      ]);
      const localQIds = new Set(localQs.filter((q) => q.examId === exam.id).map((q) => String(q.id)));
      const optCountByQ = new Map<string, number>();
      for (const opt of localOpts) {
        if (localQIds.has(String(opt.questionId))) {
          optCountByQ.set(String(opt.questionId), (optCountByQ.get(String(opt.questionId)) ?? 0) + 1);
        }
      }
      const needsRepair = uniqueQuestions.some((q) => {
        if (!localQIds.has(String(q.id))) return true;
        const expected = (Array.isArray(q.options) ? q.options : []).filter((o: any) => o && o.id).length;
        return expected > (optCountByQ.get(String(q.id)) ?? 0);
      });
      if (!needsRepair) {
        return { skipped: true, activeSession: true };
      }
    }

    const targetArmIdsStr = Array.isArray(exam.targetArmIds)
      ? JSON.stringify(exam.targetArmIds)
      : typeof exam.targetArmIds === "string"
        ? exam.targetArmIds
        : "[]";

    await this.putOne("exams", {
      id: exam.id,
      title: exam.title,
      subjectName: exam.subjectName || exam.subject?.name || "General",
      duration: exam.duration,
      totalScore: exam.totalScore,
      startTime: exam.startAt ?? exam.startTime ?? null,
      endTime: exam.endAt ?? exam.endTime ?? null,
      shuffleItems: exam.shuffleItems ? 1 : 0,
      classId: exam.classId ?? null,
      classArmId: exam.classArmId ?? null,
      schoolId: exam.schoolId ?? null,
      studentId: ownerStudentId,
      subjectId: exam.subjectId || exam.subject?.id || null,
      assessmentType: exam.assessmentType ?? "CBT",
      allowFileUpload: exam.allowFileUpload ? 1 : 0,
      targetArmIds: targetArmIdsStr,
      status: exam.status ?? "PUBLISHED",
      isComplete: existingExam?.isComplete ?? 0,
      lastActiveIndex: existingExam?.lastActiveIndex ?? 0,
      timeLeftSeconds: existingExam?.timeLeftSeconds ?? null,
      syncAt: nowIso(),
    });

    const [existingQs, existingOpts] = await Promise.all([
      this.getAll("questions"),
      this.getAll("options"),
    ]);
    const incomingQIds = new Set(uniqueQuestions.map((q) => String(q.id)));
    const examQRows = existingQs.filter((q) => q.examId === exam.id);
    if (!activeSession) {
      const staleQIds = examQRows.filter((q) => !incomingQIds.has(String(q.id))).map((q) => String(q.id));
      const staleQSet = new Set(staleQIds);
      const staleOptIds = existingOpts.filter((o) => staleQSet.has(String(o.questionId))).map((o) => String(o.id));
      await Promise.all([
        this.deleteByKeys("options", staleOptIds),
        this.deleteByKeys("questions", staleQIds),
      ]);
    }

    const rawExamType = (exam.assessmentType || "CBT").toUpperCase().trim();
    const isExamCbp =
      rawExamType.endsWith("_CBP") ||
      rawExamType === "CBP" ||
      rawExamType.includes("CBP") ||
      rawExamType.includes("PRACTICAL") ||
      rawExamType === "ASSIGNMENT" ||
      (rawExamType.startsWith("ASSIGNMENT") && !rawExamType.endsWith("_CBT"));

    const qRowsToPut: any[] = [];
    const optRowsToPut: any[] = [];
    const staleOptionKeys: string[] = [];

    uniqueQuestions.forEach((q, i) => {
      const qType = q.questionType || (isExamCbp ? "PRACTICAL" : "MCQ");
      const orderIdx = q.orderIndex !== undefined && q.orderIndex !== null ? Number(q.orderIndex) : i + 1;
      const scoreVal = q.scoreValue !== undefined && q.scoreValue !== null ? Number(q.scoreValue) : 1;
      qRowsToPut.push({
        id: q.id,
        examId: exam.id,
        body: q.body ?? "",
        imageUrl: q.imageUrl ?? null,
        orderIndex: orderIdx,
        scoreValue: scoreVal,
        questionType: qType,
        filePrompt: q.filePrompt ?? null,
      });

      const opts = (Array.isArray(q.options) ? q.options : []).filter((o: any) => o && o.id);
      const incomingOptSet = new Set(opts.map((o: any) => String(o.id)));
      for (const existingOpt of existingOpts) {
        if (existingOpt.questionId === q.id && !incomingOptSet.has(String(existingOpt.id))) {
          staleOptionKeys.push(String(existingOpt.id));
        }
      }
      for (const opt of opts) {
        optRowsToPut.push({
          id: opt.id,
          questionId: q.id,
          body: opt.body ?? "",
          imageUrl: opt.imageUrl ?? null,
          label: opt.label ?? "",
          isCorrect: opt.isCorrect === 1 || opt.isCorrect === true ? 1 : 0,
        });
      }
    });

    await Promise.all([
      this.deleteByKeys("options", staleOptionKeys),
      this.putMany("questions", qRowsToPut),
      this.putMany("options", optRowsToPut),
    ]);

    const finalExam = await this.getOne("exams", exam.id);
    if (finalExam) {
      await this.putOne("exams", { ...finalExam, isComplete: 1, syncAt: nowIso() });
    }
    return { skipped: false, savedCount: uniqueQuestions.length };
  }

  async cleanBrokenExams(studentId?: string) {
    const [exams, questions, options, submissions, sessions] = await Promise.all([
      this.getAll("exams"),
      this.getAll("questions"),
      this.getAll("options"),
      this.getAll("submissions"),
      this.getAll("exam_sessions"),
    ]);

    const protectedIds = new Set([
      ...submissions.map((s) => String(s.examId)),
      ...sessions.map((s) => String(s.examId)),
    ]);
    const qByExam = new Map<string, number>();
    for (const q of questions) {
      qByExam.set(String(q.examId), (qByExam.get(String(q.examId)) ?? 0) + 1);
    }

    const brokenExamIds = exams
      .filter(
        (e) =>
          (!studentId || e.studentId === studentId || !e.studentId) &&
          !protectedIds.has(String(e.id)) &&
          ((qByExam.get(String(e.id)) ?? 0) === 0 || e.isComplete === 0)
      )
      .map((e) => String(e.id));

    const brokenSet = new Set(brokenExamIds);
    const remainingExamIds = new Set(exams.filter((e) => !brokenSet.has(String(e.id))).map((e) => String(e.id)));
    const orphanQIds = questions
      .filter((q) => !remainingExamIds.has(String(q.examId)))
      .map((q) => String(q.id));
    const remainingQIds = new Set(
      questions.filter((q) => remainingExamIds.has(String(q.examId))).map((q) => String(q.id))
    );
    const orphanOptIds = options
      .filter((o) => !remainingQIds.has(String(o.questionId)))
      .map((o) => String(o.id));

    await Promise.all([
      this.deleteByKeys("exams", brokenExamIds),
      this.deleteByKeys("questions", orphanQIds),
      this.deleteByKeys("options", orphanOptIds),
    ]);
  }

  async reconcilePublishedExams(studentId: string, publishedExamIds: string[]) {
    const [allExams, allSubs] = await Promise.all([
      this.getAll("exams"),
      this.getAll("submissions"),
    ]);
    const validSet = new Set(publishedExamIds.map((id) => String(id).trim()));
    const subExamIds = new Set(allSubs.map((s) => String(s.examId)));

    for (const exam of allExams) {
      if (exam.studentId !== studentId && exam.studentId != null) continue;
      if (validSet.has(String(exam.id).trim())) continue;
      if (subExamIds.has(String(exam.id))) {
        await this.putOne("exams", { ...exam, status: "CLOSED" });
      } else {
        await this.purgeExamPaper(exam.id, studentId);
      }
    }
  }

  async getOfflineExams(studentId: string, classId?: string, classArmId?: string | null) {
    await this.cleanBrokenExams(studentId);
    const [allExams, allQuestions, submittedIds] = await Promise.all([
      this.getAll("exams"),
      this.getAll("questions"),
      this.getSubmittedExamIds(studentId),
    ]);

    const submittedSet = new Set(submittedIds.map((id) => String(id).trim()));
    const qCountByExam = new Map<string, number>();
    for (const q of allQuestions) {
      qCountByExam.set(String(q.examId), (qCountByExam.get(String(q.examId)) ?? 0) + 1);
    }

    return allExams
      .filter((e) => {
        if (e.studentId && e.studentId !== studentId) return false;
        if (e.isComplete === 0) return false;
        if (e.status && e.status !== "PUBLISHED" && e.status !== "ACTIVE") return false;
        if (submittedSet.has(String(e.id).trim())) return false;
        if ((qCountByExam.get(String(e.id)) ?? 0) <= 0) return false;
        if (isWebExamWindowClosed(e)) return false;
        if (classId && e.classId && e.classId !== classId) return false;

        let targetArmIds: string[] = [];
        try {
          targetArmIds = e.targetArmIds
            ? typeof e.targetArmIds === "string"
              ? JSON.parse(e.targetArmIds)
              : e.targetArmIds
            : [];
        } catch {
          targetArmIds = [];
        }
        const isClassWide = !e.classArmId && targetArmIds.length === 0;
        if (classArmId) {
          return e.classArmId === classArmId || targetArmIds.includes(classArmId) || isClassWide;
        }
        return isClassWide;
      })
      .map((e) => ({ ...e, questionCount: qCountByExam.get(String(e.id)) ?? 0 }))
      .sort((a, b) => new Date(b.syncAt || 0).getTime() - new Date(a.syncAt || 0).getTime());
  }

  async getExamDetails(examId: string, studentId?: string) {
    const [exam, allQuestions, allOptions] = await Promise.all([
      this.getOne("exams", examId),
      this.getAll("questions"),
      this.getAll("options"),
    ]);
    const session = studentId
      ? await this.getOne("exam_sessions", `${studentId}::${examId}`)
      : null;

    const optionsByQ = new Map<string, any[]>();
    for (const opt of allOptions) {
      const list = optionsByQ.get(String(opt.questionId)) || [];
      list.push(opt);
      optionsByQ.set(String(opt.questionId), list);
    }

    const questions = allQuestions
      .filter((q) => q.examId === examId)
      .sort((a, b) => Number(a.orderIndex ?? 0) - Number(b.orderIndex ?? 0))
      .map((q) => ({
        ...q,
        options: (optionsByQ.get(String(q.id)) || [])
          .filter((o) => o && o.id)
          .sort((a, b) => String(a.label ?? "").localeCompare(String(b.label ?? ""))),
      }));

    return {
      exam: {
        ...(exam || {}),
        lastActiveIndex: session?.lastActiveIndex ?? exam?.lastActiveIndex ?? 0,
        timeLeftSeconds: session?.timeLeftSeconds ?? exam?.timeLeftSeconds ?? null,
        hasTransitionedToPractical: Boolean(session?.hasTransitionedToPractical),
      },
      questions,
    };
  }

  async clearSubmission(examId: string, studentId?: string) {
    const [allSubs, allAnswers, allSessions] = await Promise.all([
      this.getAll("submissions"),
      this.getAll("answers"),
      this.getAll("exam_sessions"),
    ]);
    const subKeys = allSubs
      .filter(
        (s) =>
          s.examId === examId &&
          s.status !== "pending_sync" &&
          (!studentId || s.studentId === studentId)
      )
      .map((s) => String(s.id));
    const ansKeys = allAnswers
      .filter((a) => a.examId === examId && (!studentId || a.studentId === studentId))
      .map((a) => String(a.key));
    const sesKeys = allSessions
      .filter((s) => s.examId === examId && (!studentId || s.studentId === studentId))
      .map((s) => String(s.key));

    await Promise.all([
      this.deleteByKeys("submissions", subKeys),
      this.deleteByKeys("answers", ansKeys),
      this.deleteByKeys("exam_sessions", sesKeys),
    ]);
    if (!studentId) {
      const exam = await this.getOne("exams", examId);
      if (exam) {
        await this.putOne("exams", { ...exam, lastActiveIndex: 0, timeLeftSeconds: null });
      }
    }
  }

  async clearStudentData(studentId: string): Promise<void> {
    const [allAnswers, allSessions, allExams] = await Promise.all([
      this.getAll("answers"),
      this.getAll("exam_sessions"),
      this.getAll("exams"),
    ]);

    await this.deleteByKeys(
      "answers",
      allAnswers.filter((a) => a.studentId === studentId).map((a) => String(a.key))
    );
    await this.deleteByKeys(
      "exam_sessions",
      allSessions.filter((s) => s.studentId === studentId).map((s) => String(s.key))
    );

    const studentExams = allExams.filter((e) => e.studentId === studentId);
    for (const exam of studentExams) {
      await this.purgeExamPaper(exam.id, studentId);
    }
  }

  async importSubmissions(
    submissions: {
      id: string;
      examId: string;
      studentId: string;
      examTitle: string;
      subjectName: string;
      score: number | null;
      maxScore: number | null;
      percentage: number | null;
      submittedAt: string;
      assessmentType?: string | null;
      status?: string | null;
      cbtMaxScore?: number | null;
      practicalMaxScore?: number | null;
    }[]
  ): Promise<void> {
    const existingAll = await this.getAll("submissions");
    for (const sub of submissions) {
      const finalStatus =
        sub.score !== null && sub.score !== undefined ? "GRADED" : sub.status || "synced";
      const existing = existingAll.find(
        (s) => s.examId === sub.examId && s.studentId === sub.studentId
      );
      if (existing) {
        await this.putOne("submissions", {
          ...existing,
          score: sub.score ?? null,
          maxScore: sub.maxScore ?? existing.maxScore ?? null,
          percentage: sub.percentage ?? null,
          status: finalStatus,
          syncedAt: sub.submittedAt,
          examTitle: sub.examTitle ?? existing.examTitle,
          subjectName: sub.subjectName ?? existing.subjectName,
          assessmentType: sub.assessmentType ?? existing.assessmentType,
          cbtMaxScore: sub.cbtMaxScore ?? existing.cbtMaxScore ?? null,
          practicalMaxScore: sub.practicalMaxScore ?? existing.practicalMaxScore ?? null,
        });
      } else {
        await this.putOne("submissions", {
          id: sub.id,
          examId: sub.examId,
          studentId: sub.studentId,
          status: finalStatus,
          submissionMethod: "NORMAL",
          answers_json: "[]",
          score: sub.score ?? null,
          maxScore: sub.maxScore ?? null,
          percentage: sub.percentage ?? null,
          syncedAt: sub.submittedAt,
          createdAt: sub.submittedAt,
          assessmentType: sub.assessmentType ?? "CBT",
          examTitle: sub.examTitle ?? "Assessment",
          subjectName: sub.subjectName ?? "General",
          cbtMaxScore: sub.cbtMaxScore ?? null,
          practicalMaxScore: sub.practicalMaxScore ?? null,
        });
      }
      await this.purgeExamPaper(sub.examId, sub.studentId);
    }
  }

  async getSubmittedExamIds(studentId?: string): Promise<string[]> {
    const all = await this.getAll("submissions");
    const filtered = studentId ? all.filter((s) => s.studentId === studentId) : all;
    return Array.from(new Set(filtered.map((s) => String(s.examId))));
  }

  async getSyncedExamIds(studentId?: string): Promise<string[]> {
    const all = await this.getAll("submissions");
    const filtered = all.filter(
      (s) => s.status !== "pending_sync" && (!studentId || s.studentId === studentId)
    );
    return Array.from(new Set(filtered.map((s) => String(s.examId))));
  }

  async getNotifications(studentId: string): Promise<any[]> {
    const all = await this.getAll("notifications");
    return all
      .filter((n) => n.studentId === studentId && !n.isDeleted)
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
  }

  async addNotification(notification: {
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
  }): Promise<string | null> {
    const all = await this.getAll("notifications");
    if (notification.examId) {
      const dup = all.find((n) => {
        if (n.studentId !== notification.studentId) return false;
        if (n.type !== notification.type) return false;
        if (n.examId !== notification.examId) return false;
        if (notification.type === "RETAKE_RESET") {
          return (n.reason ?? null) === (notification.reason ?? null);
        }
        if (notification.type === "GRADED") {
          return (n.score ?? null) === (notification.score ?? null);
        }
        return false;
      });
      if (dup) return null;
    }

    const id =
      notification.id ||
      `notif_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    await this.putOne("notifications", {
      id,
      studentId: notification.studentId,
      type: notification.type,
      examId: notification.examId ?? null,
      title: notification.title,
      message: notification.message,
      reason: notification.reason ?? null,
      score: notification.score ?? null,
      maxScore: notification.maxScore ?? null,
      percentage: notification.percentage ?? null,
      isRead: 0,
      isDeleted: 0,
      createdAt: notification.createdAt ?? nowIso(),
      metadata_json: notification.metadata ? JSON.stringify(notification.metadata) : null,
    });
    return id;
  }

  async markNotificationAsRead(id: string): Promise<void> {
    const row = await this.getOne("notifications", id);
    if (row) await this.putOne("notifications", { ...row, isRead: 1 });
  }

  async markAllNotificationsAsRead(studentId: string): Promise<void> {
    const all = await this.getAll("notifications");
    const updated = all
      .filter((n) => n.studentId === studentId)
      .map((n) => ({ ...n, isRead: 1 }));
    await this.putMany("notifications", updated);
  }

  async deleteNotification(id: string): Promise<void> {
    const row = await this.getOne("notifications", id);
    if (row) await this.putOne("notifications", { ...row, isDeleted: 1 });
  }

  async clearNotifications(studentId: string): Promise<void> {
    const all = await this.getAll("notifications");
    const updated = all
      .filter((n) => n.studentId === studentId)
      .map((n) => ({ ...n, isDeleted: 1 }));
    await this.putMany("notifications", updated);
  }
}

