import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

/**
 * Normalizes runtime PostgreSQL connection URLs across serverless (Vercel) and API (Render) hosts.
 * Keeps build-time `DATABASE_URL` (e.g. session mode port 5432 for `prisma db push`) intact while
 * routing runtime Prisma queries through Supabase Supavisor Transaction Mode (port 6543 + pgbouncer)
 * so concurrent serverless invocations never exhaust Session Mode's 15-client pool_size limit.
 */
function buildRuntimeDatabaseUrl(rawUrl: string): string {
  if (!rawUrl) return rawUrl;

  try {
    const parsed = new URL(rawUrl);
    const isSupabasePooler = parsed.hostname.endsWith(".pooler.supabase.com");
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

    if (isSupabasePooler && (parsed.port === "" || parsed.port === "5432")) {
      parsed.port = "6543";
    }

    if (isSupabasePooler || parsed.port === "6543") {
      if (!parsed.searchParams.has("pgbouncer")) {
        parsed.searchParams.set("pgbouncer", "true");
      }
    }

    if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", isServerless ? "3" : "5");
    } else if (isServerless) {
      const configured = Number(parsed.searchParams.get("connection_limit"));
      if (Number.isFinite(configured) && configured > 3) {
        parsed.searchParams.set("connection_limit", "3");
      }
    }

    if (!parsed.searchParams.has("pool_timeout")) {
      parsed.searchParams.set("pool_timeout", "20");
    }
    if (!parsed.searchParams.has("connect_timeout")) {
      parsed.searchParams.set("connect_timeout", "20");
    }

    return parsed.toString();
  } catch {
    if (!rawUrl.includes("connection_limit=")) {
      const separator = rawUrl.includes("?") ? "&" : "?";
      return `${rawUrl}${separator}connection_limit=2&pool_timeout=20&connect_timeout=15`;
    }
    return rawUrl;
  }
}

function createPrismaClient() {
  const dbUrl = buildRuntimeDatabaseUrl(process.env.DATABASE_URL || "");

  return new PrismaClient({
    datasources: dbUrl ? { db: { url: dbUrl } } : undefined,
    log: ["error", "warn"],
  });
}

// Always persist the singleton so serverless warm invocations reuse one compact pool.
export const prisma = globalForPrisma.prisma ?? createPrismaClient();
globalForPrisma.prisma = prisma;

export * from "@prisma/client";
