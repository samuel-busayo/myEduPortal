"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { assertActiveServerUserSession } from "@/lib/server-session";

// Nigerian secondary school defaults
const DEFAULT_CLUBS = [
    "Science Club", "Press Club", "Red Cross Society", "Debate Club",
    "Drama Club", "Music Club", "Sports Club", "Art Club",
    "Agriculture Club", "Health Club", "Literary & Debating Society",
    "Social & Cultural Club", "Mathematics Club", "Computer Club",
    "French Club", "Cadet Corps", "Quiz Club", "Environmental Club",
];

const DEFAULT_PREFECT_POSITIONS = [
    "Head Boy", "Head Girl", "Assistant Head Boy", "Assistant Head Girl",
    "Social Prefect", "Sports Prefect", "Health Prefect", "Library Prefect",
    "Dining Hall Prefect", "Sanitation Prefect", "Time Keeper Prefect",
    "Labour Prefect", "Chapel/Islamic Prefect", "Class Prefect",
];

const DEFAULT_CLASS_POSITIONS = [
    "Class Captain", "Assistant Class Captain", "Class Secretary",
    "Class Treasurer", "Class Representative", "Time Keeper",
    "Labour Prefect (Class)", "Sanitation Prefect (Class)",
];

async function authenticateClassTeacher() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;

    await assertActiveServerUserSession(user.id, user.tv);
    const { active: classAssignment } = await resolveActiveClassTeacher(user.id);
    if (!classAssignment) throw new Error("No class assignment found");
    return { user, classAssignment };
}

/** Ensure Nigerian defaults are seeded for this school (idempotent) */
async function ensureDefaults(schoolId: string) {
    await Promise.all([
        ...DEFAULT_CLUBS.map((name) =>
            (db as any).schoolClub.upsert({
                where: { name_schoolId: { name, schoolId } },
                update: {},
                create: { name, schoolId, isDefault: true },
            })
        ),
        ...DEFAULT_PREFECT_POSITIONS.map((name) =>
            (db as any).prefectPosition.upsert({
                where: { name_schoolId: { name, schoolId } },
                update: {},
                create: { name, schoolId, isDefault: true },
            })
        ),
        ...DEFAULT_CLASS_POSITIONS.map((name) =>
            (db as any).classPositionTitle.upsert({
                where: { name_schoolId: { name, schoolId } },
                update: {},
                create: { name, schoolId, isDefault: true },
            })
        ),
    ]);
}

/** Get all lookup lists for the report sheet wizard */
export async function getReportSheetLookups() {
    try {
        const { user } = await authenticateClassTeacher();
        await ensureDefaults(user.schoolId);

        const [clubs, prefects, positions] = await Promise.all([
            (db as any).schoolClub.findMany({ where: { schoolId: user.schoolId }, orderBy: { name: "asc" } }),
            (db as any).prefectPosition.findMany({ where: { schoolId: user.schoolId }, orderBy: { name: "asc" } }),
            (db as any).classPositionTitle.findMany({ where: { schoolId: user.schoolId }, orderBy: { name: "asc" } }),
        ]);
        return { clubs, prefects, positions };
    } catch (e: any) {
        return { error: e.message };
    }
}

/**
 * Upsert the shared "days opened" record for the class/arm/term/session.
 * Filling this on any one student updates it for all.
 */
export async function upsertDaysOpened(
    termId: string,
    sessionId: string,
    daysOpened: number
) {
    try {
        const { user, classAssignment } = await authenticateClassTeacher();
        const { classId, classArmId } = classAssignment;

        // Prisma v6 does not allow null in composite unique `where` for upsert.
        // Use findFirst + create/update instead when classArmId may be null.
        const existing = await (db as any).reportSheetSession.findFirst({
            where: {
                classId,
                classArmId: classArmId ?? null,
                termId,
                sessionId,
                schoolId: user.schoolId,
            },
        });
        if (existing) {
            await (db as any).reportSheetSession.update({
                where: { id: existing.id },
                data: { daysOpened },
            });
        } else {
            await (db as any).reportSheetSession.create({
                data: { classId, classArmId: classArmId ?? null, termId, sessionId, schoolId: user.schoolId, daysOpened },
            });
        }

        revalidatePath("/class/report-sheet");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

/**
 * Auto-save any partial student report data (all stages use the same upsert).
 */
export async function upsertStudentReportData(
    studentId: string,
    termId: string,
    sessionId: string,
    payload: {
        daysPresent?: number | null;
        psyNeatness?: number | null;
        psyPoliteness?: number | null;
        psyPunctuality?: number | null;
        psyCreativity?: number | null;
        psySports?: number | null;
        psyHandwriting?: number | null;
        psyVerbalFluency?: number | null;
        affAttentiveness?: number | null;
        affHonesty?: number | null;
        affCooperation?: number | null;
        affPerseverance?: number | null;
        clubs?: string[];
        prefectRoles?: string[];
        classPosition?: string | null;
        teacherComment?: string | null;
    }
) {
    try {
        const { user, classAssignment } = await authenticateClassTeacher();

        const student = await (db as any).studentProfile.findFirst({
            where: {
                id: studentId,
                classId: classAssignment.classId,
                ...(classAssignment.classArmId ? { classArmId: classAssignment.classArmId } : {}),
                status: "ACTIVE",
            },
        });
        if (!student) return { error: "Student not found or not in your class" };

        await (db as any).studentReportData.upsert({
            where: { studentId_termId_sessionId: { studentId, termId, sessionId } },
            update: { ...payload, schoolId: user.schoolId },
            create: { studentId, termId, sessionId, schoolId: user.schoolId, ...payload },
        });

        revalidatePath("/class/report-sheet");
        revalidatePath(`/class/report-sheet/${studentId}`);
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

/** Add a custom club for this school */
export async function addCustomClub(name: string) {
    try {
        const { user } = await authenticateClassTeacher();
        const trimmed = name.trim();
        if (!trimmed) return { error: "Club name is required" };

        const club = await (db as any).schoolClub.upsert({
            where: { name_schoolId: { name: trimmed, schoolId: user.schoolId } },
            update: {},
            create: { name: trimmed, schoolId: user.schoolId, isDefault: false },
        });
        revalidatePath("/class/report-sheet");
        return { success: true, club };
    } catch (e: any) {
        return { error: e.message };
    }
}

/** Add a custom prefect position for this school */
export async function addCustomPrefectPosition(name: string) {
    try {
        const { user } = await authenticateClassTeacher();
        const trimmed = name.trim();
        if (!trimmed) return { error: "Position name is required" };

        const position = await (db as any).prefectPosition.upsert({
            where: { name_schoolId: { name: trimmed, schoolId: user.schoolId } },
            update: {},
            create: { name: trimmed, schoolId: user.schoolId, isDefault: false },
        });
        revalidatePath("/class/report-sheet");
        return { success: true, position };
    } catch (e: any) {
        return { error: e.message };
    }
}

/** Add a custom class position title for this school */
export async function addCustomClassPosition(name: string) {
    try {
        const { user } = await authenticateClassTeacher();
        const trimmed = name.trim();
        if (!trimmed) return { error: "Position name is required" };

        const pos = await (db as any).classPositionTitle.upsert({
            where: { name_schoolId: { name: trimmed, schoolId: user.schoolId } },
            update: {},
            create: { name: trimmed, schoolId: user.schoolId, isDefault: false },
        });
        revalidatePath("/class/report-sheet");
        return { success: true, pos };
    } catch (e: any) {
        return { error: e.message };
    }
}
