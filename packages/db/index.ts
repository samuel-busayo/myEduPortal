import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
}

// Always persist the singleton — removing the dev-only guard that caused
// production Next.js to create a new PrismaClient (and connection pool)
// on every module evaluation, exhausting Supabase's 15-connection limit.
export const prisma = globalForPrisma.prisma ?? createPrismaClient();
globalForPrisma.prisma = prisma;

export * from "@prisma/client";
