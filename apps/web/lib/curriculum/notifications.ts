import { prisma } from "@/lib/db";

export interface DispatchAcademicEventInput {
    schoolId: string;
    dedupeKey: string;
    eventType:
        | "SCHEME_SUBMITTED"
        | "SCHEME_RETURNED"
        | "SCHEME_APPROVED"
        | "SCHEME_PUBLISHED"
        | "WEEK_ONE_VERIFIED"
        | "DEVIATION_REQUESTED"
        | "DEVIATION_REVIEWED";
    recipientUserIds: string[];
    title: string;
    body: string;
    routeTab?: string;
    metadata?: Record<string, unknown>;
}

/**
 * Records deduplicated academic notification dispatches per recipient + dedupeKey so
 * offline sync retries never trigger duplicate alert floods across Web or UniPort.
 */
export async function dispatchAcademicNotifications(
    input: DispatchAcademicEventInput
): Promise<void> {
    const cleanRecipients = Array.from(
        new Set(input.recipientUserIds.map((id) => String(id || "").trim()).filter(Boolean))
    );
    if (!input.schoolId || cleanRecipients.length === 0) return;

    await Promise.all(
        cleanRecipients.map(async (recipientUserId) => {
            const perRecipientKey = `${input.dedupeKey}:${recipientUserId}`;
            try {
                await prisma.academicNotificationDispatch.create({
                    data: {
                        schoolId: input.schoolId,
                        dedupeKey: perRecipientKey,
                        eventType: input.eventType,
                        recipientUserId,
                        payloadJson: {
                            title: input.title,
                            body: input.body,
                            routeTab: input.routeTab || "curriculum",
                            ...(input.metadata || {}),
                        } as object,
                    },
                });
            } catch (err: any) {
                // Ignore unique constraint duplicates cleanly
                if (err?.code === "P2002") return;
            }
        })
    );
}

