import Database from "@tauri-apps/plugin-sql";

/**
 * High-durability SQLite manager for the CBT engine.
 * Handles schema initialization and offline exam persistence.
 */
class CBTDatabase {
  private db: Database | null = null;

  async getDb() {
    if (!this.db) {
      this.db = await Database.load("sqlite:cbt_engine.db");
      await this.initSchema();
    }
    return this.db;
  }

  private async initSchema() {
    if (!this.db) return;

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
        syncAt DATETIME DEFAULT CURRENT_TIMESTAMP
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
        examId TEXT NOT NULL,
        questionId TEXT PRIMARY KEY,
        selectedOptionId TEXT,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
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
  }

  async queueSubmission(submission: any) {
    const db = await this.getDb();
    await db.execute(
      "INSERT INTO submissions (id, examId, studentId, status, submissionMethod, answers_json, startedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        submission.id,
        submission.examId,
        submission.studentId,
        "pending_sync",
        submission.submissionMethod || "NORMAL",
        JSON.stringify(submission.answers),
        submission.startedAt ?? new Date().toISOString(),
      ]
    );
  }

  async getPendingSubmissions() {
    const db = await this.getDb();
    return db.select("SELECT * FROM submissions WHERE status = 'pending_sync'");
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
  async getSubmissions() {
    const db = await this.getDb();
    return db.select(`
      SELECT s.*, e.title as examTitle, e.subjectName, e.totalScore as maxScore
      FROM submissions s
      LEFT JOIN exams e ON s.examId = e.id
      ORDER BY s.createdAt DESC
    `);
  }

  async updateExamSession(examId: string, lastActiveIndex: number, timeLeftSeconds: number) {
    const db = await this.getDb();
    await db.execute(
      "UPDATE exams SET lastActiveIndex = ?, timeLeftSeconds = ? WHERE id = ?",
      [lastActiveIndex, timeLeftSeconds, examId]
    );
  }

  /**
   * Grades an exam locally using options stored in SQLite.
   * This is the authoritative score source — avoids relying on round-trip to server.
   */
  async gradeExam(
    examId: string,
    answers: Record<string, string>
  ): Promise<{ score: number; maxScore: number; percentage: number }> {
    const db = await this.getDb();

    const examRows: any[] = await db.select(
      "SELECT totalScore FROM exams WHERE id = ?",
      [examId]
    );
    const maxScore: number = examRows[0]?.totalScore ?? 100;

    let score = 0;
    for (const [questionId, selectedOptionId] of Object.entries(answers)) {
      if (!selectedOptionId) continue;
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

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    console.log(`[CBT] Client Grade: ${score}/${maxScore} = ${percentage}%`);
    return { score, maxScore, percentage };
  }

  /**
   * Saves the locally-computed score so UI & history reflect it instantly.
   */
  async saveLocalScore(submissionId: string, score: number, maxScore: number, percentage: number) {
    const db = await this.getDb();
    await db.execute(
      "UPDATE submissions SET score = ?, maxScore = ?, percentage = ? WHERE id = ?",
      [score, maxScore, percentage, submissionId]
    );
  }

  async saveExam(exam: any, questions: any[]) {
    const db = await this.getDb();
    const subjectName = exam.subjectName || exam.subject?.name || "General";

    console.log(`[CBT] DB: Saving exam "${exam.title}" with subjectName="${subjectName}", classId="${exam.classId}"`);

    await db.execute(
      "INSERT OR REPLACE INTO exams (id, title, subjectName, duration, totalScore, startTime, endTime, shuffleItems, classId, schoolId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [exam.id, exam.title, subjectName, exam.duration, exam.totalScore, exam.startAt ?? null, exam.endAt ?? null, exam.shuffleItems ? 1 : 0, exam.classId ?? null, exam.schoolId ?? null]
    );

    console.log(`[CBT] DB: Exam saved. Now saving ${questions.length} questions...`);

    for (const q of questions) {
      await db.execute(
        "INSERT OR REPLACE INTO questions (id, examId, body, imageUrl, orderIndex, scoreValue) VALUES (?, ?, ?, ?, ?, ?)",
        [q.id, exam.id, q.body, q.imageUrl ?? null, q.orderIndex, q.scoreValue]
      );

      for (const opt of q.options) {
        await db.execute(
          "INSERT OR REPLACE INTO options (id, questionId, body, imageUrl, label, isCorrect) VALUES (?, ?, ?, ?, ?, ?)",
          [opt.id, q.id, opt.body, opt.imageUrl ?? null, opt.label, opt.isCorrect ? 1 : 0]
        );
      }
    }

    console.log(`[CBT] DB: All data saved for exam "${exam.title}".`);
  }

  /**
   * Returns only exams for the student's class — prevents cross-class exam leakage
   * on shared machines where multiple classes of students log in.
   * Falls back to returning all exams if classId is not provided (backwards compat).
   */
  async getOfflineExams(classId?: string) {
    const db = await this.getDb();
    if (classId) {
      // Primary filter: classId match.
      // Also show exams where classId is NULL (legacy records saved before this fix).
      return db.select(
        "SELECT * FROM exams WHERE classId = ? OR classId IS NULL ORDER BY syncAt DESC",
        [classId]
      );
    }
    return db.select("SELECT * FROM exams ORDER BY syncAt DESC");
  }

  async getExamDetails(examId: string) {
    const db = await this.getDb();
    const exam = await db.select("SELECT * FROM exams WHERE id = ?", [examId]);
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
      exam: (exam as any[])[0],
      questions: (questions as any[]).map((q) => ({
        ...q,
        options: JSON.parse(q.options_json),
      })),
    };
  }

  /**
   * Removes a local submission + saved answers when an admin resets the exam.
   * After clearing, the exam card becomes "Ready" again so the student can retake.
   */
  async clearSubmission(examId: string) {
    const db = await this.getDb();
    await db.execute("DELETE FROM submissions WHERE examId = ?", [examId]);
    await db.execute("DELETE FROM answers WHERE examId = ?", [examId]);
    // Reset any in-progress session state on the exam itself
    await db.execute(
      "UPDATE exams SET lastActiveIndex = 0, timeLeftSeconds = NULL WHERE id = ?",
      [examId]
    );
  }

  /** Returns the set of examIds the student has a local submission for. */
  async getSubmittedExamIds(): Promise<string[]> {
    const db = await this.getDb();
    const rows: any[] = await db.select(
      "SELECT DISTINCT examId FROM submissions"
    );
    return rows.map((r) => r.examId);
  }
}

export const cbtDb = new CBTDatabase();
