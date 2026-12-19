import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Use a shared secret to protect the API
const API_SECRET = process.env.INTERNAL_API_SECRET || "genalpha-internal-shared-secret-auth";

// ── Prisma Singleton ─────────────────────────────────────────────────────────
// CRITICAL: Never call `new PrismaClient()` inside a request handler.
// Supabase session mode limits connections to 15. One client per process.
// @repo/db already exports a global singleton — use it directly.
import { prisma } from "@repo/db";

app.use(cors());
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
}): Promise<string | null> {
    try {
        const presignRes = await fetch(`${PORTAL_BASE_URL}/api/cbt/attachments/presigned`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                examId: params.examId,
                studentId: params.studentId,
                fileName: params.fileName,
                fileSize: params.buffer.byteLength,
            }),
        });
        if (!presignRes.ok) return null;
        const presignData: any = await presignRes.json();
        if (!presignData?.signedUrl) return null;

        const putRes = await fetch(presignData.signedUrl, {
            method: "PUT",
            headers: { "Content-Type": params.mimeType || "application/octet-stream" },
            body: new Uint8Array(params.buffer),
        });
        if (!putRes.ok) return null;

        if (presignData.provider === "local") {
            const localJson: any = await putRes.json().catch(() => null);
            return localJson?.publicUrl || null;
        }
        return presignData.publicUrl || null;
    } catch (err) {
        console.warn("[cbt-submit] Signed storage offload skipped, using deduplicated fallback:", err);
        return null;
    }
}

async function sanitizeAnswerForApi(
    ans: { openAnswer: string | null; fileUploadUrl: string | null; fileUploadName: string | null },
    context: { examId: string; studentId: string }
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

        // 1. Deduplication Safety Check — by submissionId
        const existingById = await prisma.examSubmission.findUnique({
            where: { id: submissionId }
        });
        if (existingById) {
            return res.status(409).json({ message: "Duplicate submission ignored.", id: submissionId });
        }

        // Also check by the unique (examId, studentId) pair
        const existingByPair = await prisma.examSubmission.findUnique({
            where: { examId_studentId: { examId, studentId } }
        });
        if (existingByPair && (existingByPair.status === "SUBMITTED" || existingByPair.status === "GRADED")) {
            console.log(`[cbt-submit] Student ${studentId} already submitted exam ${examId}. Returning existing.`);
            return res.status(409).json({ message: "Student already submitted this exam.", id: existingByPair.id });
        }

        // 2. Resolve schoolId from student profile
        const student = await prisma.studentProfile.findUnique({
            where: { id: studentId },
            select: { schoolId: true }
        });

        if (!student) {
            return res.status(404).json({ error: "Student not found." });
        }

        // 3. Batch fetch exam metadata + only winning options for grading OUTSIDE the transaction
        const [exam, questions] = await Promise.all([
            prisma.exam.findUnique({
                where: { id: examId },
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
        const mappedAnswers = await Promise.all(
            rawMappedAnswers.map(async (ans) => {
                if (!ans.openAnswer && !ans.fileUploadUrl) return ans;
                const sanitized = await sanitizeAnswerForApi(ans, { examId, studentId });
                return {
                    ...ans,
                    openAnswer: sanitized.openAnswer,
                    fileUploadUrl: sanitized.fileUploadUrl,
                    fileUploadName: sanitized.fileUploadName,
                };
            })
        );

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
                where: { examId_studentId: { examId, studentId } },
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
                    studentId,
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
            status: submissionStatus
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

        return res.json({
            token: "cbt_session_" + Date.now(),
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
                    isCorrect: true,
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
        const { studentId, excludeExamIds: rawExclude } = req.query;
        console.log(`[CBT] Fetching exams for student ID: ${studentId}`);
        if (!studentId) return res.status(400).json({ error: "Student ID required." });

        const excludedExamIdSet = new Set(
            typeof rawExclude === "string"
                ? rawExclude.split(",").map((s) => s.trim()).filter(Boolean)
                : []
        );

        // Find the student and their class
        const student = await prisma.studentProfile.findUnique({
            where: { id: studentId as string },
            select: { classId: true, schoolId: true, classArmId: true }
        });

        if (!student) {
            console.error(`[CBT] Student with ID ${studentId} not found.`);
            return res.status(404).json({ error: "Student not found." });
        }

        // Parallelize opt-out subject exclusions & completed exam IDs
        const [exclusions, submittedRecords] = await Promise.all([
            prisma.studentSubjectExclusion.findMany({
                where: { studentId: studentId as string },
                select: { subjectId: true }
            }),
            prisma.examSubmission.findMany({
                where: {
                    studentId: studentId as string,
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
        const { id } = req.params;

        const exam = await prisma.exam.findUnique({
            where: { id: id as string },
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
        const studentId = String(req.params.studentId);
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
        const studentId = req.params.studentId as string;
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

