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

    // Phase 2.2: Design Local Schema
    // 1. Exams Table
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS exams (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        subjectName TEXT NOT NULL,
        duration INTEGER NOT NULL,
        totalScore REAL NOT NULL,
        startTime DATETIME,
        endTime DATETIME,
        lastActiveIndex INTEGER DEFAULT 0,
        timeLeftSeconds INTEGER,
        syncAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Questions Table
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        examId TEXT NOT NULL,
        body TEXT NOT NULL,
        imageUrl TEXT,
        orderIndex INTEGER NOT NULL,
        scoreValue REAL NOT NULL,
        FOREIGN KEY (examId) REFERENCES exams (id) ON DELETE CASCADE
      );
    `);

    // 3. Options Table
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS options (
        id TEXT PRIMARY KEY,
        questionId TEXT NOT NULL,
        body TEXT NOT NULL,
        imageUrl TEXT,
        label TEXT NOT NULL,
        isCorrect BOOLEAN,
        FOREIGN KEY (questionId) REFERENCES questions (id) ON DELETE CASCADE
      );
    `);

    // 4. Submissions / Answers Table (Phase 2.3 logic)
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS answers (
        examId TEXT NOT NULL,
        questionId TEXT PRIMARY KEY,
        selectedOptionId TEXT,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (examId) REFERENCES exams (id) ON DELETE CASCADE
      );
    `);
    // 5. Submissions Table (Phase 2.5: Queue Management)
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS submissions (
        id TEXT PRIMARY KEY,
        examId TEXT NOT NULL,
        studentId TEXT NOT NULL,
        status TEXT DEFAULT 'pending_sync',
        answers_json TEXT NOT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        syncedAt DATETIME,
        FOREIGN KEY (examId) REFERENCES exams (id)
      );
    `);
  }

  async queueSubmission(submission: any) {
    const db = await this.getDb();
    await db.execute(
        "INSERT INTO submissions (id, examId, studentId, status, answers_json) VALUES (?, ?, ?, ?, ?)",
        [submission.id, submission.examId, submission.studentId, 'pending_sync', JSON.stringify(submission.answers)]
    );
  }

  async getPendingSubmissions() {
    const db = await this.getDb();
    return db.select("SELECT * FROM submissions WHERE status = 'pending_sync'");
  }

  async markAsSynced(submissionId: string) {
    const db = await this.getDb();
    await db.execute(
        "UPDATE submissions SET status = 'synced', syncedAt = CURRENT_TIMESTAMP WHERE id = ?",
        [submissionId]
    );
  }

  async updateExamSession(examId: string, lastActiveIndex: number, timeLeftSeconds: number) {
    const db = await this.getDb();
    await db.execute(
        "UPDATE exams SET lastActiveIndex = ?, timeLeftSeconds = ? WHERE id = ?",
        [lastActiveIndex, timeLeftSeconds, examId]
    );
  }

  async saveExam(exam: any, questions: any[]) {
    const db = await this.getDb();
    
    // Use a transaction for atomic sync
    await db.execute("BEGIN TRANSACTION");
    try {
        await db.execute(
            "INSERT OR REPLACE INTO exams (id, title, subjectName, duration, totalScore) VALUES (?, ?, ?, ?, ?)",
            [exam.id, exam.title, exam.subjectName, exam.duration, exam.totalScore]
        );

        for (const q of questions) {
            await db.execute(
                "INSERT OR REPLACE INTO questions (id, examId, body, imageUrl, orderIndex, scoreValue) VALUES (?, ?, ?, ?, ?, ?)",
                [q.id, exam.id, q.body, q.imageUrl, q.orderIndex, q.scoreValue]
            );

            for (const opt of q.options) {
                await db.execute(
                    "INSERT OR REPLACE INTO options (id, questionId, body, imageUrl, label, isCorrect) VALUES (?, ?, ?, ?, ?, ?)",
                    [opt.id, q.id, opt.body, opt.imageUrl, opt.label, opt.isCorrect]
                );
            }
        }
        await db.execute("COMMIT");
    } catch (e) {
        await db.execute("ROLLBACK");
        throw e;
    }
  }

  async getOfflineExams() {
    const db = await this.getDb();
    return db.select("SELECT * FROM exams ORDER BY syncAt DESC");
  }

  async getExamDetails(examId: string) {
    const db = await this.getDb();
    const exam = await db.select("SELECT * FROM exams WHERE id = ?", [examId]);
    const questions = await db.select(`
        SELECT q.*, 
        (SELECT json_group_array(json_object('id', o.id, 'label', o.label, 'body', o.body, 'imageUrl', o.imageUrl, 'isCorrect', o.isCorrect)) 
         FROM options o WHERE o.questionId = q.id) as options_json
        FROM questions q 
        WHERE q.examId = ? 
        ORDER BY q.orderIndex ASC`, 
        [examId]
    );

    return {
        exam: exam[0] as any,
        questions: (questions as any[]).map(q => ({
            ...q,
            options: JSON.parse(q.options_json)
        }))
    };
  }
}

export const cbtDb = new CBTDatabase();
