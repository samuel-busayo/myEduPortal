import crypto from "crypto";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/db";
import { getCbtJwtSecret } from "@/lib/env-secrets";
import { authenticatePortalApiRequest, getPortalAuthSecret } from "@/lib/portal-token";

export type CbtAuthResult =
    | {
          ok: true;
          studentId: string;
          schoolId: string;
          isInternal: boolean;
      }
    | { ok: false; status: number; error: string };

/**
 * Authenticates requests to `/api/cbt/*` supporting:
 * 1) Trusted server-to-server internal secret (e.g. Render worker forwarding attachment offload)
 * 2) Unified Portal Bearer token / NextAuth cookie (`STUDENT`, `ADMIN`, `DIRECTOR`, `SUPERADMIN`)
 * 3) Legacy CBT HS256 JWT issued by `/api/cbt/auth`
 */
export async function authenticateCbtStudentRequest(
    req: Request,
    expectedStudentId?: string | null
): Promise<CbtAuthResult> {
    const internalSecret = req.headers.get("x-internal-api-secret")?.trim();
    const configuredInternal = process.env.INTERNAL_API_SECRET?.trim();
    if (configuredInternal && internalSecret && internalSecret.length === configuredInternal.length) {
        try {
            if (crypto.timingSafeEqual(Buffer.from(internalSecret), Buffer.from(configuredInternal))) {
                if (!expectedStudentId) {
                    return { ok: false, status: 400, error: "studentId required for internal CBT call." };
                }
                const student = await prisma.studentProfile.findUnique({
                    where: { id: expectedStudentId },
                    select: { id: true, schoolId: true },
                });
                if (!student) {
                    return { ok: false, status: 404, error: "Student not found." };
                }
                return { ok: true, studentId: student.id, schoolId: student.schoolId, isInternal: true };
            }
        } catch {
            // Fall through to normal auth
        }
    }

    const portalAuth = await authenticatePortalApiRequest(req, [
        "STUDENT",
        "ADMIN",
        "DIRECTOR",
        "SUPERADMIN",
    ]);

    if (portalAuth.ok) {
        const u = portalAuth.context.user;
        if (u.role === "STUDENT") {
            if (!u.studentProfileId || !u.schoolId) {
                return { ok: false, status: 403, error: "Student profile not bound." };
            }
            if (expectedStudentId && expectedStudentId !== u.studentProfileId) {
                return { ok: false, status: 403, error: "Forbidden: student identity mismatch." };
            }
            return {
                ok: true,
                studentId: u.studentProfileId,
                schoolId: u.schoolId,
                isInternal: false,
            };
        }

        if (!expectedStudentId) {
            return { ok: false, status: 400, error: "studentId required." };
        }
        const target = await prisma.studentProfile.findUnique({
            where: { id: expectedStudentId },
            select: { id: true, schoolId: true, school: { select: { groupId: true } } },
        });
        if (!target) {
            return { ok: false, status: 404, error: "Student not found." };
        }
        const allowed =
            u.role === "SUPERADMIN" ||
            (u.role === "DIRECTOR" && u.groupId && target.school?.groupId === u.groupId) ||
            (u.schoolId && target.schoolId === u.schoolId);
        if (!allowed) {
            return { ok: false, status: 403, error: "Forbidden: student belongs to another institution." };
        }
        return {
            ok: true,
            studentId: target.id,
            schoolId: target.schoolId,
            isInternal: false,
        };
    }

    const authHeader = req.headers.get("authorization") || req.headers.get("Authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
        const rawToken = authHeader.slice(7).trim();
        try {
            const payload = jwt.verify(rawToken, getCbtJwtSecret()) as any;
            const jwtStudentId = String(payload?.studentId || "").trim();
            const jwtSchoolId = String(payload?.schoolId || "").trim();
            if (jwtStudentId && jwtSchoolId) {
                if (expectedStudentId && expectedStudentId !== jwtStudentId) {
                    return { ok: false, status: 403, error: "Forbidden: student identity mismatch." };
                }
                const student = await prisma.studentProfile.findFirst({
                    where: { id: jwtStudentId, schoolId: jwtSchoolId },
                    select: { id: true, schoolId: true },
                });
                if (!student) {
                    return { ok: false, status: 401, error: "Invalid student CBT session." };
                }
                return {
                    ok: true,
                    studentId: student.id,
                    schoolId: student.schoolId,
                    isInternal: false,
                };
            }
        } catch {
            // Invalid CBT JWT
        }
    }

    return { ok: false, status: 401, error: "Unauthorized CBT request." };
}

export function signLocalCbtUploadSignature(params: {
    schoolId: string;
    examId: string;
    fileName: string;
    exp: number;
}): string {
    const data = `${params.schoolId}:${params.examId}:${params.fileName}:${params.exp}`;
    return crypto.createHmac("sha256", getPortalAuthSecret()).update(data).digest("hex");
}

export function verifyLocalCbtUploadSignature(params: {
    schoolId: string;
    examId: string;
    fileName: string;
    expRaw: string | null;
    sigRaw: string | null;
}): boolean {
    const exp = Number(params.expRaw || 0);
    const sig = String(params.sigRaw || "").trim();
    if (!Number.isFinite(exp) || exp < Date.now() || !sig) return false;
    const expected = signLocalCbtUploadSignature({
        schoolId: params.schoolId,
        examId: params.examId,
        fileName: params.fileName,
        exp,
    });
    if (expected.length !== sig.length) return false;
    try {
        return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
    } catch {
        return false;
    }
}

