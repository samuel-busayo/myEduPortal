const { PrismaClient } = require('@prisma/client');

async function fix() {
  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: "postgresql://postgres.iuylkjnxydwppyllwkme:%40Genalpha_123@db.iuylkjnxydwppyllwkme.supabase.co:5432/postgres"
      }
    }
  });

  try {
    console.log("Connected to Supabase via Prisma.");
    
    console.log("Adding shuffleItems column manually...");
    await prisma.$executeRawUnsafe('ALTER TABLE "Exam" ADD COLUMN IF NOT EXISTS "shuffleItems" BOOLEAN NOT NULL DEFAULT false;');
    console.log("✅ Column added safely.");
    
  } catch (err) {
    console.error("Error:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

fix();
