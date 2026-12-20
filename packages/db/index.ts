import { Prisma, PrismaClient } from "@prisma/client";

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

/**
 * Executes a Prisma transaction under the restricted `myportal_tenant_rls` Postgres role
 * (which does NOT have BYPASSRLS) with `app.current_school_id` pinned locally to the transaction.
 * Enforces defense-in-depth Postgres Row-Level Security inside Supavisor Transaction Mode.
 */
export async function withTenantRls<T>(
  schoolId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: { maxWait?: number; timeout?: number }
): Promise<T> {
  const cleanSchoolId = String(schoolId || "").trim();
  if (!cleanSchoolId) {
    throw new Error("withTenantRls requires a non-empty schoolId.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE myportal_tenant_rls");
    await tx.$executeRaw`SELECT set_config('app.current_school_id', ${cleanSchoolId}, true)`;
    return fn(tx);
  }, options);
}

/**
 * Minimal StudentProfile projection safe for CBT auth/exam delivery payloads.
 * Intentionally excludes PII biodata (dateOfBirth, parentPhone, parentAddress, address, passportPhoto).
 */
export const STUDENT_EXAM_SELECT = {
  id: true,
  userId: true,
  schoolId: true,
  classId: true,
  classArmId: true,
  admissionNumber: true,
  firstName: true,
  lastName: true,
  middleName: true,
  status: true,
} as const;

/**
 * Option projection safe for student exam papers and offline caches.
 * Intentionally excludes `isCorrect` so answer keys never leave the server.
 */
export const SAFE_OPTION_SELECT = {
  id: true,
  questionId: true,
  body: true,
  imageUrl: true,
  label: true,
} as const;

/**
 * Question + Option projection safe for student CBT consumption.
 */
export const SAFE_QUESTION_FOR_STUDENT_SELECT = {
  id: true,
  body: true,
  imageUrl: true,
  orderIndex: true,
  scoreValue: true,
  questionType: true,
  filePrompt: true,
  options: {
    select: SAFE_OPTION_SELECT,
    orderBy: { label: "asc" as const },
  },
} as const;

export * from "@prisma/client";
