"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
    createStudentDisciplinaryNote,
    deleteStudentDisciplinaryNote,
    upsertStudentHealthRecord,
    type WelfareActor,
} from "@/lib/welfare-service";

async function resolveSessionActor(): Promise<WelfareActor> {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        throw new Error("Unauthorized");
    }
    const u = session.user as any;
    return {
        userId: String(u.id),
        name: String(u.name || "School Welfare Team"),
        role: String(u.role || ""),
        schoolId: u.schoolId ? String(u.schoolId) : null,
        groupId: u.groupId ? String(u.groupId) : null,
        adminPermissionScope: u.adminPermissionScope || null,
        adminPermissions: Array.isArray(u.adminPermissions) ? u.adminPermissions : undefined,
    };
}

export async function saveStudentHealthRecordAction(input: {
    studentId: string;
    bloodGroup?: string | null;
    genotype?: string | null;
    allergies?: string | null;
    medicalConditions?: string | null;
    emergencyContactName?: string | null;
    emergencyContactPhone?: string | null;
    emergencyInstructions?: string | null;
    shareAllergyBannerWithClassTeacher?: boolean;
}) {
    try {
        const actor = await resolveSessionActor();
        const result = await upsertStudentHealthRecord(actor, input);
        if (!result.ok) {
            return { success: false, error: result.error };
        }
        revalidatePath(`/admin/students/profile/${input.studentId}`);
        return { success: true, healthRecord: result.data };
    } catch (error: any) {
        return { success: false, error: error?.message || "Failed to update health record." };
    }
}

export async function addStudentDisciplinaryNoteAction(input: {
    studentId: string;
    category?: string;
    severity?: string;
    title: string;
    summary: string;
    actionTaken?: string | null;
    visibleToParent?: boolean;
    visibleToClassTeacher?: boolean;
    incidentDate?: string | null;
}) {
    try {
        const actor = await resolveSessionActor();
        const result = await createStudentDisciplinaryNote(actor, input);
        if (!result.ok) {
            return { success: false, error: result.error };
        }
        revalidatePath(`/admin/students/profile/${input.studentId}`);
        return { success: true, note: result.data };
    } catch (error: any) {
        return { success: false, error: error?.message || "Failed to add disciplinary note." };
    }
}

export async function removeStudentDisciplinaryNoteAction(noteId: string, studentId: string) {
    try {
        const actor = await resolveSessionActor();
        const result = await deleteStudentDisciplinaryNote(actor, noteId);
        if (!result.ok) {
            return { success: false, error: result.error };
        }
        revalidatePath(`/admin/students/profile/${studentId}`);
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error?.message || "Failed to delete disciplinary note." };
    }
}

