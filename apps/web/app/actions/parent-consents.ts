"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { extractRequestMeta } from "@/lib/audit-log";
import {
    updateAuthorizedWardConsent,
    type ConsentFlagsState,
} from "@/lib/parental-consent";

export async function saveParentConsentAction(input: {
    studentId: string;
    consentCoreProcessing: boolean;
    consentMediaPublicity: boolean;
    consentThirdPartyEdtech: boolean;
    consentAcademicAnalytics: boolean;
}) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return { success: false as const, error: "Unauthorized" };
        }
        const u = session.user as any;
        const headerStore = await headers();
        const reqMeta = extractRequestMeta(headerStore);

        const res = await updateAuthorizedWardConsent({
            actor: {
                userId: String(u.id),
                name: String(u.name || "Parent / Guardian"),
                email: u.email ? String(u.email) : null,
                role: String(u.role || ""),
                schoolId: u.schoolId ? String(u.schoolId) : null,
                groupId: u.groupId ? String(u.groupId) : null,
                ipAddress: reqMeta.ipAddress,
                userAgent: reqMeta.userAgent,
            },
            studentId: input.studentId,
            flags: {
                consentCoreProcessing: input.consentCoreProcessing,
                consentMediaPublicity: input.consentMediaPublicity,
                consentThirdPartyEdtech: input.consentThirdPartyEdtech,
                consentAcademicAnalytics: input.consentAcademicAnalytics,
            } satisfies ConsentFlagsState,
        });

        if (!res.ok) {
            return { success: false as const, error: res.error };
        }

        revalidatePath("/parent/dashboard");
        revalidatePath("/parent/dashboard/consents");
        return {
            success: true as const,
            consent: res.consent,
            event: res.event,
        };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to update parental consent settings.",
        };
    }
}

