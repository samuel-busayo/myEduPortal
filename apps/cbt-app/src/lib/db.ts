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
  async getSubmissions(studentId?: string) {
    const db = await this.getDb();
    if (studentId) {
      return db.select(`
        SELECT s.*, e.title as examTitle, e.subjectName, e.totalScore as maxScore
        FROM submissions s
        LEFT JOIN exams e ON s.examId = e.id
        WHERE s.studentId = ?
        ORDER BY s.createdAt DESC
      `, [studentId]);
    }
    return db.select(`
      SELECT s.*, e.title as examTitle, e.subjectName, e.totalScore as maxScore
      FROM submissions s
      LEFT JOIN exams e ON s.examId = e.id
      ORDER BY s.createdAt DESC
    `);
  }

  async updateExamSession(studentId: string, examId: string, lastActiveIndex: number, timeLeftSeconds: number) {
    const db = await this.getDb();
    await db.execute(
      "INSERT OR REPLACE INTO exam_sessions (studentId, examId, lastActiveIndex, timeLeftSeconds) VALUES (?, ?, ?, ?)",
      [studentId, examId, lastActiveIndex, timeLeftSeconds]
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

    console.log(`[CBT] DB: Saving exam "${exam.title}" with subjectName="${subjectName}", classId="${exam.classId}", classArmId="${exam.classArmId}"`);

    // Bug 7: Wrap entire save in a transaction — either everything saves or nothing.
    // Prevents partial exam states (e.g. exam row saved but questions truncated).
    await db.execute("BEGIN");
    try {
      await db.execute(
        "INSERT OR REPLACE INTO exams (id, title, subjectName, duration, totalScore, startTime, endTime, shuffleItems, classId, classArmId, schoolId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          exam.id,
          exam.title,
          subjectName,
          exam.duration,
          exam.totalScore,
          exam.startAt ?? null,
          exam.endAt ?? null,
          exam.shuffleItems ? 1 : 0,
          exam.classId ?? null,
          exam.classArmId ?? null,
          exam.schoolId ?? null,
        ]
      );

      // First delete old questions/options (handles re-sync updates cleanly)
      await db.execute("DELETE FROM options WHERE questionId IN (SELECT id FROM questions WHERE examId = ?)", [exam.id]);
      await db.execute("DELETE FROM questions WHERE examId = ?", [exam.id]);

      console.log(`[CBT] DB: Saving ${questions.length} questions for exam "${exam.title}"...`);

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

      await db.execute("COMMIT");
      console.log(`[CBT] DB: Transaction committed for exam "${exam.title}".`);
    } catch (err) {
      await db.execute("ROLLBACK");
      console.error(`[CBT] DB: Transaction rolled back for exam "${exam.title}".`, err);
      throw err;
    }
  }

  /**
   * Returns only exams for the student's class and arm — prevents cross-class/arm
   * exam leakage on shared machines.
   *
   * Arm logic (mirrors the portal & API fix):
   *   - classArmId provided → show exams for this arm (classArmId match) AND class-wide (classArmId IS NULL)
   *   - No classArmId        → show class-wide exams only (classArmId IS NULL)
   *
   * Bug 2: Also returns questionCount via a subquery for display on exam cards.
   */
  async getOfflineExams(classId?: string, classArmId?: string | null) {
    const db = await this.getDb();

    // All rows from the exams table (filtered by classId if provided)
    // then apply the same arm-visibility logic as the server:
    //   arm student  → exam.classArmId = arm  OR  targetArmIds contains arm  OR  (classArmId IS NULL AND targetArmIds is empty)
    //   no-arm student → classArmId IS NULL AND targetArmIds is empty
    const rows: any[] = await db.select(
      `SELECT e.*, (SELECT COUNT(*) FROM questions q WHERE q.examId = e.id) as questionCount
       FROM exams e
       WHERE (e.classId = ? OR e.classId IS NULL)
       ORDER BY e.syncAt DESC`,
      [classId ?? ""]
    );

    return rows.filter((e: any) => {
      const targetArmIds: string[] = e.targetArmIds
        ? (typeof e.targetArmIds === "string" ? JSON.parse(e.targetArmIds) : e.targetArmIds)
        : [];
      const isClassWide = !e.classArmId && targetArmIds.length === 0;

      if (classArmId) {
        // Arm-specific student: see their arm's exam, multi-arm exams that include them, or class-wide
        return (
          e.classArmId === classArmId ||
          targetArmIds.includes(classArmId) ||
          isClassWide
        );
      } else {
        // No-arm student: only truly class-wide exams
        return isClassWide;
      }
    });
  }

  async getExamDetails(examId: string, studentId?: string) {
    const db = await this.getDb();
    const exam = await db.select("SELECT * FROM exams WHERE id = ?", [examId]);
    
    let lastActiveIndex = 0;
    let timeLeftSeconds = null;

    if (studentId) {
      const sessionRows: any[] = await db.select(
        "SELECT lastActiveIndex, timeLeftSeconds FROM exam_sessions WHERE studentId = ? AND examId = ?",
        [studentId, examId]
      );
      if (sessionRows[0]) {
        lastActiveIndex = sessionRows[0].lastActiveIndex ?? 0;
        timeLeftSeconds = sessionRows[0].timeLeftSeconds ?? null;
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
      },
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
  async clearSubmission(examId: string, studentId?: string) {
    const db = await this.getDb();
    if (studentId) {
      await db.execute("DELETE FROM submissions WHERE examId = ? AND studentId = ?", [examId, studentId]);
      await db.execute("DELETE FROM answers WHERE examId = ? AND studentId = ?", [examId, studentId]);
      await db.execute("DELETE FROM exam_sessions WHERE examId = ? AND studentId = ?", [examId, studentId]);
    } else {
      await db.execute("DELETE FROM submissions WHERE examId = ?", [examId]);
      await db.execute("DELETE FROM answers WHERE examId = ?", [examId]);
      await db.execute("DELETE FROM exam_sessions WHERE examId = ?", [examId]);
      await db.execute(
        "UPDATE exams SET lastActiveIndex = 0, timeLeftSeconds = NULL WHERE id = ?",
        [examId]
      );
    }
  }

  /**
   * Clears ALL local data on sign-out — student records AND all cached exams.
   * This is the nuclear option, but it's the only way to guarantee that
   * Student B never sees Student A's exams, regardless of class/arm differences.
   *
   * The next student's exams are re-downloaded fresh during the sign-in sync.
   * Pending submissions are pushed BEFORE this is called (in handleLogout),
   * so we safely delete everything here.
   */
  async clearStudentData(studentId: string): Promise<void> {
    const db = await this.getDb();
    // Clear student-specific records first
    await db.execute("DELETE FROM answers WHERE studentId = ?", [studentId]);
    await db.execute("DELETE FROM exam_sessions WHERE studentId = ?", [studentId]);
    await db.execute("DELETE FROM submissions WHERE studentId = ?", [studentId]);
    // Wipe the entire exam cache so the next student sees only their own exams.
    // Order matters: options → questions → exams (FK constraints)
    await db.execute("DELETE FROM options");
    await db.execute("DELETE FROM questions");
    await db.execute("DELETE FROM exams");
    console.log(`[CBT] Sign-out: cleared all local data and exam cache for student ${studentId}`);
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
  }[]): Promise<void> {
    const db = await this.getDb();
    for (const sub of submissions) {
      try {
        // Only insert if not already present (avoid overwriting pending_sync records)
        await db.execute(
          `INSERT OR IGNORE INTO submissions
           (id, examId, studentId, status, submissionMethod, answers_json, score, maxScore, percentage, syncedAt, createdAt)
           VALUES (?, ?, ?, 'synced', 'NORMAL', '[]', ?, ?, ?, ?, ?)`,
          [
            sub.id,
            sub.examId,
            sub.studentId,
            sub.score ?? null,
            sub.maxScore ?? null,
            sub.percentage ?? null,
            sub.submittedAt,
            sub.submittedAt,
          ]
        );
      } catch (e) {
        console.warn(`[CBT] importSubmissions: skipped ${sub.id}`, e);
      }
    }
    console.log(`[CBT] Imported ${submissions.length} submission(s) from server.`);
  }

  /** Returns the set of examIds the student has a local submission for. */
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
}

export const cbtDb = new CBTDatabase();
