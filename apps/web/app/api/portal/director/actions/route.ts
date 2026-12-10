import bcrypt from "bcryptjs";
import { prisma as db } from "@/lib/db";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";
import { resolveAssessmentCategory } from "@/lib/cbt-category";
import {
    attachAnswerPresenceFlags,
    LIGHTWEIGHT_ANSWER_SELECT,
} from "@/lib/cbt-results-query";
import { getPublicUrlFromPath, isProd } from "@/lib/enotes-storage";
import { deleteStoredFileAsset } from "@/lib/file-asset-storage";
import { uploadBrandingLogoAsset } from "@/lib/logo-storage";
import { encryptPassword } from "@/lib/password-vault";
import { compileClassBroadsheet } from "@/lib/portal-broadsheet";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import {
    getDirectorAnalyticsData,
    getDirectorStaffVault,
    resolveDirectorGroup,
} from "@/lib/portal-director/analytics-handlers";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "SUPERADMIN"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const group = await resolveDirectorGroup(auth.context.user.id, auth.context.user.role);
        if (!group) {
            return portalJson({ error: "School group not found" }, { status: 404 });
        }

        const { searchParams } = new URL(req.url);
        const view = String(searchParams.get("view") || "").toLowerCase();
        const filterCampusId = searchParams.get("campusId") || undefined;

        const campuses = await db.school.findMany({
            where: { groupId: group.id, deletedAt: null },
            select: { id: true, name: true, campusName: true, status: true },
            orderBy: { createdAt: "asc" },
        });
        const campusIds = filterCampusId
            ? campuses.filter((c) => c.id === filterCampusId).map((c) => c.id)
            : campuses.map((c) => c.id);
        const campusMap = new Map(campuses.map((c) => [c.id, c.campusName || c.name]));

        switch (view) {
            case "staff_vault":
                return portalJson(await getDirectorStaffVault(group.id));

            case "exams": {
                const status = searchParams.get("status");
                const rawExams = campusIds.length
                    ? await db.exam.findMany({
                          where: {
                              schoolId: { in: campusIds },
                              ...(status && status !== "ALL" ? { status: status as any } : {}),
                          },
                          include: {
                              subject: { select: { name: true } },
                              class: { select: { name: true } },
                              classArm: { select: { name: true } },
                              creator: { select: { name: true, email: true } },
                              questions: { select: { id: true, questionType: true } },
                              submissions: { select: { status: true, percentage: true } },
                          },
                          orderBy: { createdAt: "desc" },
                          take: 200,
                      })
                    : [];

                const formattedExams = rawExams.map((e) => {
                    const category = resolveAssessmentCategory({
                        assessmentType: e.assessmentType,
                        allowFileUpload: e.allowFileUpload,
                        questions: e.questions,
                    });
                    const mcqCount = e.questions.filter(
                        (q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL"
                    ).length;
                    const practicalCount = e.questions.length - mcqCount;
                    const gradedSubs = e.submissions.filter(
                        (s) => s.percentage !== null && s.percentage !== undefined
                    );
                    const avgPercentage = gradedSubs.length
                        ? Math.round(
                              gradedSubs.reduce((acc, s) => acc + Number(s.percentage || 0), 0) /
                                  gradedSubs.length
                          )
                        : 0;
                    const passMark = e.passMark ?? 50;
                    const passCount = gradedSubs.filter(
                        (s) => Number(s.percentage || 0) >= passMark
                    ).length;
                    const passRate = gradedSubs.length
                        ? Math.round((passCount / gradedSubs.length) * 100)
                        : 0;
                    return {
                        id: e.id,
                        schoolId: e.schoolId,
                        campusName: campusMap.get(e.schoolId) || "Campus",
                        title: e.title,
                        status: e.status,
                        category,
                        assessmentType: e.assessmentType,
                        allowFileUpload: e.allowFileUpload,
                        duration: e.duration,
                        totalScore: e.totalScore,
                        passMark,
                        startAt: e.startAt,
                        endAt: e.endAt,
                        createdAt: e.createdAt,
                        subject: e.subject,
                        class: e.class,
                        targetArmsLabel: e.classArm?.name || "All Arms",
                        creatorName: e.creator?.name || "Staff",
                        creatorEmail: e.creator?.email || "",
                        questionCount: e.questions.length,
                        mcqCount,
                        practicalCount,
                        submissionsCount: e.submissions.length,
                        gradedCount: gradedSubs.length,
                        avgPercentage,
                        passRate,
                        _count: {
                            questions: e.questions.length,
                            submissions: e.submissions.length,
                        },
                    };
                });

                const campusSummaries = campuses.map((c) => {
                    const rows = formattedExams.filter((x) => x.schoolId === c.id);
                    const subsTotal = rows.reduce((s, x) => s + x.submissionsCount, 0);
                    const scored = rows.filter((x) => x.gradedCount > 0);
                    const meanPercentage = scored.length
                        ? Math.round(scored.reduce((s, x) => s + x.avgPercentage, 0) / scored.length)
                        : 0;
                    const passRate = scored.length
                        ? Math.round(scored.reduce((s, x) => s + x.passRate, 0) / scored.length)
                        : 0;
                    return {
                        campusId: c.id,
                        campusName: c.campusName || c.name,
                        totalExams: rows.length,
                        activeExams: rows.filter((x) => x.status === "ACTIVE" || x.status === "PUBLISHED").length,
                        totalQuestions: rows.reduce((s, x) => s + x.questionCount, 0),
                        totalSubmissions: subsTotal,
                        meanPercentage,
                        passRate,
                    };
                });

                const scoredAll = formattedExams.filter((x) => x.gradedCount > 0);
                const kpis = {
                    totalExams: formattedExams.length,
                    activeOrPublished: formattedExams.filter(
                        (x) => x.status === "ACTIVE" || x.status === "PUBLISHED"
                    ).length,
                    totalQuestions: formattedExams.reduce((s, x) => s + x.questionCount, 0),
                    totalSubmissions: formattedExams.reduce((s, x) => s + x.submissionsCount, 0),
                    overallMeanPct: scoredAll.length
                        ? Math.round(
                              scoredAll.reduce((s, x) => s + x.avgPercentage, 0) / scoredAll.length
                          )
                        : 0,
                    overallPassRate: scoredAll.length
                        ? Math.round(scoredAll.reduce((s, x) => s + x.passRate, 0) / scoredAll.length)
                        : 0,
                };

                return portalJson({
                    campuses: campuses.map((c) => ({ id: c.id, campusName: c.campusName || c.name })),
                    campusSummaries,
                    kpis,
                    exams: formattedExams,
                });
            }

            case "exam_detail": {
                const examId = searchParams.get("examId") || "";
                if (!examId) {
                    return portalJson({ error: "examId is required" }, { status: 400 });
                }
                const allCampusIds = campuses.map((c) => c.id);
                const exam = await db.exam.findFirst({
                    where: { id: examId, schoolId: { in: allCampusIds } },
                    include: {
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                        creator: { select: { name: true, email: true } },
                        questions: {
                            include: { options: { orderBy: { label: "asc" } } },
                            orderBy: { orderIndex: "asc" },
                        },
                        submissions: {
                            include: {
                                student: {
                                    select: {
                                        id: true,
                                        admissionNumber: true,
                                        firstName: true,
                                        lastName: true,
                                        gender: true,
                                        classArm: { select: { name: true } },
                                    },
                                },
                                answers: {
                                    select: LIGHTWEIGHT_ANSWER_SELECT,
                                },
                            },
                            orderBy: { submittedAt: "desc" },
                        },
                    },
                });
                if (!exam) {
                    return portalJson({ error: "Assessment not found in your institution" }, { status: 404 });
                }

                const questionStats = exam.questions.map((q, idx) => {
                    let attempts = 0;
                    let correct = 0;
                    const optCounts = new Map<string, number>();
                    for (const sub of exam.submissions) {
                        const ans = sub.answers.find((a) => a.questionId === q.id);
                        if (ans) {
                            attempts += 1;
                            if (ans.isCorrect) correct += 1;
                            if (ans.selectedOptionId) {
                                optCounts.set(ans.selectedOptionId, (optCounts.get(ans.selectedOptionId) || 0) + 1);
                            }
                        }
                    }
                    const facilityRate = attempts > 0 ? Math.round((correct / attempts) * 100) : null;
                    return {
                        id: q.id,
                        number: idx + 1,
                        body: q.body,
                        questionType: q.questionType || "MCQ",
                        scoreValue: q.scoreValue || 1,
                        attemptsCount: attempts,
                        correctCount: correct,
                        facilityRate,
                        options: q.options.map((o) => ({
                            ...o,
                            selectedCount: optCounts.get(o.id) || 0,
                        })),
                    };
                });

                const formattedSubmissions = exam.submissions.map((sub) => ({
                    id: sub.id,
                    score: sub.score,
                    percentage: sub.percentage,
                    grade: sub.grade,
                    status: sub.status,
                    submittedAt: sub.submittedAt,
                    student: {
                        ...sub.student,
                        armName: sub.student.classArm?.name || "General",
                    },
                    answers: attachAnswerPresenceFlags(sub.answers),
                }));

                return portalJson({
                    exam: {
                        id: exam.id,
                        title: exam.title,
                        status: exam.status,
                        schoolId: exam.schoolId,
                        campusName: campusMap.get(exam.schoolId) || "Campus",
                        category: resolveAssessmentCategory({
                            assessmentType: exam.assessmentType,
                            allowFileUpload: exam.allowFileUpload,
                            questions: exam.questions,
                        }),
                        totalScore: exam.totalScore,
                        passMark: exam.passMark ?? 50,
                        duration: exam.duration,
                        subjectName: exam.subject?.name,
                        className: exam.class?.name,
                        creatorName: exam.creator?.name || "Staff",
                    },
                    questions: questionStats,
                    submissions: formattedSubmissions,
                });
            }

            case "enotes": {
                const notes = campusIds.length
                    ? await db.eNote.findMany({
                          where: { schoolId: { in: campusIds } },
                          include: {
                              subject: {
                                  select: {
                                      id: true,
                                      name: true,
                                      class: { select: { name: true } },
                                  },
                              },
                              uploader: { select: { name: true } },
                          },
                          orderBy: { createdAt: "desc" },
                          take: 150,
                      })
                    : [];
                return portalJson({
                    campuses: campuses.map((c) => ({ id: c.id, campusName: c.campusName || c.name })),
                    notes: notes.map((n) => ({
                        ...n,
                        campusName: campusMap.get(n.schoolId) || "Campus",
                    })),
                });
            }

            case "broadsheet": {
                const campusId = filterCampusId || campuses[0]?.id;
                if (!campusId || !campusMap.has(campusId)) {
                    return portalJson({ error: "Select a valid campus" }, { status: 400 });
                }
                const [classes, sessions] = await Promise.all([
                    db.class.findMany({
                        where: { schoolId: campusId, status: "ACTIVE" },
                        include: { arms: { orderBy: { name: "asc" } } },
                        orderBy: { name: "asc" },
                    }),
                    db.academicSession.findMany({
                        where: { schoolId: campusId },
                        include: { terms: { orderBy: { startDate: "asc" } } },
                        orderBy: { startDate: "desc" },
                    }),
                ]);

                const requestedClassId = searchParams.get("classId") || classes[0]?.id;
                const broadsheet = requestedClassId
                    ? await compileClassBroadsheet({
                          schoolId: campusId,
                          classId: requestedClassId,
                          armId: searchParams.get("armId"),
                          sessionId: searchParams.get("sessionId"),
                          termId: searchParams.get("termId"),
                      })
                    : null;

                return portalJson({
                    campusId,
                    classes,
                    sessions,
                    broadsheet: broadsheet && !("error" in broadsheet) ? broadsheet : null,
                });
            }

            case "report_cards": {
                const overview = await Promise.all(
                    campuses.map(async (c) => {
                        const [activeTerm, activeStudents, publishedCount, submissions] = await Promise.all([
                            db.academicTerm.findFirst({
                                where: { schoolId: c.id, isActive: true },
                                include: { session: { select: { name: true } } },
                            }),
                            db.studentProfile.count({ where: { schoolId: c.id, status: "ACTIVE" } }),
                            db.studentReportStatus.count({
                                where: { student: { schoolId: c.id }, isPublished: true },
                            }),
                            db.termlyReportSubmission.findMany({
                                where: { schoolId: c.id },
                                include: {
                                    class: { select: { name: true } },
                                    classArm: { select: { name: true } },
                                    term: { select: { name: true } },
                                },
                                orderBy: { updatedAt: "desc" },
                                take: 20,
                            }),
                        ]);
                        return {
                            campusId: c.id,
                            campusName: c.campusName || c.name,
                            activeTerm: activeTerm ? `${activeTerm.name} (${activeTerm.session.name})` : "None",
                            activeStudents,
                            publishedCount,
                            submissions,
                        };
                    })
                );
                return portalJson({ campuses: overview });
            }

            case "analytics": {
                const tab = searchParams.get("tab") || "students";
                return portalJson(await getDirectorAnalyticsData(group.id, tab));
            }

            default:
                return portalJson({ error: `Unknown director view: ${view}` }, { status: 400 });
        }
    } catch (error: any) {
        console.error("[portal/director/actions GET] Error:", error);
        return portalJson(
            { error: error?.message || "Director data lookup failed" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "SUPERADMIN"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const group = await resolveDirectorGroup(auth.context.user.id, auth.context.user.role);
        if (!group) {
            return portalJson({ error: "School group not found" }, { status: 404 });
        }

        const body = await req.json();
        const action = String(body?.action || "").toUpperCase();

        switch (action) {
            case "UPDATE_GROUP_BRANDING": {
                const name = String(body?.name || group.name).trim();
                const email = body?.email !== undefined ? String(body.email).trim() || null : group.email;
                const themePrimary =
                    body?.themePrimary && /^#[0-9a-f]{3,8}$/i.test(String(body.themePrimary))
                        ? String(body.themePrimary).trim()
                        : group.themePrimary;
                const themeSecondary =
                    body?.themeSecondary && /^#[0-9a-f]{3,8}$/i.test(String(body.themeSecondary))
                        ? String(body.themeSecondary).trim()
                        : group.themeSecondary;

                let nextLogoUrl = group.logoUrl;
                if (typeof body?.logoBase64 === "string" && body.logoBase64.trim()) {
                    const rawB64 = body.logoBase64.includes(",")
                        ? body.logoBase64.split(",")[1] || ""
                        : body.logoBase64;
                    const mimeType = body.logoMimeType || "image/png";
                    const buf = Buffer.from(rawB64, "base64");
                    const file = new File([buf], body.logoFileName || "group-logo.png", { type: mimeType });
                    const uploadRes = await uploadBrandingLogoAsset(file, `group-${group.id}`);
                    if (uploadRes.error || !uploadRes.url) {
                        return portalJson({ error: uploadRes.error || "Logo upload failed" }, { status: 400 });
                    }
                    nextLogoUrl = uploadRes.url;
                }

                const updatedGroup = await db.schoolGroup.update({
                    where: { id: group.id },
                    data: {
                        name,
                        email,
                        themePrimary,
                        themeSecondary,
                        logoUrl: nextLogoUrl,
                    },
                });

                if (body?.cascadeToCampuses !== false) {
                    await db.school.updateMany({
                        where: { groupId: group.id, deletedAt: null },
                        data: {
                            name,
                            themePrimary,
                            themeSecondary,
                            logoUrl: nextLogoUrl,
                        },
                    });
                }

                try {
                    const { updateTag } = await import("next/cache");
                    updateTag("tenant-branding");
                } catch {
                    // Non-blocking cache invalidation
                }

                return portalJson({ success: true, group: updatedGroup });
            }

            case "RENAME_CAMPUS": {
                const campusId = String(body?.campusId || "").trim();
                const campusName = String(body?.campusName || "").trim();
                if (!campusId || !campusName) {
                    return portalJson({ error: "campusId and campusName are required" }, { status: 400 });
                }
                const updated = await db.school.updateMany({
                    where: { id: campusId, groupId: group.id, deletedAt: null },
                    data: { campusName },
                });
                if (updated.count === 0) {
                    return portalJson({ error: "Campus not found" }, { status: 404 });
                }
                return portalJson({ success: true });
            }

            case "RESET_STAFF_PASSWORD": {
                const targetUserId = String(body?.userId || "").trim();
                const newPassword = String(body?.password || "").trim();
                if (!targetUserId || newPassword.length < 8) {
                    return portalJson(
                        { error: "Target staff user ID and a password of at least 8 characters are required." },
                        { status: 400 }
                    );
                }
                const staffUser = await db.user.findFirst({
                    where: {
                        id: targetUserId,
                        role: { in: ["ADMIN", "TEACHER"] },
                        school: { groupId: group.id, deletedAt: null },
                    },
                    select: { id: true },
                });
                if (!staffUser) {
                    return portalJson({ error: "Staff account not found in your institution" }, { status: 404 });
                }
                await db.user.update({
                    where: { id: staffUser.id },
                    data: {
                        hashedPassword: await bcrypt.hash(newPassword, 12),
                        encryptedPassword: encryptPassword(newPassword),
                        mustChangePassword: true,
                    },
                });
                return portalJson({ success: true });
            }

            case "SEND_ANNOUNCEMENT": {
                const title = String(body?.title || "").trim();
                const content = String(body?.content || "").trim();
                const targetAdminIds: string[] = Array.isArray(body?.targetAdminIds)
                    ? body.targetAdminIds.filter(Boolean)
                    : [];
                const attachment = body?.attachment || null;

                if (!title || (!content && !attachment) || targetAdminIds.length === 0) {
                    return portalJson(
                        { error: "Headline, at least one target Campus Admin, and message or file attachment are required." },
                        { status: 400 }
                    );
                }
                if (attachment && Number(attachment.fileSize || 0) > MAX_ANNOUNCEMENT_FILE_BYTES) {
                    return portalJson({ error: "Attachment exceeds 20 MB limit." }, { status: 400 });
                }

                const rawPath = attachment?.storagePath ? String(attachment.storagePath) : "";
                const resolvedUrl = attachment
                    ? rawPath.startsWith("/") || rawPath.startsWith("http")
                        ? rawPath
                        : isProd
                          ? getPublicUrlFromPath(rawPath)
                          : rawPath
                    : null;

                const created = await db.directorAnnouncement.create({
                    data: {
                        groupId: group.id,
                        senderId: auth.context.user.id,
                        title,
                        content,
                        fileName: attachment ? attachment.fileName : null,
                        fileUrl: resolvedUrl,
                        fileSize: attachment ? Number(attachment.fileSize || 0) : null,
                        mimeType: attachment ? attachment.mimeType || "application/octet-stream" : null,
                        targetAdminIds,
                        readByAdminIds: [],
                    },
                });
                return portalJson({ success: true, announcement: created }, { status: 201 });
            }

            case "DELETE_ANNOUNCEMENT": {
                const id = String(body?.announcementId || "").trim();
                const existing = await db.directorAnnouncement.findFirst({
                    where: { id, groupId: group.id },
                    select: { id: true, fileUrl: true },
                });
                if (!existing) {
                    return portalJson({ error: "Announcement not found" }, { status: 404 });
                }
                if (existing.fileUrl) {
                    await deleteStoredFileAsset(existing.fileUrl);
                }
                await db.directorAnnouncement.delete({ where: { id } });
                return portalJson({ success: true });
            }

            default:
                return portalJson({ error: `Unsupported director action: ${action}` }, { status: 400 });
        }
    } catch (error: any) {
        console.error("[portal/director/actions POST] Error:", error);
        return portalJson(
            { error: error?.message || "Director operation failed" },
            { status: 500 }
        );
    }
}

