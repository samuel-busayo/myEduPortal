import { isTauriRuntime } from "./runtime";
import { WebVaultDatabase } from "./webVaultDb";

type TauriDatabase = Awaited<
  ReturnType<(typeof import("@tauri-apps/plugin-sql"))["default"]["load"]>
>;

/**
 * High-durability SQLite manager for the CBT engine (with automatic IndexedDB
 * fallback via WebVaultDatabase when running inside a standard web browser).
 */
/**
 * Returns true when an assessment's scheduled window has already closed.
 * Accepts rows from the local SQLite vault (endTime) or portal payloads (endAt).
 * Missing/invalid closing times are treated as "not closed".
 */
export function isExamWindowClosed(exam: any, now: number = Date.now()): boolean {
  const raw = exam?.endAt ?? exam?.endTime ?? null;
  if (!raw) return false;
  const end = new Date(raw).getTime();
  if (Number.isNaN(end)) return false;
  return end < now;
}

class CBTDatabase {
  private db: TauriDatabase | null = null;

  async getDb() {
    if (!this.db) {
      const { default: Database } = await import("@tauri-apps/plugin-sql");
      this.db = await Database.load("sqlite:cbt_engine.db");
      await this.initSchema();
    }
    return this.db;
  }

  private async initSchema() {
    if (!this.db) return;

    // Concurrency hardening (User Fix #2, #3, #7):
    // PRAGMA journal_mode = WAL persists directly in the SQLite database file header.
    // Once set, all connections across the pool open in WAL mode automatically.
    // In WAL mode, concurrent readers never block writers, and writers never block readers.
    // True deadlock elimination is achieved by avoiding uncommitted multi-statement transactions:
    // every statement is atomic and auto-committed, eliminating pool connection checkout starvation.
    try {
      await this.db.execute("PRAGMA journal_mode = WAL;");
    } catch (pragmaErr) {
      console.warn("[CBT] PRAGMA journal_mode notice:", pragmaErr);
    }

    // Migrations: Migrate answers table to support studentId isolation
    try {
      const answersCols: any[] = await this.db.select("PRAGMA table_info(answers)");
      const hasStudentId = answersCols.some(col => col.name === "studentId");
      if (answersCols.length > 0 && !hasStudentId) {
        console.log("[CBT] Migrating answers table: dropping old schema...");
        await this.db.execute("DROP TABLE answers");
      }
    } catch (e) {
      console.error("[CBT] Failed to run answers table migration check:", e);
    }

    // Batch all table creation in one transaction — fast on first install
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS exams (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        subjectName TEXT NOT NULL,
        duration INTEGER NOT NULL,
        totalScore REAL NOT NULL,
        startTime DATETIME,
        endTime DATETIME,
        shuffleItems INTEGER DEFAULT 0,
        lastActiveIndex INTEGER DEFAULT 0,
        timeLeftSeconds INTEGER,
        syncAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        studentId TEXT,
        subjectId TEXT,
        isComplete INTEGER DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        examId TEXT NOT NULL,
        body TEXT NOT NULL,
        imageUrl TEXT,
        orderIndex INTEGER NOT NULL,
        scoreValue REAL NOT NULL,
        FOREIGN KEY (examId) REFERENCES exams (id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS options (
        id TEXT PRIMARY KEY,
        questionId TEXT NOT NULL,
        body TEXT NOT NULL,
        imageUrl TEXT,
        label TEXT NOT NULL,
        isCorrect INTEGER DEFAULT 0,
        FOREIGN KEY (questionId) REFERENCES questions (id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS answers (
        studentId TEXT NOT NULL,
        examId TEXT NOT NULL,
        questionId TEXT NOT NULL,
        selectedOptionId TEXT,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (studentId, questionId),
        FOREIGN KEY (examId) REFERENCES exams (id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS exam_sessions (
        studentId TEXT NOT NULL,
        examId TEXT NOT NULL,
        lastActiveIndex INTEGER DEFAULT 0,
        timeLeftSeconds INTEGER,
        hasTransitionedToPractical INTEGER DEFAULT 0,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (studentId, examId),
        FOREIGN KEY (examId) REFERENCES exams (id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS submissions (
        id TEXT PRIMARY KEY,
        examId TEXT NOT NULL,
        studentId TEXT NOT NULL,
        status TEXT DEFAULT 'pending_sync',
        submissionMethod TEXT DEFAULT 'NORMAL',
        answers_json TEXT NOT NULL,
        score REAL,
        maxScore REAL,
        percentage REAL,
        startedAt DATETIME,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        syncedAt DATETIME,
        FOREIGN KEY (examId) REFERENCES exams (id)
      );
    `);

    // Migrations: Add missing columns for users upgrading from older versions
    // Wrapped individually — ALTER TABLE cannot run in a multi-statement batch
    try {
      await this.db.execute("ALTER TABLE submissions ADD COLUMN submissionMethod TEXT DEFAULT 'NORMAL'");
    } catch {
      // Column already exists — safe to ignore
    }

    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN shuffleItems INTEGER DEFAULT 0");
    } catch {
      // Column already exists — safe to ignore
    }

    // FIX: Add classId and schoolId so exams can be filtered per student's class.
    // Without this, all exams from any class synced on this machine are shown to every student.
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN classId TEXT");
    } catch {
      // Column already exists — safe to ignore
    }

    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN schoolId TEXT");
    } catch {
      // Column already exists — safe to ignore
    }

    // Bug 6 fix: Add classArmId so arm-specific exam isolation works locally.
    // Without this, all arms on the same machine share the same exam pool.
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN classArmId TEXT");
    } catch {
      // Column already exists — safe to ignore
    }

    // CRITICAL FIX: Add studentId so every cached exam is tagged to the student
    // who downloaded it. This guarantees Student B never sees Student A's exams
    // even on shared machines where logout/login happens rapidly.
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN studentId TEXT");
    } catch {
      // Column already exists — safe to ignore
    }

    // CRITICAL FIX: Add subjectId so exams can be filtered by the student's
    // enrolled subjects, preventing students from seeing exams for subjects
    // they don't take (e.g. a student who doesn't do Fine Art shouldn't see
    // Fine Art exam papers even if they're in the same class/arm).
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN subjectId TEXT");
    } catch {
      // Column already exists — safe to ignore
    }

    // Migration: Add assessmentType to submissions table
    try {
      await this.db.execute("ALTER TABLE submissions ADD COLUMN assessmentType TEXT DEFAULT 'CBT'");
    } catch { /* exists */ }

    // Migration: Add assessmentType + allowFileUpload to exams table
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN assessmentType TEXT DEFAULT 'CBT'");
    } catch { /* exists */ }
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN allowFileUpload INTEGER DEFAULT 0");
    } catch { /* exists */ }

    // Migration: Add targetArmIds to exams table
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN targetArmIds TEXT");
    } catch { /* exists */ }

    // Migration: Add isComplete to exams table (atomicity protection)
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN isComplete INTEGER DEFAULT 1");
    } catch { /* exists */ }

    // Migration: Add status to exams table (published / unpublished tracking)
    try {
      await this.db.execute("ALTER TABLE exams ADD COLUMN status TEXT DEFAULT 'PUBLISHED'");
    } catch { /* exists */ }

    // Migration: Add questionType + filePrompt to questions table
    try {
      await this.db.execute("ALTER TABLE questions ADD COLUMN questionType TEXT DEFAULT 'MCQ'");
    } catch { /* exists */ }
    try {
      await this.db.execute("ALTER TABLE questions ADD COLUMN filePrompt TEXT");
    } catch { /* exists */ }

    // Migration: Add openAnswer to answers table
    try {
      await this.db.execute("ALTER TABLE answers ADD COLUMN openAnswer TEXT");
    } catch { /* exists */ }

    // Migration: Add examTitle and subjectName to submissions table
    try {
      await this.db.execute("ALTER TABLE submissions ADD COLUMN examTitle TEXT");
    } catch { /* exists */ }
    try {
      await this.db.execute("ALTER TABLE submissions ADD COLUMN subjectName TEXT");
    } catch { /* exists */ }
    try {
      await this.db.execute("ALTER TABLE submissions ADD COLUMN cbtMaxScore REAL");
    } catch { /* exists */ }
    try {
      await this.db.execute("ALTER TABLE submissions ADD COLUMN practicalMaxScore REAL");
    } catch { /* exists */ }

    // Migration: Add hasTransitionedToPractical to exam_sessions table
    try {
      await this.db.execute("ALTER TABLE exam_sessions ADD COLUMN hasTransitionedToPractical INTEGER DEFAULT 0");
    } catch { /* exists */ }

    // Bug fix: Add scoreValue column to questions table for existing users
    // Without this, saving questions fails with "no column named scoreValue"
    try {
      await this.db.execute("ALTER TABLE questions ADD COLUMN scoreValue REAL DEFAULT 1");
    } catch {
      // Column already exists — safe to ignore
    }

    // Migration: Add notifications table
    try {
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          studentId TEXT NOT NULL,
          type TEXT NOT NULL,
          examId TEXT,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          reason TEXT,
          score REAL,
          maxScore REAL,
          percentage REAL,
          isRead INTEGER DEFAULT 0,
          isDeleted INTEGER DEFAULT 0,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          metadata_json TEXT
        )
      `);
    } catch {
      // Table already exists — safe to ignore
    }

    // Migration: Add isDeleted column if upgrading existing DB
    try {
      await this.db.execute("ALTER TABLE notifications ADD COLUMN isDeleted INTEGER DEFAULT 0");
    } catch {
      // Column already exists — safe to ignore
    }
  }

  async queueSubmission(submission: any) {
    const db = await this.getDb();
    let examTitle: string | null = null;
    let subjectName: string | null = null;
    let maxScore: number | null = null;
    let cbtMaxScore: number | null = null;
    let practicalMaxScore: number | null = null;
    try {
      const examRows: any[] = await db.select("SELECT title, subjectName, totalScore FROM exams WHERE id = ?", [submission.examId]);
      if (examRows && examRows.length > 0) {
        examTitle = examRows[0].title;
        subjectName = examRows[0].subjectName;
        maxScore = examRows[0].totalScore;
      }
      const scoreRows: any[] = await db.select(`
        SELECT 
          (SELECT SUM(scoreValue) FROM questions WHERE examId = ? AND (questionType IS NULL OR questionType != 'PRACTICAL')) as cbtMax,
          (SELECT SUM(scoreValue) FROM questions WHERE examId = ? AND questionType = 'PRACTICAL') as practicalMax
      `, [submission.examId, submission.examId]);
      if (scoreRows && scoreRows.length > 0) {
        cbtMaxScore = scoreRows[0].cbtMax;
        practicalMaxScore = scoreRows[0].practicalMax;
      }
    } catch {}

    await db.execute(
      "INSERT INTO submissions (id, examId, studentId, status, submissionMethod, answers_json, startedAt, assessmentType, examTitle, subjectName, maxScore, cbtMaxScore, practicalMaxScore) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        submission.id,
        submission.examId,
        submission.studentId,
        "pending_sync",
        submission.submissionMethod || "NORMAL",
        JSON.stringify(submission.answers),
        submission.startedAt ?? new Date().toISOString(),
        submission.assessmentType ?? "CBT",
        examTitle,
        subjectName,
        maxScore,
        cbtMaxScore,
        practicalMaxScore,
      ]
    );

    // CRITICAL: Immediately purge the completed assessment paper and its draft sessions from local cache.
    // This ensures the assessment card vanishes immediately from Test & Exam Hub and Assignment Hub,
    // preventing resitting even if the exam is still within its active date span period.
    try {
      await db.execute("DELETE FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId = ?)", [submission.examId]);
      await db.execute("DELETE FROM questions WHERE examId = ?", [submission.examId]);
      await db.execute("DELETE FROM exams WHERE id = ? AND (studentId = ? OR studentId IS NULL)", [submission.examId, submission.studentId]);
      await db.execute("DELETE FROM exam_sessions WHERE examId = ? AND studentId = ?", [submission.examId, submission.studentId]);
      await db.execute("DELETE FROM answers WHERE examId = ? AND studentId = ?", [submission.examId, submission.studentId]);
      console.log(`[CBT] Purged local exam cache for completed exam ${submission.examId} (student ${submission.studentId}).`);
    } catch (purgeErr) {
      console.warn("[CBT] Error purging completed exam from local cache:", purgeErr);
    }
  }

  async getPendingSubmissions() {
    const db = await this.getDb();
    return db.select("SELECT * FROM submissions WHERE status = 'pending_sync'");
  }

  async updateQueuedSubmissionAnswers(submissionId: string, answers: any[]) {
    const db = await this.getDb();
    await db.execute(
      "UPDATE submissions SET answers_json = ? WHERE id = ?",
      [JSON.stringify(answers), submissionId]
    );
  }

  async markAsSynced(submissionId: string, score?: number, percentage?: number) {
    const db = await this.getDb();
    await db.execute(
      "UPDATE submissions SET status = 'synced', syncedAt = CURRENT_TIMESTAMP, score = ?, percentage = ? WHERE id = ?",
      [score ?? null, percentage ?? null, submissionId]
    );
  }

  /**
   * Returns all submissions (pending + synced) so the UI reflects
   * newly submitted exams immediately without waiting for server sync.
   */
  async getSubmissions(studentId?: string) {
    const db = await this.getDb();
    if (studentId) {
      return db.select(`
        SELECT s.*,
               COALESCE(e.title, s.examTitle, 'Assessment') as examTitle,
               COALESCE(e.subjectName, s.subjectName, 'General') as subjectName,
               COALESCE(e.totalScore, s.maxScore, 100) as maxScore,
               COALESCE(e.assessmentType, s.assessmentType, 'CBT') as assessmentType,
               COALESCE(s.cbtMaxScore, (SELECT SUM(q.scoreValue) FROM questions q WHERE q.examId = s.examId AND (q.questionType IS NULL OR q.questionType != 'PRACTICAL'))) as cbtMaxScore,
               COALESCE(s.practicalMaxScore, (SELECT SUM(q.scoreValue) FROM questions q WHERE q.examId = s.examId AND q.questionType = 'PRACTICAL')) as practicalMaxScore
        FROM submissions s
        LEFT JOIN exams e ON s.examId = e.id
        WHERE s.studentId = ?
        ORDER BY s.createdAt DESC
      `, [studentId]);
    }
    return db.select(`
      SELECT s.*,
             COALESCE(e.title, s.examTitle, 'Assessment') as examTitle,
             COALESCE(e.subjectName, s.subjectName, 'General') as subjectName,
             COALESCE(e.totalScore, s.maxScore, 100) as maxScore,
             COALESCE(e.assessmentType, s.assessmentType, 'CBT') as assessmentType,
             COALESCE(s.cbtMaxScore, (SELECT SUM(q.scoreValue) FROM questions q WHERE q.examId = s.examId AND (q.questionType IS NULL OR q.questionType != 'PRACTICAL'))) as cbtMaxScore,
             COALESCE(s.practicalMaxScore, (SELECT SUM(q.scoreValue) FROM questions q WHERE q.examId = s.examId AND q.questionType = 'PRACTICAL')) as practicalMaxScore
      FROM submissions s
      LEFT JOIN exams e ON s.examId = e.id
      ORDER BY s.createdAt DESC
    `);
  }

  async getSavedAnswers(
    studentId: string,
    examId: string
  ): Promise<{ questionId: string; selectedOptionId?: string | null; openAnswer?: string | null }[]> {
    const db = await this.getDb();
    return db.select(
      "SELECT questionId, selectedOptionId, openAnswer FROM answers WHERE examId = ? AND studentId = ?",
      [examId, studentId]
    );
  }

  async saveMcqAnswer(
    studentId: string,
    examId: string,
    questionId: string,
    selectedOptionId: string
  ): Promise<void> {
    const db = await this.getDb();
    await db.execute(
      "INSERT OR REPLACE INTO answers (studentId, examId, questionId, selectedOptionId) VALUES (?, ?, ?, ?)",
      [studentId, examId, questionId, selectedOptionId]
    );
  }

  async saveOpenAnswer(
    studentId: string,
    examId: string,
    questionId: string,
    openAnswer: string
  ): Promise<void> {
    const db = await this.getDb();
    await db.execute(
      "INSERT OR REPLACE INTO answers (studentId, examId, questionId, openAnswer) VALUES (?, ?, ?, ?)",
      [studentId, examId, questionId, openAnswer]
    );
  }

  async getPracticalTransition(studentId: string, examId: string): Promise<boolean> {
    const db = await this.getDb();
    const session = (await db.select(
      "SELECT hasTransitionedToPractical FROM exam_sessions WHERE studentId = ? AND examId = ?",
      [studentId, examId]
    )) as any[];
    return Boolean(session[0]?.hasTransitionedToPractical);
  }

  async updateExamSession(
    studentId: string,
    examId: string,
    lastActiveIndex: number,
    timeLeftSeconds: number,
    hasTransitionedToPractical: number = 0
  ) {
    const db = await this.getDb();
    await db.execute(
      `INSERT INTO exam_sessions (studentId, examId, lastActiveIndex, timeLeftSeconds, hasTransitionedToPractical)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(studentId, examId) DO UPDATE SET
         lastActiveIndex = excluded.lastActiveIndex,
         timeLeftSeconds = excluded.timeLeftSeconds,
         hasTransitionedToPractical = CASE
           WHEN exam_sessions.hasTransitionedToPractical = 1 THEN 1
           ELSE excluded.hasTransitionedToPractical
         END,
         updatedAt = CURRENT_TIMESTAMP`,
      [studentId, examId, lastActiveIndex, timeLeftSeconds, hasTransitionedToPractical]
    );
  }

  async recordPracticalTransition(studentId: string, examId: string) {
    const db = await this.getDb();
    await db.execute(
      `INSERT INTO exam_sessions (studentId, examId, lastActiveIndex, timeLeftSeconds, hasTransitionedToPractical)
       VALUES (?, ?, 0, NULL, 1)
       ON CONFLICT(studentId, examId) DO UPDATE SET
         hasTransitionedToPractical = 1,
         updatedAt = CURRENT_TIMESTAMP`,
      [studentId, examId]
    );
  }

  /**
   * Grades an exam locally using options stored in SQLite.
   * This is the authoritative score source — avoids relying on round-trip to server.
   */
  async gradeExam(
    examId: string,
    answers: Record<string, string>
  ): Promise<{
    score: number;
    maxScore: number;
    percentage: number | null;
    cbtScore: number;
    cbtMaxScore: number;
    cbtPercentage: number;
    practicalMaxScore: number;
    totalMaxScore: number;
    isCbe: boolean;
  }> {
    const db = await this.getDb();

    const examRows: any[] = await db.select(
      "SELECT totalScore, assessmentType FROM exams WHERE id = ?",
      [examId]
    );
    const totalMaxScore: number = examRows[0]?.totalScore ?? 100;
    const rawType = (examRows[0]?.assessmentType || "CBT").toUpperCase().trim();
    const isCbe = rawType.endsWith("_CBE") || rawType === "CBE" || rawType.includes("COMBINED");
    const isCbp = !isCbe && (
      rawType.endsWith("_CBP") || rawType === "CBP" || rawType.includes("CBP") ||
      rawType.includes("PRACTICAL") || rawType === "ASSIGNMENT" || (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT"))
    );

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

    // Obtainable CBT score
    const cbtQRows: any[] = await db.select(
      "SELECT SUM(scoreValue) as sumVal FROM questions WHERE examId = ? AND (questionType IS NULL OR questionType != 'PRACTICAL')",
      [examId]
    );
    const sumCbtVal = Number(cbtQRows[0]?.sumVal) || 0;
    const cbtMaxScore = sumCbtVal > 0 ? sumCbtVal : (isCbe ? Math.round(totalMaxScore / 2) : totalMaxScore);

    // Obtainable Practical score
    const practicalQRows: any[] = await db.select(
      "SELECT SUM(scoreValue) as sumVal FROM questions WHERE examId = ? AND questionType = 'PRACTICAL'",
      [examId]
    );
    const sumPracticalVal = Number(practicalQRows[0]?.sumVal) || 0;
    const practicalMaxScore = sumPracticalVal > 0 ? sumPracticalVal : Math.max(0, totalMaxScore - cbtMaxScore);

    let score = 0;
    for (const [questionId, selectedOptionId] of Object.entries(answers)) {
      if (!selectedOptionId) continue;
      // Skip PRACTICAL questions — they are graded manually by the teacher
      const qTypeRows: any[] = await db.select("SELECT questionType FROM questions WHERE id = ?", [questionId]);
      if (qTypeRows[0]?.questionType === "PRACTICAL") continue;
      const rows: any[] = await db.select(
        `SELECT o.isCorrect, q.scoreValue
         FROM options o
         JOIN questions q ON o.questionId = q.id
         WHERE o.id = ? AND o.questionId = ?`,
        [selectedOptionId, questionId]
      );
      const row = rows[0];
      if (row && (row.isCorrect === 1 || row.isCorrect === true)) {
        score += Number(row.scoreValue) || 0;
      }
    }

    const cbtPercentage = cbtMaxScore > 0 ? Math.round((score / cbtMaxScore) * 100) : 0;
    const maxScore = isCbe ? cbtMaxScore : totalMaxScore;
    // For CBE, overall percentage is pending manual practical evaluation by examiner
    const percentage = isCbe ? null : (totalMaxScore > 0 ? Math.round((score / totalMaxScore) * 100) : 0);

    console.log(`[CBT] Client Grade: score=${score}, cbtMax=${cbtMaxScore}, cbt%=${cbtPercentage}%, totalMax=${totalMaxScore}, isCbe=${isCbe}, overallPct=${percentage}`);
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

  /**
   * Saves the locally-computed score so UI & history reflect it instantly.
   */
  async saveLocalScore(submissionId: string, score: number | null, maxScore: number, percentage: number | null) {
    const db = await this.getDb();
    await db.execute(
      "UPDATE submissions SET score = ?, maxScore = ?, percentage = ? WHERE id = ?",
      [score, maxScore, percentage, submissionId]
    );
  }

  /**
   * Saves an exam and its complete bundled questions and options with true upsert semantics,
   * scoped stale question purge, 100% deduplicated count verification, and atomic completion flag.
   */
  private saveExamLock: Promise<unknown> = Promise.resolve();

  /**
   * Public entry point. Saves are serialized so two overlapping syncs can never interleave
   * their SQLite writes (the old race that left questions with only some of their options).
   */
  saveExam(exam: any, questions: any[], studentId?: string) {
    const run = this.saveExamLock
      .catch(() => undefined)
      .then(() => this.saveExamUnlocked(exam, questions, studentId));
    this.saveExamLock = run;
    return run;
  }

  private async hasActiveSession(db: TauriDatabase, examId: string, studentId: string | null): Promise<boolean> {
    if (!studentId) return false;
    try {
      const rows: any[] = await db.select(
        "SELECT 1 FROM exam_sessions WHERE examId = ? AND studentId = ? LIMIT 1",
        [examId, studentId]
      );
      return Boolean(rows && rows.length > 0);
    } catch {
      return false;
    }
  }

  /**
   * True when the local vault holds fewer options (or fewer questions) for this exam than
   * the server just sent. Used to repair a damaged paper even while a session exists.
   */
  private async localOptionsIncomplete(db: TauriDatabase, examId: string, incomingQuestions: any[]): Promise<boolean> {
    try {
      const countRows: any[] = await db.select(
        "SELECT questionId, COUNT(*) as cnt FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId = ?) GROUP BY questionId",
        [examId]
      );
      const localCounts = new Map<string, number>(
        countRows.map((r: any): [string, number] => [String(r.questionId), Number(r.cnt) || 0])
      );
      const questionRows: any[] = await db.select("SELECT id FROM questions WHERE examId = ?", [examId]);
      const localQuestionIds = new Set<string>(questionRows.map((r: any) => String(r.id)));

      return incomingQuestions.some((q: any) => {
        if (!q || !q.id) return false;
        if (!localQuestionIds.has(String(q.id))) return true;
        const expected = (Array.isArray(q.options) ? q.options : []).filter((o: any) => o && o.id).length;
        return expected > (localCounts.get(String(q.id)) ?? 0);
      });
    } catch {
      return false;
    }
  }

  private async saveExamUnlocked(exam: any, questions: any[], studentId?: string) {
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      throw new Error(`[CBT] Refusing to save exam "${exam?.title}" (${exam?.id}): questions payload is empty or invalid.`);
    }

    // 1. Deduplicate incoming questions by ID
    const uniqueQuestionsMap = new Map<string, any>();
    for (const q of questions) {
      if (q && q.id) {
        uniqueQuestionsMap.set(String(q.id).trim(), q);
      }
    }
    const uniqueQuestions = Array.from(uniqueQuestionsMap.values());
    const expectedCount = uniqueQuestions.length;

    if (expectedCount === 0) {
      throw new Error(`[CBT] Refusing to save exam "${exam?.title}" (${exam?.id}): no valid question IDs found.`);
    }

    const db = await this.getDb();
    const subjectName = exam.subjectName || exam.subject?.name || "General";
    const subjectId = exam.subjectId || exam.subject?.id || null;
    const ownerStudentId = studentId ?? exam.studentId ?? null;

    // ACTIVE SESSION PROTECTION (User Fix #4):
    // If a student has an active / in-progress session for this exam, do NOT re-sync or overwrite questions!
    // Overwriting questions or flipping completeness while an assessment is being sat can disrupt candidate progress.
    if (ownerStudentId) {
      const activeSessionRows: any[] = await db.select(
        "SELECT 1 FROM exam_sessions WHERE examId = ? AND studentId = ? LIMIT 1",
        [exam.id, ownerStudentId]
      );
      const sessionActive = Boolean(activeSessionRows && activeSessionRows.length > 0);
      const needsOptionRepair = sessionActive
        ? await this.localOptionsIncomplete(db, exam.id, uniqueQuestions)
        : false;
      if (sessionActive && needsOptionRepair) {
        console.warn(
          `[CBT] Exam "${exam.title}" has an active session but its local options are incomplete. Repairing options without touching candidate progress.`
        );
      }
      if (sessionActive && !needsOptionRepair) {
        console.log(
          `[CBT] 🛡️ Active session in progress for student "${ownerStudentId}" on exam "${exam.title}" (${exam.id}). Preserving candidate progress and skipping question re-sync.`
        );
        return { skipped: true, activeSession: true };
      }
    }

    console.log(`[CBT] DB: Saving exam "${exam.title}" (${expectedCount} unique questions) | student="${ownerStudentId}"`);

    try {
      // 2. True Upsert for exams table (ON CONFLICT DO UPDATE).
      // Zero DELETE executed: avoids cascading deletes on exam_sessions and foreign key violations on submissions.
      // USER FIX #4: For new exams, starts as isComplete = 0.
      // For existing exams, preserve the current isComplete state (COALESCE(exams.isComplete, 0)) so a ready exam
      // doesn't flip back to 0 during re-sync.
      const targetArmIdsStr = Array.isArray(exam.targetArmIds)
        ? JSON.stringify(exam.targetArmIds)
        : (typeof exam.targetArmIds === "string" ? exam.targetArmIds : "[]");

      await db.execute(
        `INSERT INTO exams (
          id, title, subjectName, duration, totalScore, startTime, endTime, shuffleItems,
          classId, classArmId, schoolId, studentId, subjectId, assessmentType,
          allowFileUpload, targetArmIds, status, isComplete
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          subjectName = excluded.subjectName,
          duration = excluded.duration,
          totalScore = excluded.totalScore,
          startTime = excluded.startTime,
          endTime = excluded.endTime,
          shuffleItems = excluded.shuffleItems,
          classId = excluded.classId,
          classArmId = excluded.classArmId,
          schoolId = excluded.schoolId,
          studentId = excluded.studentId,
          subjectId = excluded.subjectId,
          assessmentType = excluded.assessmentType,
          allowFileUpload = excluded.allowFileUpload,
          targetArmIds = excluded.targetArmIds,
          status = excluded.status,
          isComplete = COALESCE(exams.isComplete, 0)`,
        [
          exam.id,
          exam.title,
          subjectName,
          exam.duration,
          exam.totalScore,
          exam.startAt ?? exam.startTime ?? null,
          exam.endAt ?? exam.endTime ?? null,
          exam.shuffleItems ? 1 : 0,
          exam.classId ?? null,
          exam.classArmId ?? null,
          exam.schoolId ?? null,
          ownerStudentId,
          subjectId,
          exam.assessmentType ?? "CBT",
          exam.allowFileUpload ? 1 : 0,
          targetArmIdsStr,
          exam.status ?? "PUBLISHED",
        ]
      );

      // 3. PARAMETERIZED STALE QUESTION & OPTION CLEANUP (User Fix #1, #5, #7):
      // Delete questions previously attached to this exam that no longer exist in the incoming unique payload.
      // Avoids raw string interpolation ('${q.id}') - uses bound ? parameters in batches of 50.
      // Also explicitly deletes child options before deleting questions to guarantee zero orphaned options.
      const existingQuestionRows: any[] = await db.select(
        "SELECT id FROM questions WHERE examId = ?",
        [exam.id]
      );
      const incomingIdSet = new Set(uniqueQuestions.map((q) => String(q.id)));
      const staleQuestionIds = existingQuestionRows
        .map((r: any) => String(r.id))
        .filter((id: string) => !incomingIdSet.has(id));

      if (staleQuestionIds.length > 0 && !(await this.hasActiveSession(db, exam.id, ownerStudentId))) {
        console.log(`[CBT] Purging ${staleQuestionIds.length} stale question(s) and child options for exam "${exam.title}"`);
        const BATCH_SIZE = 50;
        for (let i = 0; i < staleQuestionIds.length; i += BATCH_SIZE) {
          const batch = staleQuestionIds.slice(i, i + BATCH_SIZE);
          const placeholders = batch.map(() => "?").join(",");

          // Explicitly delete child options for these stale questions first (User Fix #5)
          await db.execute(
            `DELETE FROM options WHERE questionId IN (${placeholders})`,
            batch
          );

          // Delete stale questions with bound parameters
          await db.execute(
            `DELETE FROM questions WHERE examId = ? AND id IN (${placeholders})`,
            [exam.id, ...batch]
          );
        }
      }

      for (let i = 0; i < uniqueQuestions.length; i++) {
        const q = uniqueQuestions[i];
        const scoreVal = (q.scoreValue !== undefined && q.scoreValue !== null) ? Number(q.scoreValue) : 1;
        const rawExamType = (exam.assessmentType || 'CBT').toUpperCase().trim();
        const isExamCbp = rawExamType.endsWith('_CBP') || rawExamType === 'CBP' || rawExamType.includes('CBP') || rawExamType.includes('PRACTICAL') || rawExamType === 'ASSIGNMENT' || (rawExamType.startsWith('ASSIGNMENT') && !rawExamType.endsWith('_CBT'));
        const qType = q.questionType || (isExamCbp ? 'PRACTICAL' : 'MCQ');
        const orderIdx = (q.orderIndex !== undefined && q.orderIndex !== null) ? Number(q.orderIndex) : i + 1;

        await db.execute(
          `INSERT INTO questions (id, examId, body, imageUrl, orderIndex, scoreValue, questionType, filePrompt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             body = excluded.body,
             imageUrl = excluded.imageUrl,
             orderIndex = excluded.orderIndex,
             scoreValue = excluded.scoreValue,
             questionType = excluded.questionType,
             filePrompt = excluded.filePrompt`,
          [q.id, exam.id, q.body ?? "", q.imageUrl ?? null, orderIdx, scoreVal, qType, q.filePrompt ?? null]
        );

        // Options: purge old options for this specific question and re-insert fresh options
        const incomingOptionIds: string[] = (Array.isArray(q.options) ? q.options : [])
          .filter((o: any) => o && o.id)
          .map((o: any) => String(o.id));
        if (incomingOptionIds.length > 0) {
          // Only remove options that no longer exist on the server; never wipe the whole set first,
          // so there is no window where a question is left with missing options.
          const optionPlaceholders = incomingOptionIds.map(() => "?").join(",");
          await db.execute(
            `DELETE FROM options WHERE questionId = ? AND id NOT IN (${optionPlaceholders})`,
            [q.id, ...incomingOptionIds]
          );
        } else {
          await db.execute("DELETE FROM options WHERE questionId = ?", [q.id]);
        }
        const optionsList = Array.isArray(q.options) ? q.options : [];
        for (const opt of optionsList) {
          if (!opt || !opt.id) continue;
          await db.execute(
            `INSERT INTO options (id, questionId, body, imageUrl, label, isCorrect)
             VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               body = excluded.body,
               imageUrl = excluded.imageUrl,
               label = excluded.label,
               isCorrect = excluded.isCorrect`,
            [opt.id, q.id, opt.body ?? "", opt.imageUrl ?? null, opt.label ?? "", (opt.isCorrect === 1 || opt.isCorrect === true) ? 1 : 0]
          );
        }
      }

      // 5. Strict 100% unique question count integrity verification (User Fix #6)
      // Since questions are deduplicated first, savedCount === expectedCount is reliable and safe.
      const countRows: any[] = await db.select(
        "SELECT COUNT(*) as count FROM questions WHERE examId = ?",
        [exam.id]
      );
      const savedCount = Number(countRows[0]?.count ?? countRows[0]?.COUNT ?? countRows[0]?.["COUNT(*)"] ?? 0);

      if (savedCount < expectedCount) {
        throw new Error(
          `Integrity verification failed for exam "${exam.title}": expected ${expectedCount} unique questions, but only ${savedCount} were verified in vault.`
        );
      }

      // 5b. Option integrity: every option the server sent must now exist locally.
      const optionCountRows: any[] = await db.select(
        "SELECT questionId, COUNT(*) as cnt FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId = ?) GROUP BY questionId",
        [exam.id]
      );
      const storedOptionCounts = new Map<string, number>(
        optionCountRows.map((r: any): [string, number] => [String(r.questionId), Number(r.cnt) || 0])
      );
      const optionShortfalls = uniqueQuestions.filter((q: any) => {
        const expected = (Array.isArray(q.options) ? q.options : []).filter((o: any) => o && o.id).length;
        return expected > (storedOptionCounts.get(String(q.id)) ?? 0);
      });
      if (optionShortfalls.length > 0) {
        throw new Error(
          `Option integrity verification failed for exam "${exam.title}": ${optionShortfalls.length} question(s) are missing options in the local vault.`
        );
      }

      // 6. Atomicity completion flag: Flip isComplete = 1 now that all questions & options are verified
      await db.execute(
        "UPDATE exams SET isComplete = 1, syncAt = CURRENT_TIMESTAMP WHERE id = ?",
        [exam.id]
      );

      console.log(`[CBT] DB: Successfully verified exam "${exam.title}" (100% of ${savedCount}/${expectedCount} questions intact, isComplete=1).`);
      return { skipped: false, savedCount };
    } catch (err) {
      console.error(`[CBT] DB: Failed to save exam "${exam.title}":`, err);
      try {
        // Never leave a half-written paper marked as ready: hide it until a clean re-sync repairs it.
        const sessionExists = await this.hasActiveSession(db, exam.id, ownerStudentId);
        if (!sessionExists) {
          await db.execute("UPDATE exams SET isComplete = 0 WHERE id = ?", [exam.id]);
        }
      } catch {
        // best effort only
      }
      throw err;
    }
  }

  /**
   * Purges any corrupt, incomplete (isComplete = 0), or broken exam rows that have 0 questions,
   * preventing empty or partial cards from ever showing, while strictly protecting completed submissions
   * and in-progress candidate sessions. Also cleans orphan options and questions.
   */
  async cleanBrokenExams(studentId?: string) {
    const db = await this.getDb();
    try {
      // 1. Delete child options for incomplete exams (preserving active sessions & submissions)
      await db.execute(`
        DELETE FROM options WHERE questionId IN (
          SELECT id FROM questions WHERE examId IN (
            SELECT id FROM exams 
            WHERE (studentId = ? OR ? IS NULL)
              AND isComplete = 0
              AND id NOT IN (SELECT DISTINCT examId FROM submissions)
              AND id NOT IN (SELECT DISTINCT examId FROM exam_sessions)
          )
        )
      `, [studentId ?? null, studentId ?? null]);

      // 2. Delete questions for incomplete exams
      await db.execute(`
        DELETE FROM questions WHERE examId IN (
          SELECT id FROM exams 
          WHERE (studentId = ? OR ? IS NULL)
            AND isComplete = 0
            AND id NOT IN (SELECT DISTINCT examId FROM submissions)
            AND id NOT IN (SELECT DISTINCT examId FROM exam_sessions)
        )
      `, [studentId ?? null, studentId ?? null]);

      // 3. Delete incomplete or 0-question exams (protecting active sessions & submissions)
      await db.execute(`
        DELETE FROM exams 
        WHERE (studentId = ? OR ? IS NULL)
          AND (
            id NOT IN (SELECT DISTINCT examId FROM questions)
            OR isComplete = 0
          )
          AND id NOT IN (SELECT DISTINCT examId FROM submissions)
          AND id NOT IN (SELECT DISTINCT examId FROM exam_sessions)
      `, [studentId ?? null, studentId ?? null]);

      // 4. Sweep any residual orphan questions and orphan options in proper hierarchy
      await db.execute("DELETE FROM questions WHERE examId NOT IN (SELECT id FROM exams)");
      await db.execute("DELETE FROM options WHERE questionId NOT IN (SELECT id FROM questions)");
      console.log("[CBT] DB: Cleaned any empty, incomplete, or orphan assessment rows.");
    } catch (err) {
      console.warn("[CBT] DB: cleanBrokenExams notice:", err);
    }
  }

  /**
   * Purges assessments that were previously synced locally but have since been
   * unpublished, archived, or deleted on the portal by a teacher/administrator.
   * Protects any exam that already has a submitted result pending sync or locally recorded.
   */
  async reconcilePublishedExams(studentId: string, publishedExamIds: string[]) {
    const db = await this.getDb();
    try {
      const allLocalRows: any[] = await db.select(
        "SELECT id, title FROM exams WHERE (studentId = ? OR studentId IS NULL)",
        [studentId]
      );
      if (!allLocalRows || allLocalRows.length === 0) return;

      const validIdSet = new Set(publishedExamIds.map(id => String(id).trim()));
      const unpublishedExamIds = allLocalRows
        .map((r: any) => String(r.id).trim())
        .filter((id: string) => !validIdSet.has(id));

      if (unpublishedExamIds.length === 0) return;

      console.log(`[CBT] Reconciling: Found ${unpublishedExamIds.length} unpublished assessment(s) to purge:`, unpublishedExamIds);

      for (const examId of unpublishedExamIds) {
        // Protect if submission exists
        const subRows: any[] = await db.select(
          "SELECT 1 FROM submissions WHERE examId = ? LIMIT 1",
          [examId]
        );
        if (subRows && subRows.length > 0) {
          // Student already submitted — keep submission history, but mark exam as closed
          await db.execute("UPDATE exams SET status = 'CLOSED' WHERE id = ?", [examId]);
          continue;
        }

        // Safe to purge: delete options, questions, sessions, and exam
        await db.execute(
          "DELETE FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId = ?)",
          [examId]
        );
        await db.execute("DELETE FROM questions WHERE examId = ?", [examId]);
        await db.execute("DELETE FROM answers WHERE examId = ?", [examId]);
        await db.execute("DELETE FROM exam_sessions WHERE examId = ?", [examId]);
        await db.execute("DELETE FROM exams WHERE id = ?", [examId]);
        console.log(`[CBT] Purged unpublished assessment "${examId}" from local vault.`);
      }
    } catch (err) {
      console.warn("[CBT] Error during reconcilePublishedExams:", err);
    }
  }

  /**
   * Returns ONLY the exams that belong to this specific student and have questions verified intact.
   *
   * ISOLATION & INTEGRITY GUARANTEES:
   * 1. Every exam row is tagged with the studentId.
   * 2. Incomplete (isComplete = 0) or 0-question exams are strictly excluded.
   * 3. Submitted exams are excluded.
   * 4. Unpublished exams (status NOT in 'PUBLISHED', 'ACTIVE') are strictly excluded.
   */
  async getOfflineExams(studentId: string, classId?: string, classArmId?: string | null) {
    const db = await this.getDb();

    // Clean broken / 0-question exams first
    await this.cleanBrokenExams(studentId);

    // PRIMARY FILTER: Only exams tagged with this student's ID that HAVE NOT yet been submitted
    // AND have isComplete = 1, status is PUBLISHED or ACTIVE, and at least 1 verified question stored locally.
    const rows: any[] = await db.select(
      `SELECT e.*, (SELECT COUNT(*) FROM questions q WHERE q.examId = e.id) as questionCount
       FROM exams e
       WHERE (e.studentId = ? OR e.studentId IS NULL)
         AND (e.isComplete = 1 OR e.isComplete IS NULL)
         AND (e.status IN ('PUBLISHED', 'ACTIVE') OR e.status IS NULL)
         AND e.id NOT IN (SELECT examId FROM submissions WHERE studentId = ? AND examId IS NOT NULL)
         AND (SELECT COUNT(*) FROM questions q WHERE q.examId = e.id) > 0
       ORDER BY e.syncAt DESC`,
      [studentId, studentId]
    );

    // Belt-and-suspenders secondary filter in JavaScript to ensure absolute isolation and zero card leakage
    const submittedIds = await this.getSubmittedExamIds(studentId);
    const submittedIdSet = new Set(submittedIds.map((id) => String(id).trim()));
    const unsubmittedRows = rows.filter((r: any) => {
      const isUnsubmitted = !submittedIdSet.has(String(r.id).trim());
      const hasQuestions = Number(r.questionCount || 0) > 0;
      return isUnsubmitted && hasQuestions;
    });

    // SECONDARY FILTER: arm-visibility as a belt-and-suspenders check
    // (mirrors the server-side arm logic)
    return unsubmittedRows.filter((e: any) => {
      // Exam window elapsed: never show or allow an assessment past its closing time
      if (isExamWindowClosed(e)) return false;

      if (classId && e.classId && e.classId !== classId) return false;

      let targetArmIds: string[] = [];
      try {
        targetArmIds = e.targetArmIds
          ? (typeof e.targetArmIds === "string" ? JSON.parse(e.targetArmIds) : e.targetArmIds)
          : [];
      } catch {
        targetArmIds = [];
      }
      const isClassWide = !e.classArmId && targetArmIds.length === 0;

      if (classArmId) {
        return (
          e.classArmId === classArmId ||
          targetArmIds.includes(classArmId) ||
          isClassWide
        );
      } else {
        return isClassWide;
      }
    });
  }

  async getExamDetails(examId: string, studentId?: string) {
    const db = await this.getDb();
    const exam = await db.select("SELECT * FROM exams WHERE id = ?", [examId]);
    
    let lastActiveIndex = 0;
    let timeLeftSeconds = null;
    let hasTransitionedToPractical = false;

    if (studentId) {
      const sessionRows: any[] = await db.select(
        "SELECT lastActiveIndex, timeLeftSeconds, hasTransitionedToPractical FROM exam_sessions WHERE studentId = ? AND examId = ?",
        [studentId, examId]
      );
      if (sessionRows[0]) {
        lastActiveIndex = sessionRows[0].lastActiveIndex ?? 0;
        timeLeftSeconds = sessionRows[0].timeLeftSeconds ?? null;
        hasTransitionedToPractical = Boolean(sessionRows[0].hasTransitionedToPractical);
      }
    } else {
      lastActiveIndex = (exam as any[])[0]?.lastActiveIndex ?? 0;
      timeLeftSeconds = (exam as any[])[0]?.timeLeftSeconds ?? null;
    }

    const questions = await db.select(
      `SELECT q.*,
        (SELECT json_group_array(json_object('id', o.id, 'label', o.label, 'body', o.body, 'imageUrl', o.imageUrl, 'isCorrect', o.isCorrect))
         FROM options o WHERE o.questionId = q.id) as options_json
       FROM questions q
       WHERE q.examId = ?
       ORDER BY q.orderIndex ASC`,
      [examId]
    );

    return {
      exam: {
        ...(exam as any[])[0],
        lastActiveIndex,
        timeLeftSeconds,
        hasTransitionedToPractical,
      },
      questions: (questions as any[]).map((q) => {
        let options: any[] = [];
        try {
          const parsed = JSON.parse(q.options_json);
          options = Array.isArray(parsed)
            ? parsed
                .filter(Boolean)
                .filter((o: any) => o && o.id)
                .sort((a: any, b: any) => String(a.label ?? "").localeCompare(String(b.label ?? "")))
            : [];
        } catch {
          options = [];
        }
        return {
          ...q,
          options,
        };
      }),
    };
  }

  /**
   * Removes a local submission + saved answers when an admin resets the exam.
   * After clearing, the exam card becomes "Ready" again so the student can retake.
   */
  async clearSubmission(examId: string, studentId?: string) {
    const db = await this.getDb();
    if (studentId) {
      // NEVER delete a submission that is pending sync (awaiting upload to cloud)
      await db.execute(
        "DELETE FROM submissions WHERE examId = ? AND studentId = ? AND status != 'pending_sync'",
        [examId, studentId]
      );
      await db.execute("DELETE FROM answers WHERE examId = ? AND studentId = ?", [examId, studentId]);
      await db.execute("DELETE FROM exam_sessions WHERE examId = ? AND studentId = ?", [examId, studentId]);
    } else {
      await db.execute("DELETE FROM submissions WHERE examId = ? AND status != 'pending_sync'", [examId]);
      await db.execute("DELETE FROM answers WHERE examId = ?", [examId]);
      await db.execute("DELETE FROM exam_sessions WHERE examId = ?", [examId]);
      await db.execute(
        "UPDATE exams SET lastActiveIndex = 0, timeLeftSeconds = NULL WHERE id = ?",
        [examId]
      );
    }
  }

  /**
   * Clears ALL local data for this student on sign-out.
   *
   * IMPORTANT: We now only delete THIS student's exams (tagged with their studentId),
   * not the entire exam table. This avoids a race condition where the next student's
   * login-sync downloads their exams, and then a stale clear call wipes them out.
   *
   * Isolation is guaranteed by the studentId tag on every exam row — Student B's
   * exams are physically separate rows from Student A's, so this targeted delete
   * is safe and sufficient.
   *
   * Pending submissions are pushed BEFORE this is called (in handleLogout),
   * so we safely delete everything here.
   */
  async clearStudentData(studentId: string): Promise<void> {
    const db = await this.getDb();
    // 1. Clear active draft answers and in-progress sessions for this student
    await db.execute("DELETE FROM answers WHERE studentId = ?", [studentId]);
    await db.execute("DELETE FROM exam_sessions WHERE studentId = ?", [studentId]);
    // NOTE: We do NOT delete from `submissions`! Submissions are the persistent record
    // of completed examinations that prevent re-sitting an exam after logout/login.
    // Submissions are only cleared if explicitly reset by an examiner (via clearSubmission).

    // 2. Delete ONLY this student's cached exam papers (questions/options cascade via FK)
    await db.execute(
      "DELETE FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId IN (SELECT id FROM exams WHERE studentId = ?))",
      [studentId]
    );
    await db.execute(
      "DELETE FROM questions WHERE examId IN (SELECT id FROM exams WHERE studentId = ?)",
      [studentId]
    );
    await db.execute("DELETE FROM exams WHERE studentId = ?", [studentId]);
    console.log(`[CBT] Sign-out: cleared active session and exam cache for student ${studentId} (submissions preserved)`);
  }

  /**
   * Upserts submission records fetched from the server so the student's
   * history tab is populated immediately after sign-in (even for older exams).
   */
  async importSubmissions(submissions: {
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
  }[]): Promise<void> {
    const db = await this.getDb();
    for (const sub of submissions) {
      try {
        const finalStatus = sub.score !== null && sub.score !== undefined ? "GRADED" : (sub.status || "synced");

        // Check if a submission record already exists for this (examId, studentId)
        const existing: any[] = await db.select(
          "SELECT id FROM submissions WHERE examId = ? AND studentId = ?",
          [sub.examId, sub.studentId]
        );

        if (existing && existing.length > 0) {
          // Update existing row with new score, percentage, status, and metadata
          await db.execute(
            `UPDATE submissions
             SET score = ?, maxScore = ?, percentage = ?, status = ?, syncedAt = ?,
                 examTitle = COALESCE(?, examTitle), subjectName = COALESCE(?, subjectName),
                 assessmentType = COALESCE(?, assessmentType),
                 cbtMaxScore = COALESCE(?, cbtMaxScore),
                 practicalMaxScore = COALESCE(?, practicalMaxScore)
             WHERE examId = ? AND studentId = ?`,
            [
              sub.score ?? null,
              sub.maxScore ?? null,
              sub.percentage ?? null,
              finalStatus,
              sub.submittedAt,
              sub.examTitle ?? null,
              sub.subjectName ?? null,
              sub.assessmentType ?? null,
              sub.cbtMaxScore ?? null,
              sub.practicalMaxScore ?? null,
              sub.examId,
              sub.studentId,
            ]
          );
        } else {
          await db.execute(
            `INSERT INTO submissions
             (id, examId, studentId, status, submissionMethod, answers_json, score, maxScore, percentage, syncedAt, createdAt, assessmentType, examTitle, subjectName, cbtMaxScore, practicalMaxScore)
             VALUES (?, ?, ?, ?, 'NORMAL', '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              sub.id,
              sub.examId,
              sub.studentId,
              finalStatus,
              sub.score ?? null,
              sub.maxScore ?? null,
              sub.percentage ?? null,
              sub.submittedAt,
              sub.submittedAt,
              sub.assessmentType ?? 'CBT',
              sub.examTitle ?? 'Assessment',
              sub.subjectName ?? 'General',
              sub.cbtMaxScore ?? null,
              sub.practicalMaxScore ?? null
            ]
          );
        }

        // Ensure local exam cache is wiped for any assessment already submitted on the server
        await db.execute("DELETE FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId = ?)", [sub.examId]);
        await db.execute("DELETE FROM questions WHERE examId = ?", [sub.examId]);
        await db.execute("DELETE FROM exams WHERE id = ? AND (studentId = ? OR studentId IS NULL)", [sub.examId, sub.studentId]);
        await db.execute("DELETE FROM exam_sessions WHERE examId = ? AND studentId = ?", [sub.examId, sub.studentId]);
      } catch (e) {
        console.warn(`[CBT] importSubmissions: skipped ${sub.id}`, e);
      }
    }
    console.log(`[CBT] Imported / updated ${submissions.length} submission(s) from server.`);
  }

  /** Returns the set of examIds the student has a local submission for (both pending and synced). */
  async getSubmittedExamIds(studentId?: string): Promise<string[]> {
    const db = await this.getDb();
    if (studentId) {
      const rows: any[] = await db.select(
        "SELECT DISTINCT examId FROM submissions WHERE studentId = ?",
        [studentId]
      );
      return rows.map((r) => r.examId);
    }
    const rows: any[] = await db.select(
      "SELECT DISTINCT examId FROM submissions"
    );
    return rows.map((r) => r.examId);
  }

  /** Returns ONLY examIds that have been successfully synced to the cloud server. */
  async getSyncedExamIds(studentId?: string): Promise<string[]> {
    const db = await this.getDb();
    if (studentId) {
      const rows: any[] = await db.select(
        "SELECT DISTINCT examId FROM submissions WHERE studentId = ? AND status != 'pending_sync'",
        [studentId]
      );
      return rows.map((r) => r.examId);
    }
    const rows: any[] = await db.select(
      "SELECT DISTINCT examId FROM submissions WHERE status != 'pending_sync'"
    );
    return rows.map((r) => r.examId);
  }

  // ── Notification Center Methods ──────────────────────────────────────────

  /**
   * Retrieves all notifications for a student, newest first.
   */
  async getNotifications(studentId: string): Promise<any[]> {
    const db = await this.getDb();
    return db.select(
      "SELECT * FROM notifications WHERE studentId = ? AND (isDeleted IS NULL OR isDeleted = 0) ORDER BY createdAt DESC",
      [studentId]
    );
  }

  /**
   * Adds a notification with duplicate prevention.
   * Returns the notification ID if added, or null if duplicate.
   */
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
    const db = await this.getDb();
    const id = notification.id || `notif_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // De-duplication check: avoid adding exact duplicate notification for same student, type, examId, and reason/score
    let existing: any[] = [];
    if (notification.examId) {
      if (notification.type === "RETAKE_RESET") {
        existing = await db.select(
          "SELECT id FROM notifications WHERE studentId = ? AND type = ? AND examId = ? AND (reason = ? OR (reason IS NULL AND ? IS NULL))",
          [notification.studentId, notification.type, notification.examId, notification.reason ?? null, notification.reason ?? null]
        );
      } else if (notification.type === "GRADED") {
        existing = await db.select(
          "SELECT id FROM notifications WHERE studentId = ? AND type = ? AND examId = ? AND (score = ? OR (score IS NULL AND ? IS NULL))",
          [notification.studentId, notification.type, notification.examId, notification.score ?? null, notification.score ?? null]
        );
      }
    }

    if (existing && existing.length > 0) {
      return null; // Already notified (even if deleted/dismissed by user, never resurrect)
    }

    await db.execute(
      `INSERT INTO notifications (id, studentId, type, examId, title, message, reason, score, maxScore, percentage, isRead, isDeleted, createdAt, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
      [
        id,
        notification.studentId,
        notification.type,
        notification.examId ?? null,
        notification.title,
        notification.message,
        notification.reason ?? null,
        notification.score ?? null,
        notification.maxScore ?? null,
        notification.percentage ?? null,
        notification.createdAt ?? new Date().toISOString(),
        notification.metadata ? JSON.stringify(notification.metadata) : null,
      ]
    );

    return id;
  }

  async markNotificationAsRead(id: string): Promise<void> {
    const db = await this.getDb();
    await db.execute("UPDATE notifications SET isRead = 1 WHERE id = ?", [id]);
  }

  async markAllNotificationsAsRead(studentId: string): Promise<void> {
    const db = await this.getDb();
    await db.execute("UPDATE notifications SET isRead = 1 WHERE studentId = ?", [studentId]);
  }

  async deleteNotification(id: string): Promise<void> {
    const db = await this.getDb();
    await db.execute("UPDATE notifications SET isDeleted = 1 WHERE id = ?", [id]);
  }

  async clearNotifications(studentId: string): Promise<void> {
    const db = await this.getDb();
    await db.execute("UPDATE notifications SET isDeleted = 1 WHERE studentId = ?", [studentId]);
  }
}

export const cbtDb: CBTDatabase = isTauriRuntime()
  ? new CBTDatabase()
  : (new WebVaultDatabase() as unknown as CBTDatabase);
