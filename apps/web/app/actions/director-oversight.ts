"use server";

import { prisma as db } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit-log";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { assertActiveServerUserSession } from "@/lib/server-session";
import { revalidatePath } from "next/cache";
import {
    fetchDirectorAdminsDirectory,
    fetchDirectorBroadsheetData,
    fetchDirectorENotesOversight,
    fetchDirectorExamDetail,
    fetchDirectorExamsHub,
    fetchDirectorReportCardsContext,
    fetchDirectorTeachersDirectory,
    updateDirectorStaffPassword,
} from "@/lib/portal-director/oversight-queries";

function checkDynamicBailout(error: any) {
    if (
        error?.digest === "DYNAMIC_SERVER_USAGE" ||
        error?.message?.includes("Dynamic server usage") ||
        error?.digest?.startsWith("NEXT_REDIRECT") ||
        error?.message?.includes("NEXT_REDIRECT")
    ) {
        throw error;
    }
}

async function authenticateDirector() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");

    const user = session.user as any;
    if (user.role !== "DIRECTOR" && user.role !== "SUPERADMIN") {
        throw new Error("Forbidden: Requires School Director privileges");
    }

    await assertActiveServerUserSession(user.id, user.tv);

    const directorProfile = await db.directorProfile.findUnique({
        where: { userId: user.id },
        include: { group: true },
    });

    if (!directorProfile || !directorProfile.group) {
        throw new Error("Director profile or School Group not found");
    }

    return {
        userId: user.id,
        groupId: directorProfile.groupId,
        group: directorProfile.group,
    };
}

export async function getDirectorAdminsDirectory() {
    try {
        const { group } = await authenticateDirector();
        const data = await fetchDirectorAdminsDirectory(group);
        return { success: true as const, ...data };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("getDirectorAdminsDirectory Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to load campus administrators."),
        };
    }
}

export async function getDirectorTeachersDirectory() {
    try {
        const { group } = await authenticateDirector();
        const data = await fetchDirectorTeachersDirectory(group);
        return { success: true as const, ...data };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("getDirectorTeachersDirectory Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to load faculty directory."),
        };
    }
}

export async function directorSetStaffPassword(data: {
    userId: string;
    customPassword?: string;
    requireChangeOnLogin?: boolean;
}) {
    try {
        const { userId: actorUserId, group } = await authenticateDirector();
        const result = await updateDirectorStaffPassword({
            groupId: group.id,
            userId: data.userId,
            customPassword: data.customPassword,
            requireChangeOnLogin: data.requireChangeOnLogin,
        });

        if (!result.ok) {
            return { success: false as const, error: result.error };
        }

        await recordAuditLog({
            groupId: group.id,
            actorUserId,
            actorRole: "DIRECTOR",
            action: "STAFF_PASSWORD_RESET",
            resourceType: "USER",
            resourceId: data.userId,
            metadata: {
                channel: "WEB_DIRECTOR",
                requireChangeOnLogin: Boolean(data.requireChangeOnLogin),
            },
        });

        revalidatePath("/director/administrators");
        revalidatePath("/director/teachers");
        revalidatePath("/director/analytics/staff");

        return {
            success: true as const,
            password: result.password,
        };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("directorSetStaffPassword Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to update staff password."),
        };
    }
}

export async function getDirectorExamsHub() {
    try {
        const { group } = await authenticateDirector();
        const data = await fetchDirectorExamsHub(group);
        return { success: true as const, ...data };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("getDirectorExamsHub Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to load institutional exams."),
        };
    }
}

export async function getDirectorExamDetail(examId: string) {
    try {
        const { group } = await authenticateDirector();
        const result = await fetchDirectorExamDetail(group, examId);
        if (!result.ok) {
            return { success: false as const, error: result.error };
        }
        return {
            success: true as const,
            exam: result.exam,
            questions: result.questions,
            submissions: result.submissions,
            stats: result.stats,
        };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("getDirectorExamDetail Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to load exam details."),
        };
    }
}

export async function getDirectorBroadsheetData(params: {
    campusId?: string;
    sessionId?: string;
    termId?: string;
    classId?: string;
    armId?: string;
    includePending?: boolean;
    includeLogoData?: boolean;
}) {
    try {
        const { group } = await authenticateDirector();
        const data = await fetchDirectorBroadsheetData(group, params);
        return { success: true as const, ...data };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("getDirectorBroadsheetData Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to load institutional broadsheet."),
        };
    }
}

export async function getDirectorReportCardsContext() {
    try {
        const { group } = await authenticateDirector();
        const data = await fetchDirectorReportCardsContext(group);
        return { success: true as const, ...data };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("getDirectorReportCardsContext Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to load report card context."),
        };
    }
}

export async function getDirectorENotesOversight() {
    try {
        const { group } = await authenticateDirector();
        const data = await fetchDirectorENotesOversight(group);
        return { success: true as const, ...data };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("getDirectorENotesOversight Error:", error);
        return {
            success: false as const,
            error: String(error?.message || "Failed to load E-Notes oversight."),
        };
    }
}
