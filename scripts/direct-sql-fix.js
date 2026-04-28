const { Client } = require('pg');

const connectionString = "postgresql://postgres.iuylkjnxydwppyllwkme:%40Genalpha_123@db.iuylkjnxydwppyllwkme.supabase.co:5432/postgres";

async function fix() {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    console.log("Connected to Supabase.");
    
    console.log("Adding shuffleItems column...");
    await client.query('ALTER TABLE "Exam" ADD COLUMN IF NOT EXISTS "shuffleItems" BOOLEAN NOT NULL DEFAULT false;');
    console.log("✅ Column added successfully.");
    
  } catch (err) {
    console.error("Error:", err.message);
  } finally {
    await client.end();
  }
}

fix();
