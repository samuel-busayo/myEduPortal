import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

function createPrismaClient() {
  let dbUrl = process.env.DATABASE_URL || "";

  // If the database URL does not specify a connection limit, enforce safe connection pooling:
  // connection_limit=7, pool_timeout=20, connect_timeout=15.
  // This strictly prevents Supabase's "FATAL: (EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15"
  // which previously exhausted connection slots and caused sudden freezes across frontend-backend interactions.
  if (dbUrl && !dbUrl.includes("connection_limit=")) {
    const separator = dbUrl.includes("?") ? "&" : "?";
    dbUrl = `${dbUrl}${separator}connection_limit=7&pool_timeout=20&connect_timeout=15`;
  }

  return new PrismaClient({
    datasources: dbUrl ? { db: { url: dbUrl } } : undefined,
    // Only log warnings and errors. "query" logging in development synchronously dumps hundreds of queries
    // to Windows stdout, adding up to 70% I/O latency and blocking event loop ticks.
    log: ["error", "warn"],
  });
}

// Always persist the singleton — removing the dev-only guard that caused
// production Next.js to create a new PrismaClient (and connection pool)
// on every module evaluation, exhausting Supabase's 15-connection limit.
export const prisma = globalForPrisma.prisma ?? createPrismaClient();
globalForPrisma.prisma = prisma;

export * from "@prisma/client";
