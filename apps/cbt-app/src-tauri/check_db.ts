const Database = require('better-sqlite3');

try {
  const db = new Database('cbt_engine.db', { fileMustExist: true });
  console.log("DB connection successful");
  const options = db.prepare('SELECT isCorrect FROM options LIMIT 5').all();
  console.log("Options isCorrect sample:", options);
  
  const submissions = db.prepare('SELECT id, status, score, percentage FROM submissions').all();
  console.log("Submissions state:", submissions);
  
  // also check exam schemas
  const table_info = db.prepare("PRAGMA table_info('options')").all();
  console.log("Options schema:", table_info);
  
  db.close();
} catch (e) {
  console.error("Error connecting to sqlite:", e);
}
