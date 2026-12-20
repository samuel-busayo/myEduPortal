import { prisma as db } from "@/lib/db";
import {
    MAX_ANNOUNCEMENT_FILE_BYTES,
    serializeAnnouncementContent,
    parseAnnouncementContent,
} from "@/lib/announcements";
import { isProd, getPublicUrlFromPath } from "@/lib/enotes-storage";
import { deleteStoredFileAsset, storeFileAsset } from "@/lib/file-asset-storage";
import { resolveProtectedMediaUrl } from "@/lib/private-asset-urls";
import {
    normalizePercentageRange,
    validateCommentContent,
} from "@/lib/management-comments";

export async function getAdminSubmissionsDirectory(schoolId: string) {
    const [termSubs, mockSubs] = await Promise.all([
        db.scoreSubmission.findMany({
            where: { schoolId, status: { in: ["PENDING", "APPROVED"] } },
            include: {
                subject: { select: { id: true, name: true } },
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                session: { select: { id: true, name: true } },
                term: { select: { id: true, name: true } },
                teacher: { include: { user: { select: { name: true, email: true } } } },
            },
            orderBy: { submittedAt: "desc" },
        }),
        db.mockSubmission.findMany({
            where: { schoolId, status: { in: ["PENDING", "APPROVED"] } },
            include: {
                subject: { select: { id: true, name: true } },
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                mock: { select: { id: true, name: true } },
                session: { select: { id: true, name: true } },
                term: { select: { id: true, name: true } },
                teacher: { include: { user: { select: { name: true, email: true } } } },
            },
            orderBy: { submittedAt: "desc" },
        }),
    ]);

    const mapItem = (s: any, isMock: boolean) => ({
        id: s.id,
        isMock,
        typeLabel: isMock ? s.mock?.name || "Mock Exam" : "Term Results",
        status: s.status,
        submittedAt: s.submittedAt,
        updatedAt: s.updatedAt,
        subject: s.subject,
        class: s.class,
        classArm: s.classArm,
        session: s.session,
        term: s.term,
        mockId: isMock ? s.mockId : null,
        teacherName: s.teacher?.user?.name || "Teacher",
        teacherEmail: s.teacher?.user?.email || null,
    });

    const combined = [
        ...termSubs.map((s) => mapItem(s, false)),
        ...mockSubs.map((s) => mapItem(s, true)),
    ];

    return {
        pending: combined.filter((c) => c.status === "PENDING"),
        approved: combined.filter((c) => c.status === "APPROVED"),
    };
}

export async function getReportSheetsPublishingData(params: {
    schoolId: string;
    classId: string;
    armId?: string | null;
    sessionId: string;
    termId: string;
}) {
    const { schoolId, classId, armId, sessionId, termId } = params;
    const cleanArm = armId && armId !== "ALL" ? armId : null;

    const [students, termlySubmissions, publishStatuses, scores, reportSettings] = await Promise.all([
        db.studentProfile.findMany({
            where: {
                schoolId,
                classId,
                ...(cleanArm ? { classArmId: cleanArm } : {}),
                status: "ACTIVE",
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                admissionNumber: true,
                classArmId: true,
                classArm: { select: { name: true } },
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
        db.termlyReportSubmission.findMany({
            where: {
                schoolId,
                classId,
                termId,
                sessionId,
                ...(cleanArm ? { classArmId: cleanArm } : {}),
            },
        }),
        db.studentReportStatus.findMany({
            where: {
                termId,
                sessionId,
                student: { schoolId, classId },
            },
        }),
        db.score.findMany({
            where: {
                termId,
                sessionId,
                student: { schoolId, classId },
            },
            select: { studentId: true, totalScore: true },
        }),
        db.reportSettings.findUnique({ where: { schoolId } }),
    ]);

    const statusByStudent = new Map(publishStatuses.map((s) => [s.studentId, s]));
    const scoreAgg = new Map<string, { sum: number; count: number }>();
    for (const sc of scores) {
        if (sc.totalScore === null || sc.totalScore === undefined) continue;
        const curr = scoreAgg.get(sc.studentId) || { sum: 0, count: 0 };
        curr.sum += sc.totalScore;
        curr.count += 1;
        scoreAgg.set(sc.studentId, curr);
    }

    const threshold = reportSettings?.promotionThreshold ?? 40;

    return {
        termlySubmissions,
        promotionThreshold: threshold,
        students: students.map((st) => {
            const agg = scoreAgg.get(st.id);
            const average = agg && agg.count > 0 ? parseFloat((agg.sum / agg.count).toFixed(1)) : 0;
            const stStatus = statusByStudent.get(st.id);
            return {
                ...st,
                average,
                subjectsCount: agg?.count || 0,
                eligibleForPromotion: average >= threshold,
                isPublished: Boolean(stStatus?.isPublished),
                principalComment: stStatus?.principalComment || "",
                teacherComment: stStatus?.teacherComment || "",
            };
        }),
    };
}

export async function handleReportsBillsAdminAction(
    action: string,
    body: any,
    ctx: { schoolId: string; userName: string }
): Promise<{ status?: number; payload: any } | null> {
    const { schoolId } = ctx;

    switch (action) {
        case "BULK_APPROVE_SUBMISSIONS": {
            const items: Array<{ id: string; isMock?: boolean }> = Array.isArray(body?.items)
                ? body.items
                : [];
            const termIds = items.filter((i) => !i.isMock).map((i) => i.id);
            const mockIds = items.filter((i) => i.isMock).map((i) => i.id);

            if (termIds.length) {
                await db.scoreSubmission.updateMany({
                    where: { id: { in: termIds }, schoolId },
                    data: { status: "APPROVED" },
                });
            }
            if (mockIds.length) {
                await db.mockSubmission.updateMany({
                    where: { id: { in: mockIds }, schoolId },
                    data: { status: "APPROVED" },
                });
            }
            return { payload: { success: true, count: items.length } };
        }

        case "CREATE_COMMENT_CATEGORY": {
            const name = String(body?.name || "").trim();
            const commenterName = String(body?.commenterName || "").trim();
            if (!name) return { status: 400, payload: { error: "Category title is required." } };
            const category = await db.commentCategory.create({
                data: { name, commenterName: commenterName || null, schoolId },
            });
            return { status: 201, payload: { success: true, category } };
        }

        case "TOGGLE_COMMENT_CATEGORY": {
            await db.commentCategory.updateMany({
                where: { id: String(body?.categoryId || ""), schoolId },
                data: { isActive: Boolean(body?.isActive) },
            });
            return { payload: { success: true } };
        }

        case "DELETE_COMMENT_CATEGORY": {
            const categoryId = String(body?.categoryId || "").trim();
            const existing = await db.commentCategory.findFirst({
                where: { id: categoryId, schoolId },
                select: { id: true, signatureUrl: true },
            });
            if (!existing) {
                return { status: 404, payload: { error: "Signatory block not found." } };
            }
            if (existing.signatureUrl) {
                await deleteStoredFileAsset(existing.signatureUrl);
            }
            await db.commentCategory.delete({ where: { id: existing.id } });
            return { payload: { success: true } };
        }

        case "CREATE_COMMENT_TEMPLATE": {
            const categoryId = String(body?.categoryId || "").trim();
            if (!categoryId) {
                return { status: 400, payload: { error: "Signatory category is required." } };
            }
            const cat = await db.commentCategory.findFirst({
                where: { id: categoryId, schoolId },
                select: { id: true },
            });
            if (!cat) {
                return { status: 404, payload: { error: "Signatory block not found." } };
            }

            const range = normalizePercentageRange(
                body?.minPercentage ?? null,
                body?.maxPercentage ?? null
            );
            if (!range.ok) {
                return { status: 400, payload: { error: range.error } };
            }

            const batchInput: unknown[] | null = Array.isArray(body?.contents)
                ? body.contents
                : null;
            if (batchInput) {
                const rawLines = batchInput
                    .map((item) => String(item || "").trim())
                    .filter(Boolean);
                if (rawLines.length === 0) {
                    return { status: 400, payload: { error: "Provide at least one comment template." } };
                }
                const validated: string[] = [];
                for (let i = 0; i < rawLines.length; i++) {
                    const check = validateCommentContent(rawLines[i]!);
                    if (!check.ok) {
                        return {
                            status: 400,
                            payload: { error: `Remark #${i + 1}: ${check.error}` },
                        };
                    }
                    validated.push(check.content);
                }
                const templates = await db.$transaction(
                    validated.map((content) =>
                        db.commentTemplate.create({
                            data: {
                                categoryId: cat.id,
                                schoolId,
                                content,
                                minPercentage: range.minPercentage,
                                maxPercentage: range.maxPercentage,
                                isActive:
                                    body?.isActive === undefined ? true : Boolean(body.isActive),
                            },
                        })
                    )
                );
                return { status: 201, payload: { success: true, templates } };
            }

            const check = validateCommentContent(String(body?.content || ""));
            if (!check.ok) {
                return { status: 400, payload: { error: check.error } };
            }
            const template = await db.commentTemplate.create({
                data: {
                    categoryId: cat.id,
                    schoolId,
                    content: check.content,
                    minPercentage: range.minPercentage,
                    maxPercentage: range.maxPercentage,
                    isActive: body?.isActive === undefined ? true : Boolean(body.isActive),
                },
            });
            return { status: 201, payload: { success: true, template } };
        }

        case "TOGGLE_COMMENT_TEMPLATE": {
            const templateId = String(body?.templateId || "").trim();
            const existing = await db.commentTemplate.findFirst({
                where: { id: templateId, category: { schoolId } },
                select: { id: true },
            });
            if (!existing) {
                return { status: 404, payload: { error: "Comment template not found." } };
            }
            await db.commentTemplate.update({
                where: { id: existing.id },
                data: { isActive: Boolean(body?.isActive) },
            });
            return { payload: { success: true } };
        }

        case "UPDATE_COMMENT_TEMPLATE": {
            const templateId = String(body?.templateId || "").trim();
            const existing = await db.commentTemplate.findFirst({
                where: { id: templateId, category: { schoolId } },
                select: { id: true, content: true, minPercentage: true, maxPercentage: true },
            });
            if (!existing) {
                return { status: 404, payload: { error: "Comment template not found." } };
            }
            let nextContent = existing.content;
            if (body?.content !== undefined) {
                const check = validateCommentContent(String(body.content));
                if (!check.ok) {
                    return { status: 400, payload: { error: check.error } };
                }
                nextContent = check.content;
            }
            let minPercentage = existing.minPercentage;
            let maxPercentage = existing.maxPercentage;
            if (body?.minPercentage !== undefined || body?.maxPercentage !== undefined) {
                const range = normalizePercentageRange(
                    body?.minPercentage ?? null,
                    body?.maxPercentage ?? null
                );
                if (!range.ok) {
                    return { status: 400, payload: { error: range.error } };
                }
                minPercentage = range.minPercentage;
                maxPercentage = range.maxPercentage;
            }
            const template = await db.commentTemplate.update({
                where: { id: existing.id },
                data: { content: nextContent, minPercentage, maxPercentage },
            });
            return { payload: { success: true, template } };
        }

        case "UPDATE_COMMENT_RANGE_GROUP": {
            const categoryId = String(body?.categoryId || "").trim();
            const cat = await db.commentCategory.findFirst({
                where: { id: categoryId, schoolId },
                select: { id: true },
            });
            if (!cat) {
                return { status: 404, payload: { error: "Signatory block not found." } };
            }
            const oldRange = normalizePercentageRange(
                body?.oldMinPercentage ?? null,
                body?.oldMaxPercentage ?? null
            );
            const newRange = normalizePercentageRange(
                body?.newMinPercentage ?? null,
                body?.newMaxPercentage ?? null
            );
            if (!oldRange.ok) {
                return { status: 400, payload: { error: oldRange.error } };
            }
            if (!newRange.ok) {
                return { status: 400, payload: { error: newRange.error } };
            }
            await db.commentTemplate.updateMany({
                where: {
                    categoryId: cat.id,
                    minPercentage: oldRange.minPercentage,
                    maxPercentage: oldRange.maxPercentage,
                },
                data: {
                    minPercentage: newRange.minPercentage,
                    maxPercentage: newRange.maxPercentage,
                },
            });
            return { payload: { success: true } };
        }

        case "DELETE_COMMENT_TEMPLATE": {
            const templateId = String(body?.templateId || "").trim();
            await db.commentTemplate.deleteMany({
                where: { id: templateId, category: { schoolId } },
            });
            return { payload: { success: true } };
        }

        case "RESHUFFLE_COMMENT_CATEGORY": {
            const categoryId = String(body?.categoryId || "").trim();
            const cat = await db.commentCategory.findFirst({
                where: { id: categoryId, schoolId },
                select: { id: true },
            });
            if (!cat) {
                return { status: 404, payload: { error: "Signatory block not found." } };
            }
            const updated = await db.commentCategory.update({
                where: { id: cat.id },
                data: { randomSeed: { increment: 1 } },
                select: { randomSeed: true },
            });
            return { payload: { success: true, randomSeed: updated.randomSeed } };
        }

        case "UPLOAD_SIGNATURE": {
            const categoryId = String(body?.categoryId || "").trim();
            const signatureBase64 = String(body?.signatureBase64 || "").trim();
            if (!categoryId || !signatureBase64.startsWith("data:image/")) {
                return { status: 400, payload: { error: "A valid signature image is required." } };
            }
            const existing = await db.commentCategory.findFirst({
                where: { id: categoryId, schoolId },
                select: { id: true, signatureUrl: true },
            });
            if (!existing) {
                return { status: 404, payload: { error: "Signatory block not found." } };
            }
            const { decodeBase64ImageDataUrl, optimizeServerImage } = await import(
                "@/lib/server-image-optimizer"
            );
            const decoded = decodeBase64ImageDataUrl(signatureBase64);
            if (!decoded) {
                return { status: 400, payload: { error: "Invalid signature image payload." } };
            }
            const optimized = await optimizeServerImage(decoded.buffer, decoded.mimeType, "signature");
            if (!optimized.ok) {
                return { status: 400, payload: { error: optimized.error } };
            }
            const stored = await storeFileAsset({
                buffer: optimized.asset.buffer,
                fileName: `signature-${existing.id}.png`,
                mimeType: optimized.asset.mimeType,
                schoolFolder: schoolId,
                subFolder: "signatures",
            });
            await db.commentCategory.update({
                where: { id: existing.id },
                data: { signatureUrl: stored.fileUrl },
            });
            if (existing.signatureUrl && existing.signatureUrl !== stored.fileUrl) {
                await deleteStoredFileAsset(existing.signatureUrl);
            }
            const signedUrl =
                (await resolveProtectedMediaUrl(stored.fileUrl, { schoolId })) || stored.fileUrl;
            return { payload: { success: true, url: signedUrl } };
        }

        case "REMOVE_SIGNATURE": {
            const categoryId = String(body?.categoryId || "").trim();
            const cat = await db.commentCategory.findFirst({
                where: { id: categoryId, schoolId },
                select: { signatureUrl: true },
            });
            if (cat?.signatureUrl) {
                await deleteStoredFileAsset(cat.signatureUrl);
            }
            await db.commentCategory.updateMany({
                where: { id: categoryId, schoolId },
                data: { signatureUrl: null },
            });
            return { payload: { success: true } };
        }

        case "CREATE_BILLS_BATCH": {
            const title = String(body?.title || "").trim();
            const description = body?.description ? String(body.description).trim() : null;
            const classIds: string[] = Array.isArray(body?.classIds) ? body.classIds : [];
            const classArmIds: string[] = Array.isArray(body?.classArmIds) ? body.classArmIds : [];
            const termId = String(body?.termId || "").trim();
            const sessionId = String(body?.sessionId || "").trim();
            const status = body?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
            const items: Array<{ name: string; amount: number }> = Array.isArray(body?.items)
                ? body.items
                : [];

            if (!title || classIds.length === 0 || !termId || !sessionId) {
                return { status: 400, payload: { error: "Title, classes, term, and session are required." } };
            }
            const validArms = await db.classArm.findMany({
                where: { id: { in: classArmIds.filter((a) => a !== "NONE") }, class: { schoolId } },
            });

            let countCreated = 0;
            await db.$transaction(async (tx) => {
                for (const classId of classIds) {
                    const arms = validArms.filter((a) => a.classId === classId);
                    const targets: (string | null)[] = arms.length ? arms.map((a) => a.id) : [null];
                    for (const armId of targets) {
                        const existing = await tx.schoolBill.findFirst({
                            where: { title, classId, classArmId: armId, termId, sessionId, schoolId },
                            select: { id: true },
                        });
                        if (existing) continue;
                        await tx.schoolBill.create({
                            data: {
                                title,
                                description,
                                classId,
                                classArmId: armId,
                                termId,
                                sessionId,
                                schoolId,
                                status,
                                items: items.length
                                    ? {
                                        create: items.map((it) => ({
                                            schoolId,
                                            name: String(it.name || "").trim(),
                                            amount: Number(it.amount || 0),
                                        })),
                                    }
                                    : undefined,
                            },
                        });
                        countCreated += 1;
                    }
                }
            });
            return { status: 201, payload: { success: true, countCreated } };
        }

        case "DUPLICATE_BILL": {
            const sourceBillId = String(body?.billId || "").trim();
            const targetClassIds: string[] = Array.isArray(body?.targetClassIds) ? body.targetClassIds : [];
            const targetClassArmIds: string[] = Array.isArray(body?.targetClassArmIds)
                ? body.targetClassArmIds
                : [];
            const source = await db.schoolBill.findFirst({
                where: { id: sourceBillId, schoolId },
                include: { items: true },
            });
            if (!source || targetClassIds.length === 0) {
                return { status: 400, payload: { error: "Source bill and target classes required." } };
            }
            const validArms = await db.classArm.findMany({
                where: { id: { in: targetClassArmIds.filter((a) => a !== "NONE") }, class: { schoolId } },
            });
            let countDuplicated = 0;
            await db.$transaction(async (tx) => {
                for (const classId of targetClassIds) {
                    const arms = validArms.filter((a) => a.classId === classId);
                    const targets: (string | null)[] = arms.length ? arms.map((a) => a.id) : [null];
                    for (const armId of targets) {
                        const dup = await tx.schoolBill.findFirst({
                            where: {
                                title: source.title,
                                classId,
                                classArmId: armId,
                                termId: source.termId,
                                sessionId: source.sessionId,
                                schoolId,
                            },
                            select: { id: true },
                        });
                        if (dup) continue;
                        await tx.schoolBill.create({
                            data: {
                                title: source.title,
                                description: source.description,
                                classId,
                                classArmId: armId,
                                termId: source.termId,
                                sessionId: source.sessionId,
                                schoolId,
                                status: "DRAFT",
                                items: source.items.length
                                    ? {
                                        create: source.items.map((it) => ({
                                            schoolId,
                                            name: it.name,
                                            amount: it.amount,
                                        })),
                                    }
                                    : undefined,
                            },
                        });
                        countDuplicated += 1;
                    }
                }
            });
            return { payload: { success: true, countDuplicated } };
        }

        case "DELETE_BILL": {
            await db.schoolBill.deleteMany({ where: { id: String(body?.billId || ""), schoolId } });
            return { payload: { success: true } };
        }

        case "PUBLISH_ALL_BILLS": {
            const drafts = await db.schoolBill.findMany({
                where: { schoolId, status: "DRAFT" },
                include: { items: { select: { id: true } } },
            });
            const ready = drafts.filter((d) => d.items.length > 0);
            if (ready.length === 0) {
                return { status: 400, payload: { error: "No draft bills with line items found." } };
            }
            await db.schoolBill.updateMany({
                where: { id: { in: ready.map((r) => r.id) } },
                data: { status: "PUBLISHED" },
            });
            return {
                payload: {
                    success: true,
                    publishedCount: ready.length,
                    skippedCount: drafts.length - ready.length,
                },
            };
        }

        case "CREATE_ANNOUNCEMENT": {
            const title = String(body?.title || "").trim();
            const content = String(body?.content || "").trim();
            const targets = (Array.isArray(body?.targets) ? body.targets : ["PARENTS"]).filter((t: string) =>
                ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"].includes(t)
            );
            const attachment = body?.attachment || null;

            if (!title || targets.length === 0 || (!content && !attachment)) {
                return {
                    status: 400,
                    payload: { error: "Headline, audience target, and text or attachment are required." },
                };
            }
            if (attachment && Number(attachment.fileSize || 0) > MAX_ANNOUNCEMENT_FILE_BYTES) {
                return { status: 400, payload: { error: "Attachment exceeds 20 MB limit." } };
            }

            const rawPath = attachment?.storagePath ? String(attachment.storagePath) : "";
            const resolvedUrl = attachment
                ? rawPath.startsWith("/") || rawPath.startsWith("http")
                    ? rawPath
                    : isProd
                        ? getPublicUrlFromPath(rawPath)
                        : rawPath
                : null;

            const serialized = serializeAnnouncementContent({
                body: content,
                targets,
                senderName: ctx.userName || "School Administration",
                attachment: resolvedUrl
                    ? {
                        fileUrl: resolvedUrl,
                        fileName: attachment.fileName,
                        fileSize: Number(attachment.fileSize || 0),
                        mimeType: attachment.mimeType || "application/octet-stream",
                    }
                    : null,
            });

            const created = await db.parentMessage.create({
                data: { title, content: serialized, schoolId },
            });
            return { status: 201, payload: { success: true, announcement: created } };
        }

        case "DELETE_ANNOUNCEMENT": {
            const messageId = String(body?.messageId || "").trim();
            const msg = await db.parentMessage.findFirst({ where: { id: messageId, schoolId } });
            if (!msg) return { status: 404, payload: { error: "Announcement not found" } };
            const parsed = parseAnnouncementContent(msg.content);
            if (parsed.attachment?.fileUrl) {
                await deleteStoredFileAsset(parsed.attachment.fileUrl);
            }
            await db.parentMessage.delete({ where: { id: messageId } });
            return { payload: { success: true } };
        }

        default:
            return null;
    }
}

