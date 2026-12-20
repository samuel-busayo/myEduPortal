import express, { Request, Response } from "express";
import cors from "cors";
import crypto from "crypto";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

const DEV_ONLY_INSECURE_SECRET = "schmgt-dev-only-insecure-api-secret-do-not-use-in-prod";

function getConfiguredApiSecrets(): string[] {
    const candidates = [
        process.env.PORTAL_APP_AUTH_SECRET,
        process.env.NEXTAUTH_SECRET,
        process.env.CBT_JWT_SECRET,
        process.env.INTERNAL_API_SECRET,
    ]
        .map((v) => v?.trim())
        .filter((v): v is string => Boolean(v));
    if (candidates.length > 0) return Array.from(new Set(candidates));
    if (process.env.NODE_ENV === "production") {
        throw new Error(
            "Security configuration error: PORTAL_APP_AUTH_SECRET, NEXTAUTH_SECRET, CBT_JWT_SECRET, or INTERNAL_API_SECRET must be configured in production."
        );
    }
    return [DEV_ONLY_INSECURE_SECRET];
}

function toBase64Url(input: string | Buffer): string {
    return Buffer.from(input)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
}

function fromBase64Url(input: string): Buffer {
    const padLength = (4 - (input.length % 4)) % 4;
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLength);
    return Buffer.from(padded, "base64");
}

function signCbtBearerToken(claims: Record<string, any>, ttlSeconds = 4 * 60 * 60): string {
    const secret = getConfiguredApiSecrets()[0]!;
    const now = Math.floor(Date.now() / 1000);
    const full = { ...claims, iat: now, exp: now + ttlSeconds };
    const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const payload = toBase64Url(JSON.stringify(full));
    const sig = toBase64Url(crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest());
    return `${header}.${payload}.${sig}`;
}

function verifyBearerJwt(req: Request): Record<string, any> | null {
    const authHeader = String(req.headers.authorization || "").trim();
    if (!authHeader.toLowerCase().startsWith("bearer ")) return null;
    const raw = authHeader.slice(7).trim();
    const parts = raw.split(".");
    if (parts.length !== 3) return null;
    const [h, p, s] = parts;
    if (!h || !p || !s) return null;

    let actualSig: Buffer;
    try {
        actualSig = fromBase64Url(s);
    } catch {
        return null;
    }

    const secrets = getConfiguredApiSecrets();
    let verified = false;
    for (const secret of secrets) {
        const expected = crypto.createHmac("sha256", secret).update(`${h}.${p}`).digest();
        if (actualSig.length === expected.length && crypto.timingSafeEqual(actualSig, expected)) {
            verified = true;
            break;
        }
    }
    if (!verified) return null;

    try {
        const parsed = JSON.parse(fromBase64Url(p).toString("utf8"));
        const now = Math.floor(Date.now() / 1000);
        if (!parsed || typeof parsed !== "object" || (parsed.exp && parsed.exp < now)) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

async function authenticateStudentRequest(
    req: Request,
    expectedStudentId?: string | null
): Promise<
    | { ok: true; student: { id: string; schoolId: string; classId: string; classArmId: string | null } }
    | { ok: false; status: number; error: string }
> {
    const claims = verifyBearerJwt(req);
    if (!claims) {
        return { ok: false, status: 401, error: "Unauthorized. Missing or invalid bearer token." };
    }

    const tokenRole = String(claims.role || (claims.studentId ? "STUDENT" : "")).toUpperCase();
    const claimedUserId = typeof claims.sub === "string" ? claims.sub : typeof claims.userId === "string" ? claims.userId : null;
    const claimedStudentId = typeof claims.studentId === "string" ? claims.studentId : null;

    if (tokenRole === "STUDENT" || claimedStudentId) {
        const student = claimedStudentId
            ? await prisma.studentProfile.findUnique({
                  where: { id: claimedStudentId },
                  select: { id: true, schoolId: true, classId: true, classArmId: true },
              })
            : claimedUserId
              ? await prisma.studentProfile.findUnique({
                    where: { userId: claimedUserId },
                    select: { id: true, schoolId: true, classId: true, classArmId: true },
                })
              : null;

        if (!student) {
            return { ok: false, status: 401, error: "Student account not found." };
        }
        if (expectedStudentId && expectedStudentId !== student.id) {
            return { ok: false, status: 403, error: "Forbidden: student identity mismatch." };
        }
        return { ok: true, student };
    }

    if (["ADMIN", "DIRECTOR", "SUPERADMIN"].includes(tokenRole) && expectedStudentId) {
        const target = await prisma.studentProfile.findUnique({
            where: { id: expectedStudentId },
            select: {
                id: true,
                schoolId: true,
                classId: true,
                classArmId: true,
                school: { select: { groupId: true } },
            },
        });
        if (!target) {
            return { ok: false, status: 404, error: "Student not found." };
        }
        const allowed =
            tokenRole === "SUPERADMIN" ||
            (tokenRole === "DIRECTOR" && claims.groupId && target.school?.groupId === claims.groupId) ||
            (claims.schoolId && target.schoolId === claims.schoolId);
        if (!allowed) {
            return { ok: false, status: 403, error: "Forbidden: cross-tenant access denied." };
        }
        return {
            ok: true,
            student: {
                id: target.id,
                schoolId: target.schoolId,
                classId: target.classId,
                classArmId: target.classArmId,
            },
        };
    }

    return { ok: false, status: 403, error: "Forbidden." };
}

function isAllowedCorsOrigin(origin?: string): boolean {
    if (!origin) return true; // Native Rust/Tauri HTTP clients omit Origin
    const clean = origin.trim();
    if (!clean || clean === "null") return false;
    if (
        clean === "tauri://localhost" ||
        clean === "http://tauri.localhost" ||
        clean === "https://tauri.localhost" ||
        clean === "capacitor://localhost"
    ) {
        return true;
    }
    try {
        const parsed = new URL(clean);
        const host = parsed.hostname.toLowerCase();
        const proto = parsed.protocol.toLowerCase();
        if ((proto === "http:" || proto === "https:") && (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost"))) {
            return true;
        }
        if (proto !== "https:") return false;
        if (
            host === "schmgtportal.com" ||
            host.endsWith(".schmgtportal.com") ||
            /^schmgtportal(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(host)
        ) {
            return true;
        }
    } catch {
        return false;
    }
    return false;
}

// ── Prisma Singleton ─────────────────────────────────────────────────────────
// CRITICAL: Never call `new PrismaClient()` inside a request handler.
// Supabase session mode limits connections to 15. One client per process.
// @repo/db already exports a global singleton — use it directly.
import { prisma } from "@repo/db";

app.use(
    cors({
        origin: (origin, callback) => {
            if (isAllowedCorsOrigin(origin)) {
                callback(null, true);
            } else {
                callback(null, false);
            }
        },
        credentials: true,
    })
);
app.use(express.json({ limit: "50mb" }));

const RAW_PORTAL_URL = process.env.PORTAL_BASE_URL || "https://schmgtportal.com";
const PORTAL_BASE_URL = RAW_PORTAL_URL.replace(/schmgtportal\.app/gi, "schmgtportal.com").replace(/\/+$/, "");

function parseInlineDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } | null {
    if (!dataUrl || !dataUrl.startsWith("data:")) return null;
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(5, commaIdx);
    const isBase64 = header.includes(";base64");
    const mimeType = header.split(";")[0] || "application/octet-stream";
    const payload = dataUrl.slice(commaIdx + 1);
    try {
        const buffer = isBase64
            ? Buffer.from(payload, "base64")
            : Buffer.from(decodeURIComponent(payload), "utf-8");
        return { mimeType, buffer };
    } catch {
        return null;
    }
}

function deduplicateOpenAnswerJson(
    openAnswer: string | null,
    replacementUrl?: string | null
): { cleanedOpenAnswer: string | null; extractedDataUrl: string | null; extractedFileName: string | null } {
    if (!openAnswer) return { cleanedOpenAnswer: null, extractedDataUrl: null, extractedFileName: null };
    const trimmed = openAnswer.trim();
    if (!trimmed.startsWith("{")) {
        return { cleanedOpenAnswer: openAnswer, extractedDataUrl: null, extractedFileName: null };
    }
    try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object" && parsed.__multiTool && parsed.fileAttachment && typeof parsed.fileAttachment === "object") {
            const rawDataUrl = typeof parsed.fileAttachment.dataUrl === "string" ? parsed.fileAttachment.dataUrl : "";
            const extractedDataUrl = rawDataUrl.startsWith("data:") ? rawDataUrl : null;
            const extractedFileName = typeof parsed.fileAttachment.name === "string" ? parsed.fileAttachment.name : null;
            const safeReplacement =
                replacementUrl && !replacementUrl.startsWith("data:")
                    ? replacementUrl
                    : !rawDataUrl.startsWith("data:")
                        ? rawDataUrl
                        : "";
            return {
                cleanedOpenAnswer: JSON.stringify({
                    ...parsed,
                    fileAttachment: {
                        ...parsed.fileAttachment,
                        dataUrl: safeReplacement,
                    },
                }),
                extractedDataUrl,
                extractedFileName,
            };
        }
    } catch {
        // Ignore malformed JSON
    }
    return { cleanedOpenAnswer: openAnswer, extractedDataUrl: null, extractedFileName: null };
}

async function uploadBufferViaPortalSignedUrl(params: {
    buffer: Buffer;
    mimeType: string;
    fileName: string;
    examId: string;
    studentId: string;
    authHeader?: string;
}): Promise<string | null> {
    try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (process.env.INTERNAL_API_SECRET?.trim()) {
            headers["x-internal-api-secret"] = process.env.INTERNAL_API_SECRET.trim();
        } else if (params.authHeader) {
            headers["Authorization"] = params.authHeader;
        }
        const presignRes = await fetch(`${PORTAL_BASE_URL}/api/cbt/attachments/presigned`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                examId: params.examId,
                studentId: params.studentId,
                fileName: params.fileName,
                fileSize: params.buffer.byteLength,
                supportsBlobFailover: true,
            }),
        });
        if (!presignRes.ok) return null;
        const presignData: any = await presignRes.json();
        if (!presignData?.signedUrl) return null;

        const putRes = await fetch(presignData.signedUrl, {
            method: "PUT",
            headers: {
                "Content-Type": params.mimeType || "application/octet-stream",
                ...(presignData.signedHeaders || {}),
            },
            body: new Uint8Array(params.buffer),
        });
        if (!putRes.ok) return null;

        if (presignData.provider === "local" || presignData.provider === "vercel-blob") {
            const localJson: any = await putRes.json().catch(() => null);
            return localJson?.publicUrl || localJson?.storagePath || localJson?.url || null;
        }
        return presignData.publicUrl || null;
    } catch (err) {
        console.warn("[cbt-submit] Signed storage offload skipped, using deduplicated fallback:", err);
        return null;
    }
}

async function sanitizeAnswerForApi(
    ans: { openAnswer: string | null; fileUploadUrl: string | null; fileUploadName: string | null },
    context: { examId: string; studentId: string; authHeader?: string }
) {
    const initial = deduplicateOpenAnswerJson(ans.openAnswer);
    let finalFileUrl = ans.fileUploadUrl || initial.extractedDataUrl || null;
    const finalFileName = ans.fileUploadName || initial.extractedFileName || (finalFileUrl ? "practical-attachment" : null);

    if (finalFileUrl && finalFileUrl.startsWith("data:")) {
        const decoded = parseInlineDataUrl(finalFileUrl);
        if (decoded) {
            const uploadedUrl = await uploadBufferViaPortalSignedUrl({
                buffer: decoded.buffer,
                mimeType: decoded.mimeType,
                fileName: finalFileName || "practical-attachment",
                examId: context.examId,
                studentId: context.studentId,
                authHeader: context.authHeader,
            });
            if (uploadedUrl) {
                finalFileUrl = uploadedUrl;
            }
        }
    }

    const { cleanedOpenAnswer } = deduplicateOpenAnswerJson(initial.cleanedOpenAnswer, finalFileUrl);
    return {
        openAnswer: cleanedOpenAnswer,
        fileUploadUrl: finalFileUrl,
        fileUploadName: finalFileName,
    };
}

app.get("/health", (req: Request, res: Response) => {
    res.json({
        status: "ok",
        service: "SchMgtPortal-Heavy-Backend"
    });
});


/**
 * PHASE 2.5: CBT SUBMISSION ENGINE
 * Safely accepts offline-generated exam results with idempotent deduplication.
 */
app.post("/api/cbt/submissions", async (req: Request, res: Response) => {
    try {
        const { submissionId, examId, studentId, answers, submittedAt, startedAt, submissionMethod } = req.body;
        const auth = await authenticateStudentRequest(req, studentId ? String(studentId) : null);
        if (!auth.ok) {
            return res.status(auth.status).json({ error: auth.error });
        }
        const verifiedStudentId = auth.student.id;

        // 1. Deduplication Safety Check — by submissionId
        const existingById = await prisma.examSubmission.findUnique({
            where: { id: submissionId }
        });
        if (existingById) {
            return res.status(409).json({ message: "Duplicate submission ignored.", id: submissionId });
        }

        // Also check by the unique (examId, studentId) pair
        const existingByPair = await prisma.examSubmission.findUnique({
            where: { examId_studentId: { examId, studentId: verifiedStudentId } }
        });
        if (existingByPair && (existingByPair.status === "SUBMITTED" || existingByPair.status === "GRADED")) {
            console.log(`[cbt-submit] Student ${verifiedStudentId} already submitted exam ${examId}. Returning existing.`);
            return res.status(409).json({ message: "Student already submitted this exam.", id: existingByPair.id });
        }

        const student = auth.student;

        // 3. Batch fetch exam metadata + only winning options for grading OUTSIDE the transaction
        const [exam, questions] = await Promise.all([
            prisma.exam.findFirst({
                where: { id: examId, schoolId: student.schoolId },
                select: { totalScore: true, assessmentType: true, allowFileUpload: true }
            }),
            prisma.question.findMany({
                where: { examId },
                select: {
                    id: true,
                    scoreValue: true,
                    questionType: true,
                    options: {
                        where: { isCorrect: true },
                        select: { id: true, isCorrect: true }
                    }
                }
            })
        ]);

        if (!exam) {
            return res.status(404).json({ error: "Exam not found." });
        }

        const rawType = (exam.assessmentType || "CBT").toUpperCase().trim();
        const hasPracticalQ = questions.some(q => (q.questionType || "").toUpperCase() === "PRACTICAL");
        const hasMcqQ = questions.some(q => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL");
        const isCbe = rawType.endsWith("_CBE") || rawType === "CBE" || rawType.includes("COMBINED") || (hasPracticalQ && hasMcqQ);
        const isCbp = !isCbe && (
            rawType.endsWith("_CBP") || rawType === "CBP" || rawType.includes("CBP") ||
            rawType.includes("PRACTICAL") || rawType === "ASSIGNMENT" ||
            (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT")) ||
            Boolean(exam.allowFileUpload && !rawType.endsWith("_CBT") && rawType !== "CBT") ||
            (hasPracticalQ && !hasMcqQ)
        );
        const hasPractical = isCbp || isCbe;

        const qMap = new Map(questions.map(q => [q.id, q]));
        const correctOptionMap = new Map(
            questions.map(q => [q.id, q.options.find(o => o.isCorrect === true || (o as any).isCorrect === 1)])
        );
        const validQuestionIds = new Set(questions.map(q => q.id));

        let totalScore = 0;
        const rawMappedAnswers: {
            questionId: string;
            selectedOptionId: string | null;
            isCorrect: boolean | null;
            openAnswer: string | null;
            fileUploadUrl: string | null;
            fileUploadName: string | null;
        }[] = [];

        for (const a of (answers || [])) {
            if (!a || !a.questionId || !validQuestionIds.has(a.questionId)) continue;
            const q = qMap.get(a.questionId);
            const correctOpt = correctOptionMap.get(a.questionId);
            const isPracticalQ = (q?.questionType || "").toUpperCase() === "PRACTICAL" || !!a.openAnswer || !!a.fileUploadUrl || isCbp;
            const isMcq = !isPracticalQ;
            const isCorrect = isMcq && !isCbp && Boolean(correctOpt && a.selectedOptionId === correctOpt.id);
            if (isCorrect && q && !isCbp) {
                totalScore += (q.scoreValue || 0);
            }
            rawMappedAnswers.push({
                questionId: a.questionId,
                selectedOptionId: a.selectedOptionId || null,
                isCorrect: isPracticalQ ? null : isCorrect,
                openAnswer: a.openAnswer || null,
                fileUploadUrl: a.fileUploadUrl || null,
                fileUploadName: a.fileUploadName || null,
            });
        }

        // Deduplicate & offload Base64 attachments OUTSIDE the Prisma transaction
        const authHeader = req.headers.authorization;
        const mappedAnswers = await Promise.all(
            rawMappedAnswers.map(async (ans) => {
                if (!ans.openAnswer && !ans.fileUploadUrl) return ans;
                const sanitized = await sanitizeAnswerForApi(ans, { examId, studentId: verifiedStudentId, authHeader });
                return {
                    ...ans,
                    openAnswer: sanitized.openAnswer,
                    fileUploadUrl: sanitized.fileUploadUrl,
                    fileUploadName: sanitized.fileUploadName,
                };
            })
        );

        const cbtTotal = questions
            .filter(q => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
            .reduce((acc, q) => acc + (q.scoreValue || 0), 0);
        const cbtMaxScore = cbtTotal > 0 ? cbtTotal : (isCbe ? Math.round((exam.totalScore || 100) / 2) : (exam.totalScore || 100));
        const practicalMaxScore = isCbe ? Math.max(0, (exam.totalScore || 100) - cbtMaxScore) : 0;
        const cbtPercentage = cbtMaxScore > 0 ? Math.round((totalScore / cbtMaxScore) * 100) : 0;
        const percentage = hasPractical ? null : (exam.totalScore > 0 ? Math.round((totalScore / exam.totalScore) * 100) : 0);
        function calculateGrade(pct: number): string {
            if (pct >= 75) return "A";
            if (pct >= 65) return "B";
            if (pct >= 55) return "C";
            if (pct >= 45) return "D";
            if (pct >= 40) return "E";
            return "F";
        }
        const grade = (hasPractical || percentage === null) ? null : calculateGrade(percentage);
        const submissionStatus = hasPractical ? "SUBMITTED" : "GRADED";
        const finalScore = isCbp ? null : totalScore;

        // 4. Fast, atomic database transaction with explicit timeout
        await prisma.$transaction(async (tx: any) => {
            const submission = await tx.examSubmission.upsert({
                where: { examId_studentId: { examId, studentId: verifiedStudentId } },
                update: {
                    startedAt: startedAt ? new Date(startedAt) : (submittedAt ? new Date(submittedAt) : new Date()),
                    submittedAt: submittedAt ? new Date(submittedAt) : new Date(),
                    status: submissionStatus,
                    syncStatus: "SYNCED",
                    submissionMethod: submissionMethod || "NORMAL",
                    score: finalScore,
                    percentage,
                    grade,
                    rejectionReason: null,
                    rejectedAt: null,
                    rejectedBy: null,
                },
                create: {
                    id: submissionId,
                    examId,
                    studentId: verifiedStudentId,
                    schoolId: student.schoolId,
                    startedAt: startedAt ? new Date(startedAt) : (submittedAt ? new Date(submittedAt) : new Date()),
                    submittedAt: submittedAt ? new Date(submittedAt) : new Date(),
                    status: submissionStatus,
                    syncStatus: "SYNCED",
                    submissionMethod: submissionMethod || "NORMAL",
                    score: finalScore,
                    percentage,
                    grade,
                    rejectionReason: null,
                    rejectedAt: null,
                    rejectedBy: null,
                }
            });

            // Wipe previous answers and bulk-insert new answers in ONE query
            await tx.examAnswer.deleteMany({ where: { submissionId: submission.id } });
            if (mappedAnswers.length > 0) {
                await tx.examAnswer.createMany({
                    data: mappedAnswers.map(ans => ({
                        ...ans,
                        submissionId: submission.id,
                    }))
                });
            }
        }, { timeout: 30000, maxWait: 10000 });

        console.log(`[cbt-submit] Submission processed: ${submissionId} (status: ${submissionStatus}, score: ${finalScore}, answers: ${mappedAnswers.length})`);
        return res.status(201).json({
            success: true,
            id: submissionId,
            score: finalScore,
            percentage,
            grade,
            status: submissionStatus,
            grading: isCbp ? undefined : {
                score: finalScore,
                maxScore: exam.totalScore || 100,
                percentage,
                cbtScore: totalScore,
                cbtMaxScore,
                cbtPercentage,
                practicalMaxScore,
                totalMaxScore: exam.totalScore || 100,
                isCbe,
            },
        });
    } catch (error: any) {
        console.error("[cbt-submit] Failed to process submission:", error);
        return res.status(500).json({ error: "Failed to process submission." });
    }
});

/**
 * CBT APP: Provisioning Endpoint
 * Resolves school identity for the one-time app binding.
 */
app.get("/api/cbt/provision/:subdomain", async (req: Request, res: Response) => {
    console.log(`[CBT] Provisioning request for: ${req.params.subdomain}`);
    try {
        const cleanSub = String(req.params.subdomain || "").trim().toLowerCase();
        console.log(`[CBT] DB Client initialized for: ${cleanSub}`);

        // 1. Check if subdomain belongs to a Multi-Campus SchoolGroup
        const group = await prisma.schoolGroup.findUnique({
            where: { subdomain: cleanSub },
            select: {
                subdomain: true,
                name: true,
                logoUrl: true,
                themePrimary: true,
                campuses: {
                    where: { status: "ACTIVE" },
                    select: { id: true, name: true, campusName: true }
                }
            }
        });

        if (group) {
            console.log(`[CBT] SchoolGroup found: ${group.name} (${group.campuses.length} campuses)`);
            return res.json({
                isMultiCampus: true,
                subdomain: group.subdomain,
                name: group.name,
                logoUrl: group.logoUrl,
                themePrimary: group.themePrimary,
                campuses: group.campuses.map(c => ({
                    id: c.id,
                    name: c.name,
                    campusName: c.campusName || "Main Campus"
                }))
            });
        }

        // 2. Fallback to single School lookup (inheriting Group logo/theme when part of a SchoolGroup)
        let school = await prisma.school.findUnique({
            where: { subdomain: cleanSub },
            select: {
                subdomain: true,
                name: true,
                logoUrl: true,
                themePrimary: true,
                group: { select: { logoUrl: true, themePrimary: true } },
            }
        });

        if (!school) {
            school = await prisma.school.findFirst({
                where: { subdomain: { equals: cleanSub, mode: "insensitive" } },
                select: {
                    subdomain: true,
                    name: true,
                    logoUrl: true,
                    themePrimary: true,
                    group: { select: { logoUrl: true, themePrimary: true } },
                }
            });
        }

        if (!school) {
            console.warn(`[CBT] School not found: ${cleanSub}`);
            return res.status(404).json({ error: "School not found. Please verify your School ID." });
        }

        console.log(`[CBT] Single School found: ${school.name}`);
        res.setHeader("Cache-Control", "no-store");
        return res.json({
            subdomain: school.subdomain,
            name: school.name,
            logoUrl: school.logoUrl || school.group?.logoUrl || null,
            themePrimary: school.themePrimary || school.group?.themePrimary || null,
        });
    } catch (error) {
        console.error(`[CBT] Provisioning error:`, error);
        return res.status(500).json({ error: "Server error during provisioning." });
    }
});

/**
 * CBT APP: Student Auth Endpoint
 * Verifies student credentials and returns a JWT/session.
 */
app.post("/api/cbt/auth", async (req: Request, res: Response) => {
    try {
        const { subdomain, admissionNumber, pin, campusId } = req.body;

        const cleanSubdomain = String(subdomain || "").trim().toLowerCase();
        const cleanAdmission = String(admissionNumber || "").trim();
        const cleanPin = String(pin || "").trim();
        const cleanCampusId = String(campusId || "").trim();

        if (!cleanSubdomain || !cleanAdmission || !cleanPin) {
            return res.status(400).json({ error: "Missing required fields." });
        }

        // 1. Resolve the tenant scope.
        //    - Multi-campus group  -> the student MUST be scoped to one specific campus.
        //      Admission numbers are generated per campus (STD/yy/0001), so the same number
        //      can exist in several campuses of one group. Matching across the whole group
        //      would pick an arbitrary campus's student.
        //    - Single school       -> match on the school subdomain as before.
        const group = await prisma.schoolGroup.findFirst({
            where: { subdomain: { equals: cleanSubdomain, mode: "insensitive" } },
            select: {
                id: true,
                campuses: { where: { status: "ACTIVE" }, select: { id: true } }
            }
        });

        let schoolScope: any;
        if (group) {
            if (!cleanCampusId) {
                return res.status(400).json({
                    error: "Please select your campus.",
                    code: "CAMPUS_REQUIRED"
                });
            }
            if (!group.campuses.some(c => c.id === cleanCampusId)) {
                return res.status(400).json({
                    error: "The selected campus is not available. Please choose your campus again.",
                    code: "CAMPUS_INVALID"
                });
            }
            schoolScope = { id: cleanCampusId, groupId: group.id };
        } else {
            schoolScope = { subdomain: { equals: cleanSubdomain, mode: "insensitive" } };
        }

        // 2. Resolve student by admission number within the resolved school/campus
        const student = await prisma.studentProfile.findFirst({
            where: {
                admissionNumber: { equals: cleanAdmission, mode: "insensitive" },
                user: { school: schoolScope }
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        schoolId: true,
                        hashedPassword: true,           // needed for bcrypt verification
                        school: { select: { name: true } }
                    }
                },
                class: { select: { name: true } },
                classArm: { select: { name: true } }
            }
        });

        if (!student) {
            return res.status(401).json({ error: "Invalid admission number or school." });
        }

        // 3. Verify PIN/password against stored bcrypt hash
        const user = student.user as any;
        const hashedPassword = user.hashedPassword;
        if (!hashedPassword) {
            return res.status(401).json({ error: "Account not set up. Please contact your school admin." });
        }
        const passwordValid = await bcrypt.compare(pin, hashedPassword);
        if (!passwordValid) {
            return res.status(401).json({ error: "Incorrect password. Please try again." });
        }

        const className = student.classArm
            ? `${student.class?.name || ""} ${student.classArm.name}`
            : student.class?.name || "Unassigned";

        const token = signCbtBearerToken({
            sub: student.userId,
            userId: student.userId,
            studentId: student.id,
            schoolId: user.schoolId || "",
            classId: student.classId,
            classArmId: student.classArmId ?? null,
            role: "STUDENT",
        });

        return res.json({
            token,
            student: {
                id: student.id,
                name: user.name,
                admissionNumber: student.admissionNumber,
                schoolName: user.school?.name || "Unknown School",
                schoolId: user.schoolId || "",
                classId: student.classId,
                classArmId: student.classArmId ?? null,
                class: className
            }
        });
    } catch (error) {
        console.error("[CBT] Auth error:", error);
        return res.status(500).json({ error: "Server error during login." });
    }
});
/**
 * CBT APP: Fetch Available Exams
 * Returns only exams for:
 *   1. The student's class and arm (existing filter)
 *   2. Subjects the student is enrolled in (NEW: prevents seeing exams
 *      for subjects they don't take, e.g. Fine Art for a student not in Fine Art)
 */
const EXAM_QUESTIONS_CACHE_TTL_MS = 30_000;
const examQuestionsCache = new Map<
    string,
    { updatedAtMs: number; cachedAt: number; questions: any[] }
>();

async function getCachedExamQuestions(examId: string, updatedAtMs: number): Promise<any[]> {
    const now = Date.now();
    const cached = examQuestionsCache.get(examId);
    if (
        cached &&
        cached.updatedAtMs === updatedAtMs &&
        now - cached.cachedAt < EXAM_QUESTIONS_CACHE_TTL_MS
    ) {
        return cached.questions;
    }

    const questions = await prisma.question.findMany({
        where: { examId },
        select: {
            id: true,
            examId: true,
            body: true,
            imageUrl: true,
            orderIndex: true,
            scoreValue: true,
            questionType: true,
            filePrompt: true,
            options: {
                select: {
                    id: true,
                    questionId: true,
                    body: true,
                    imageUrl: true,
                    label: true,
                },
                orderBy: { label: "asc" },
            },
        },
        orderBy: { orderIndex: "asc" },
    });

    if (examQuestionsCache.size > 500) {
        const firstKey = examQuestionsCache.keys().next().value;
        if (firstKey) examQuestionsCache.delete(firstKey);
    }
    examQuestionsCache.set(examId, { updatedAtMs, cachedAt: now, questions });
    return questions;
}

app.get("/api/cbt/exams", async (req: Request, res: Response) => {
    try {
        const requestedStudentId = req.query.studentId ? String(req.query.studentId) : null;
        const auth = await authenticateStudentRequest(req, requestedStudentId);
        if (!auth.ok) {
            return res.status(auth.status).json({ error: auth.error });
        }

        const student = auth.student;
        const studentId = student.id;
        const rawExclude = req.query.excludeExamIds;
        console.log(`[CBT] Fetching exams for student ID: ${studentId}`);

        const excludedExamIdSet = new Set(
            typeof rawExclude === "string"
                ? rawExclude.split(",").map((s) => s.trim()).filter(Boolean)
                : []
        );

        // Parallelize opt-out subject exclusions & completed exam IDs
        const [exclusions, submittedRecords] = await Promise.all([
            prisma.studentSubjectExclusion.findMany({
                where: { studentId },
                select: { subjectId: true }
            }),
            prisma.examSubmission.findMany({
                where: {
                    studentId,
                    OR: [
                        { status: { in: ["SUBMITTED", "GRADED"] } },
                        { submittedAt: { not: null } }
                    ]
                },
                select: { examId: true }
            })
        ]);

        const excludedSubjectIds = exclusions.map((e: any) => e.subjectId).filter(Boolean);
        const submittedExamIds = submittedRecords.map((s: any) => s.examId).filter(Boolean);

        const classWideArmConditions: any[] = [
            { classArmId: null, targetArmIds: { isEmpty: true } },
            { classArmId: null, targetArmIds: { equals: [] } }
        ];

        const armFilter = student.classArmId
            ? {
                OR: [
                    { classArmId: student.classArmId },
                    { targetArmIds: { has: student.classArmId } },
                    ...classWideArmConditions
                ]
            }
            : {
                OR: classWideArmConditions
            };

        const now = new Date();
        const examHeaders = await prisma.exam.findMany({
            where: {
                classId: student.classId,
                schoolId: student.schoolId,
                status: { in: ["PUBLISHED", "ACTIVE"] },
                endAt: { gte: now },
                ...(excludedSubjectIds.length > 0 ? { subjectId: { notIn: excludedSubjectIds } } : {}),
                ...(submittedExamIds.length > 0 ? { id: { notIn: submittedExamIds } } : {}),
                ...armFilter,
                questions: { some: {} }
            },
            select: {
                id: true,
                schoolId: true,
                title: true,
                subjectId: true,
                classId: true,
                classArmId: true,
                targetArmIds: true,
                totalScore: true,
                duration: true,
                startAt: true,
                endAt: true,
                status: true,
                passMark: true,
                instructions: true,
                shuffleItems: true,
                assessmentType: true,
                allowFileUpload: true,
                updatedAt: true,
                subject: { select: { id: true, name: true } },
                _count: { select: { questions: true } },
            },
            orderBy: { createdAt: "desc" }
        });

        // Serve active exam questions from 30s TTL memory cache so lab-wide syncs do not hammer Postgres
        const bundledExams = (
            await Promise.all(
                examHeaders.map(async (exam) => {
                    if (excludedExamIdSet.has(exam.id)) {
                        return { ...exam, questionCount: exam._count.questions };
                    }
                    const questions = await getCachedExamQuestions(
                        exam.id,
                        exam.updatedAt.getTime()
                    );
                    if (!Array.isArray(questions) || questions.length === 0) {
                        return null;
                    }
                    return { ...exam, questions };
                })
            )
        ).filter((e): e is NonNullable<typeof e> => Boolean(e));

        console.log(`[CBT] Found ${bundledExams.length} active bundled assessment(s) for student ${studentId}.`);
        return res.json(bundledExams);
    } catch (error) {
        console.error("[CBT] Exam List Error:", error);
        return res.status(500).json({ error: "Failed to fetch exams." });
    }
});


/**
 * CBT APP: Fetch Full Exam Content
 */
app.get("/api/cbt/exams/:id/full", async (req: Request, res: Response) => {
    try {
        const auth = await authenticateStudentRequest(req);
        if (!auth.ok) {
            return res.status(auth.status).json({ error: auth.error });
        }
        const student = auth.student;
        const { id } = req.params;
        const now = new Date();

        const armFilter = student.classArmId
            ? {
                  OR: [
                      { classArmId: student.classArmId },
                      { targetArmIds: { has: student.classArmId } },
                      { classArmId: null, targetArmIds: { isEmpty: true } },
                      { classArmId: null, targetArmIds: { equals: [] } },
                  ],
              }
            : {
                  OR: [
                      { classArmId: null, targetArmIds: { isEmpty: true } },
                      { classArmId: null, targetArmIds: { equals: [] } },
                  ],
              };

        const exam = await prisma.exam.findFirst({
            where: {
                id: id as string,
                schoolId: student.schoolId,
                classId: student.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE"] },
                endAt: { gte: now },
            },
            select: {
                id: true,
                schoolId: true,
                title: true,
                subjectId: true,
                classId: true,
                classArmId: true,
                targetArmIds: true,
                totalScore: true,
                duration: true,
                startAt: true,
                endAt: true,
                status: true,
                passMark: true,
                instructions: true,
                shuffleItems: true,
                assessmentType: true,
                allowFileUpload: true,
                updatedAt: true,
                subject: { select: { name: true } },
            }
        });

        if (!exam) return res.status(404).json({ error: "Exam not found." });

        const excluded = await prisma.studentSubjectExclusion.findFirst({
            where: { studentId: student.id, subjectId: exam.subjectId },
            select: { id: true },
        });
        if (excluded) return res.status(403).json({ error: "Forbidden." });

        const etag = `W/"${exam.id}-${exam.updatedAt.getTime()}"`;
        if (req.headers["if-none-match"] === etag) {
            return res.status(304).end();
        }
        res.setHeader("ETag", etag);
        res.setHeader("Cache-Control", "private, max-age=15");

        const questions = await getCachedExamQuestions(exam.id, exam.updatedAt.getTime());

        return res.json({
            exam: { ...exam, questions },
            questions
        });
    } catch (error) {
        console.error("[CBT] Full Exam Error:", error);
        return res.status(500).json({ error: "Failed to fetch exam details." });
    }
});

/**
 * CBT APP: Reset Detection Endpoint
 * Called during sync. The client sends the exam IDs it believes are submitted.
 * The server returns any that no longer have a valid submission (i.e., were reset by admin).
 * The client then clears those local records so the student can retake.
 */
app.post("/api/cbt/resets/:studentId", async (req: Request, res: Response) => {
    try {
        const requestedStudentId = String(req.params.studentId);
        const auth = await authenticateStudentRequest(req, requestedStudentId);
        if (!auth.ok) {
            return res.status(auth.status).json({ error: auth.error });
        }
        const studentId = auth.student.id;
        const rawIds = req.body?.submittedExamIds;
        const submittedExamIds: string[] = Array.isArray(rawIds)
            ? rawIds.filter((id: unknown) => typeof id === "string") as string[]
            : [];

        if (submittedExamIds.length === 0) {
            return res.json({ resetExamIds: [] });
        }

        // Find which of these exams still have a valid completed submission for this student
        const existing = await prisma.examSubmission.findMany({
            where: {
                studentId: studentId,
                examId: { in: submittedExamIds },
                submittedAt: { not: null },
                status: { in: ["SUBMITTED", "GRADED"] },
            },
            select: { examId: true },
        });

        const existingIds = new Set(existing.map((s: any) => s.examId as string));
        // Any exam the client thinks is submitted but the server has no record of = reset
        const resetExamIds = submittedExamIds.filter((id) => !existingIds.has(id));

        let rejectedExams: any[] = [];
        if (resetExamIds.length > 0) {
            const records = await prisma.examSubmission.findMany({
                where: {
                    studentId: studentId,
                    examId: { in: resetExamIds },
                },
                include: {
                    exam: { select: { title: true, subject: { select: { name: true } }, assessmentType: true } }
                }
            });

            const examsMeta = await prisma.exam.findMany({
                where: { id: { in: resetExamIds } },
                select: { id: true, title: true, subject: { select: { name: true } }, assessmentType: true }
            });
            const examMetaMap = new Map(examsMeta.map((e: any) => [e.id, e]));

            rejectedExams = resetExamIds.map((examId) => {
                const sub = records.find((r: any) => r.examId === examId);
                const exam = examMetaMap.get(examId) || sub?.exam;
                return {
                    examId,
                    examTitle: exam?.title ?? sub?.exam?.title ?? "Assessment",
                    subjectName: exam?.subject?.name ?? sub?.exam?.subject?.name ?? "General",
                    assessmentType: exam?.assessmentType ?? sub?.exam?.assessmentType ?? "CBT",
                    reason: sub?.rejectionReason ?? "Examiner has reset your assessment attempt. You can now retake this assessment.",
                    rejectedBy: sub?.rejectedBy ?? "Examiner",
                    rejectedAt: sub?.rejectedAt?.toISOString() ?? sub?.updatedAt?.toISOString() ?? new Date().toISOString(),
                };
            });
        }

        console.log(`[CBT] Reset check for ${studentId}: ${resetExamIds.length} exam(s) reset, ${rejectedExams.length} with details`);
        return res.json({ resetExamIds, rejectedExams });
    } catch (error) {
        console.error("[CBT] Reset detection error:", error);
        return res.status(500).json({ error: "Failed to check resets." });
    }
});

/**
 * CBT APP: Student Submission History
 * Returns a student's synced submission history so the app can pre-populate
 * the history tab immediately after sign-in.
 */
app.get("/api/cbt/students/:studentId/history", async (req: Request, res: Response) => {
    try {
        const requestedStudentId = req.params.studentId as string;
        const auth = await authenticateStudentRequest(req, requestedStudentId);
        if (!auth.ok) {
            return res.status(auth.status).json({ error: auth.error });
        }
        const studentId = auth.student.id;
        const submissions = await prisma.examSubmission.findMany({
            where: {
                studentId,
                OR: [
                    { status: { in: ["SUBMITTED", "GRADED"] } },
                    { submittedAt: { not: null } }
                ],
            },
            select: {
                id: true,
                examId: true,
                studentId: true,
                score: true,
                percentage: true,
                submittedAt: true,
                createdAt: true,
                updatedAt: true,
                status: true,
                grade: true,
                exam: {
                    select: {
                        title: true,
                        totalScore: true,
                        assessmentType: true,
                        subject: { select: { name: true } },
                    },
                },
            },
            orderBy: { submittedAt: "desc" },
            take: 50, // cap at last 50 to keep payload small
        });

        const latestUpdated = submissions.reduce(
            (max, s) => Math.max(max, s.updatedAt?.getTime() ?? 0),
            0
        );
        const etag = `W/"hist-${studentId}-${submissions.length}-${latestUpdated}"`;
        if (req.headers["if-none-match"] === etag) {
            return res.status(304).end();
        }
        res.setHeader("ETag", etag);
        res.setHeader("Cache-Control", "private, max-age=15");

        return res.json(submissions.map((s: any) => ({
            id: s.id,
            examId: s.examId,
            studentId: s.studentId,
            examTitle: s.exam?.title ?? "Unknown Exam",
            subjectName: s.exam?.subject?.name ?? "Unknown Subject",
            score: s.score ?? null,
            maxScore: s.exam?.totalScore ?? null,
            percentage: s.percentage ?? null,
            submittedAt: s.submittedAt?.toISOString() ?? s.createdAt?.toISOString(),
            assessmentType: s.exam?.assessmentType ?? "CBT",
            status: s.status,
            grade: s.grade ?? null,
            gradedAt: s.updatedAt?.toISOString() ?? s.submittedAt?.toISOString(),
        })));
    } catch (error) {
        console.error("[CBT] History fetch error:", error);
        return res.status(500).json({ error: "Failed to fetch submission history." });
    }
});

/**
 * CBT APP: Security & Diagnostics Logging
 */
app.post("/api/cbt/logs", async (req: Request, res: Response) => {
    try {
        const { studentId, studentName, action, details } = req.body;
        console.log(`\n🚨 [CBT EXCEPTION LOG]`);
        console.log(`Time: ${new Date().toISOString()}`);
        console.log(`Student: ${studentName} (ID: ${studentId})`);
        console.log(`Action: ${action}`);
        console.log(`Details: ${JSON.stringify(details)}`);
        console.log(`──────────────────────────────────\n`);
        return res.json({ success: true });
    } catch (e) {
        return res.status(500).json({ error: "Log failed" });
    }
});


/**
 * CBT APP: Version Check Endpoint
 * Returns latest published version info and download URLs.
 * The cbt-app polls this on startup (when online) to detect available updates.
 */
app.get("/api/cbt/version", (req: Request, res: Response) => {
    res.json({
        version: "2.0.7",
        appName: "SchMgtPortal CBT",
        isFinalStandaloneRelease: true,
        recommendedApp: "uniport",
        releaseNotes: "Final Standalone Release v2.0.7: Standalone desktop and Android CBT clients mandate transitioning to unified SchMgt UniPort (v0.0.8) after syncing pending scripts. Web CBT PWA (/cbt-app) continues uninterrupted. Signed desktop (.exe/.msi) and Android (.apk) packages with SHA-256 verification.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${PORTAL_BASE_URL}/downloads/schmgtportal-cbt-setup-x64-2.0.7.exe`,
            x64Msi: `${PORTAL_BASE_URL}/downloads/schmgtportal-cbt-setup-x64-2.0.7.msi`,
            x86: `${PORTAL_BASE_URL}/downloads/schmgtportal-cbt-setup-x86-2.0.7.exe`,
            x86Msi: `${PORTAL_BASE_URL}/downloads/schmgtportal-cbt-setup-x86-2.0.7.msi`,
            android: `${PORTAL_BASE_URL}/downloads/schmgtportal-cbt-android-2.0.7.apk`,
            checksums: `${PORTAL_BASE_URL}/downloads/SHA256SUMS.txt`,
            certificate: `${PORTAL_BASE_URL}/downloads/genalpha-codesign.cer`,
        },
        checksums: {
            x64: "824d3b2f86e48a35ed04adb3f9c2433dab767a5600c5f8cd151df414c5883ac6",
            x64Msi: "1d6a52e75611f56f58311622e31b8e2be6e530b196e48e2a3cce7ee84c537c65",
            x86: "9cda567cf11e125c22e49bb4c44425e4aa86a5cab527c6d51fae9573d2dc7547",
            x86Msi: "8f19aae86dfae0455143e9981ede38496d6f98fb0a753b5c84e83a8740a23620",
            android: "5a18521291bc504c42a0c0b781c62342686d11ba0ca9b911bfa1aa1a27a09a83",
        },
    });
});

app.listen(PORT, () => {
    console.log(`🚀 Heavy Processing Backend running at http://localhost:${PORT}`);
});

