export const ALLOWED_TERMINATION_CATEGORIES = [
    "RESIGNED",
    "DISMISSED",
    "CONTRACT_ENDED",
    "TRANSFERRED",
    "ADMINISTRATIVE_HOLD",
] as const;

export type TerminationCategory = (typeof ALLOWED_TERMINATION_CATEGORIES)[number];

export type PersonnelLifecycleMode =
    | "TERMINATE"
    | "SUSPEND"
    | "FORCE_SIGNOUT"
    | "REINSTATE"
    | "HARD_DELETE";

export const ALLOWED_OFFLINE_AUTH_DAYS = [0, 7, 14, 30] as const;

export interface PersonnelActor {
    userId: string;
    name: string;
    email?: string | null;
    role: string;
    permissions?: string[];
}

export interface PersonnelPreservedRecordCounts {
    examsCreated: number;
    eNotesUploaded: number;
    lessonNotesAuthored: number;
    lessonNotesReviewed: number;
    schemesAuthored: number;
    scoreSubmissions: number;
    mockSubmissions: number;
    teachingProgress: number;
    verifiedTeachingProgress: number;
    totalPreservedRecords: number;
    canHardDelete: boolean;
}

export function buildPreservedRecordSummary(raw: {
    examsCreated?: number;
    eNotesUploaded?: number;
    lessonNotesAuthored?: number;
    lessonNotesReviewed?: number;
    schemesAuthored?: number;
    scoreSubmissions?: number;
    mockSubmissions?: number;
    teachingProgress?: number;
    verifiedTeachingProgress?: number;
}): PersonnelPreservedRecordCounts {
    const examsCreated = raw.examsCreated ?? 0;
    const eNotesUploaded = raw.eNotesUploaded ?? 0;
    const lessonNotesAuthored = raw.lessonNotesAuthored ?? 0;
    const lessonNotesReviewed = raw.lessonNotesReviewed ?? 0;
    const schemesAuthored = raw.schemesAuthored ?? 0;
    const scoreSubmissions = raw.scoreSubmissions ?? 0;
    const mockSubmissions = raw.mockSubmissions ?? 0;
    const teachingProgress = raw.teachingProgress ?? 0;
    const verifiedTeachingProgress = raw.verifiedTeachingProgress ?? 0;

    const totalPreservedRecords =
        examsCreated +
        eNotesUploaded +
        lessonNotesAuthored +
        lessonNotesReviewed +
        schemesAuthored +
        scoreSubmissions +
        mockSubmissions +
        teachingProgress +
        verifiedTeachingProgress;

    return {
        examsCreated,
        eNotesUploaded,
        lessonNotesAuthored,
        lessonNotesReviewed,
        schemesAuthored,
        scoreSubmissions,
        mockSubmissions,
        teachingProgress,
        verifiedTeachingProgress,
        totalPreservedRecords,
        canHardDelete: totalPreservedRecords === 0,
    };
}

export function canActorManagePersonnel(params: {
    actorUserId: string;
    actorRole: string;
    actorPermissions?: string[];
    isMultiCampusSchool: boolean;
    targetUserId: string;
    targetRole: string;
}): { ok: true } | { ok: false; status: number; error: string } {
    if (params.actorUserId === params.targetUserId) {
        return {
            ok: false,
            status: 400,
            error: "You cannot suspend, revoke, or terminate your own active session.",
        };
    }

    const targetRole = String(params.targetRole || "").toUpperCase();
    if (targetRole !== "TEACHER" && targetRole !== "ADMIN") {
        return {
            ok: false,
            status: 403,
            error: "Only academic staff (Teachers & Campus Administrators) can be managed via personnel lifecycle controls.",
        };
    }

    const actorRole = String(params.actorRole || "").toUpperCase();
    if (actorRole === "SUPERADMIN" || actorRole === "DIRECTOR") {
        return { ok: true };
    }

    if (actorRole !== "ADMIN") {
        return { ok: false, status: 403, error: "Forbidden." };
    }

    const perms = params.actorPermissions || [];
    const hasUsersManage = perms.includes("FULL_ADMIN") || perms.includes("USERS_MANAGE");

    if (targetRole === "TEACHER") {
        if (!hasUsersManage) {
            return {
                ok: false,
                status: 403,
                error: "Requires Users & Rosters or Full Administrator permission to manage teacher access.",
            };
        }
        return { ok: true };
    }

    if (params.isMultiCampusSchool) {
        return {
            ok: false,
            status: 403,
            error: "In multi-campus institutions, only the School Director can suspend, terminate, reinstate, or delete Campus Administrators.",
        };
    }

    if (!perms.includes("FULL_ADMIN")) {
        return {
            ok: false,
            status: 403,
            error: "Only a Full Administrator may manage another Administrator's portal access.",
        };
    }

    return { ok: true };
}

export function evaluateUserAccessState(input: {
    accessStatus?: string | null;
    revokedReason?: string | null;
    suspendedUntil?: Date | string | null;
    claimTokenVersion?: number | null;
    dbTokenVersion?: number | null;
    enforceTokenVersion?: boolean;
    now?: Date;
}):
    | { ok: true; autoLiftSuspension?: boolean }
    | {
          ok: false;
          status: number;
          code: "ACCOUNT_TERMINATED" | "ACCOUNT_SUSPENDED" | "SESSION_REVOKED";
          error: string;
      } {
    const now = input.now || new Date();
    const status = String(input.accessStatus || "ACTIVE").toUpperCase();

    if (status === "TERMINATED") {
        return {
            ok: false,
            status: 401,
            code: "ACCOUNT_TERMINATED",
            error: input.revokedReason
                ? `Your portal access has been revoked: ${input.revokedReason}`
                : "Your portal access has been terminated by your school administrator.",
        };
    }

    if (status === "SUSPENDED") {
        const untilDate = input.suspendedUntil ? new Date(input.suspendedUntil) : null;
        if (untilDate && Number.isFinite(untilDate.getTime()) && untilDate.getTime() <= now.getTime()) {
            return { ok: true, autoLiftSuspension: true };
        }
        const untilStr =
            untilDate && Number.isFinite(untilDate.getTime())
                ? ` until ${untilDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                : "";
        return {
            ok: false,
            status: 401,
            code: "ACCOUNT_SUSPENDED",
            error: input.revokedReason
                ? `Your portal access is suspended${untilStr}: ${input.revokedReason}`
                : `Your portal access has been suspended${untilStr}. Contact your school administrator.`,
        };
    }

    if (input.enforceTokenVersion !== false) {
        const dbTv = typeof input.dbTokenVersion === "number" ? input.dbTokenVersion : 1;
        const claimTv =
            typeof input.claimTokenVersion === "number" ? input.claimTokenVersion : 1;
        if (claimTv !== dbTv) {
            return {
                ok: false,
                status: 401,
                code: "SESSION_REVOKED",
                error: "Your session has been signed out or revoked. Please sign in again.",
            };
        }
    }

    return { ok: true };
}

