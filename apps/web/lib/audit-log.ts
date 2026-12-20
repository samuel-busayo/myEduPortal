import { prisma, Prisma } from "@/lib/db";

const SENSITIVE_META_KEY_RE =
    /(password|hashed|encrypted|pin|secret|token|authorization|cookie|allergies|medical|summary|dataUrl|base64)/i;

export function sanitizeAuditMetadata(
    raw?: Record<string, unknown> | null,
    depth = 0
): Prisma.InputJsonValue | undefined {
    if (!raw || typeof raw !== "object" || depth > 3) return undefined;
    const out: Record<string, Prisma.InputJsonValue> = {};
    for (const [k, v] of Object.entries(raw)) {
        if (v === undefined || v === null) continue;
        if (SENSITIVE_META_KEY_RE.test(k)) continue;
        if (typeof v === "string") {
            out[k] = v.length > 500 ? `${v.slice(0, 497)}...` : v;
        } else if (typeof v === "number" || typeof v === "boolean") {
            out[k] = v;
        } else if (Array.isArray(v)) {
            out[k] = v
                .slice(0, 25)
                .map((item) =>
                    typeof item === "string" || typeof item === "number" || typeof item === "boolean"
                        ? item
                        : String(item)
                );
        } else if (typeof v === "object") {
            const nested = sanitizeAuditMetadata(v as Record<string, unknown>, depth + 1);
            if (nested) out[k] = nested;
        }
    }
    return Object.keys(out).length > 0 ? out : undefined;
}

type HeaderMap = Record<string, string | string[] | undefined>;
type HeaderSource = { get(name: string): string | null } | HeaderMap;

function readHeaderValue(hdrs: HeaderSource | null | undefined, key: string): string | null {
    if (!hdrs || typeof hdrs !== "object") return null;
    if (typeof (hdrs as { get?: unknown }).get === "function") {
        return (hdrs as { get(name: string): string | null }).get(key)?.trim() || null;
    }
    const target = key.toLowerCase();
    for (const [k, v] of Object.entries(hdrs as HeaderMap)) {
        if (k.toLowerCase() !== target) continue;
        if (Array.isArray(v)) return v[0]?.trim() || null;
        if (typeof v === "string") return v.trim() || null;
    }
    return null;
}

export function extractRequestMeta(
    req?: Request | Headers | { headers?: unknown } | HeaderMap | null
): {
    ipAddress: string | null;
    userAgent: string | null;
} {
    if (!req || typeof req !== "object") return { ipAddress: null, userAgent: null };
    const hdrs: HeaderSource =
        typeof (req as { get?: unknown }).get === "function"
            ? (req as { get(name: string): string | null })
            : "headers" in req &&
                req.headers !== null &&
                typeof req.headers === "object" &&
                !Array.isArray(req.headers)
              ? (req.headers as HeaderSource)
              : (req as HeaderMap);
    const forwarded = readHeaderValue(hdrs, "x-forwarded-for");
    const ipAddress =
        (forwarded ? forwarded.split(",")[0]?.trim() : null) ||
        readHeaderValue(hdrs, "x-real-ip") ||
        null;
    const rawUa = readHeaderValue(hdrs, "user-agent");
    const userAgent = rawUa && rawUa.length > 300 ? rawUa.slice(0, 300) : rawUa;
    return { ipAddress, userAgent };
}

export interface AuditLogInput {
    schoolId?: string | null;
    groupId?: string | null;
    actorUserId?: string | null;
    actorName?: string | null;
    actorEmail?: string | null;
    actorRole: string;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    metadata?: Record<string, unknown> | null;
}

/**
 * Writes an immutable append-only compliance record to `AuditLog`.
 * Always awaited in serverless routes so audit entries flush before response finalization,
 * while failing safely so transient logging errors never disrupt core workflows.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
    try {
        await prisma.auditLog.create({
            data: {
                schoolId: input.schoolId || null,
                groupId: input.groupId || null,
                actorUserId: input.actorUserId || null,
                actorName: input.actorName ? String(input.actorName).slice(0, 160) : null,
                actorEmail: input.actorEmail ? String(input.actorEmail).slice(0, 200) : null,
                actorRole: String(input.actorRole || "SYSTEM").toUpperCase(),
                action: String(input.action || "UNKNOWN").toUpperCase(),
                resourceType: String(input.resourceType || "System"),
                resourceId: input.resourceId ? String(input.resourceId).slice(0, 120) : null,
                ipAddress: input.ipAddress || null,
                userAgent: input.userAgent || null,
                metadata: sanitizeAuditMetadata(input.metadata),
            },
        });
    } catch (err) {
        console.error("[audit-log] Failed to persist audit entry:", input.action, err);
    }
}

function escapeCsvCell(val: unknown): string {
    const str = String(val ?? "");
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
}

export function serializeAuditLogsCsv(
    rows: Array<{
        id: string;
        createdAt: Date | string;
        action: string;
        resourceType: string;
        resourceId?: string | null;
        actorName?: string | null;
        actorEmail?: string | null;
        actorRole: string;
        schoolId?: string | null;
        ipAddress?: string | null;
        metadata?: unknown;
    }>
): string {
    const header = [
        "Timestamp (UTC)",
        "Audit ID",
        "Action",
        "Resource Type",
        "Resource ID",
        "Actor Role",
        "Actor Name",
        "Actor Email",
        "Campus / School ID",
        "IP Address",
        "Metadata",
    ].join(",");

    const lines = rows.map((r) =>
        [
            r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
            r.id,
            r.action,
            r.resourceType,
            r.resourceId || "",
            r.actorRole,
            r.actorName || "",
            r.actorEmail || "",
            r.schoolId || "",
            r.ipAddress || "",
            r.metadata ? JSON.stringify(r.metadata) : "",
        ]
            .map(escapeCsvCell)
            .join(",")
    );

    return [header, ...lines].join("\r\n");
}

