export type AdminPermissionScope =
    | "FULL_ADMIN"
    | "ACADEMICS_EXAMS"
    | "FINANCE_BILLS"
    | "USERS_MANAGE"
    | "WELFARE_HEALTH"
    | "COMPLIANCE_EXPORT";

export interface AdminPermissionDescriptor {
    scope: AdminPermissionScope;
    label: string;
    shortLabel: string;
    description: string;
}

export const ALL_ADMIN_PERMISSION_SCOPES: AdminPermissionDescriptor[] = [
    {
        scope: "FULL_ADMIN",
        label: "Full Administrator",
        shortLabel: "Full Admin",
        description: "Unrestricted campus administration, settings, co-admin staffing, and all modules.",
    },
    {
        scope: "ACADEMICS_EXAMS",
        label: "Academics & CBT Exams",
        shortLabel: "Academics & CBT",
        description: "Classes, subjects, grading systems, score review, broadsheets, report sheets, e-notes, and CBT assessments.",
    },
    {
        scope: "FINANCE_BILLS",
        label: "Finance & School Bills",
        shortLabel: "Finance & Bills",
        description: "Drafting, duplicating, publishing, and exporting school fee bills and invoices only (no grades, CBT, or health notes).",
    },
    {
        scope: "USERS_MANAGE",
        label: "Staff, Students & Parents",
        shortLabel: "Directory & Rosters",
        description: "Onboarding/updating students, teachers, parents, class allocations, and school announcements.",
    },
    {
        scope: "WELFARE_HEALTH",
        label: "Student Health & Conduct",
        shortLabel: "Welfare & Conduct",
        description: "Access and manage encrypted student medical/allergy profiles and disciplinary logs.",
    },
    {
        scope: "COMPLIANCE_EXPORT",
        label: "Compliance & Data Exports",
        shortLabel: "Data Exports",
        description: "Generate institutional exports, audit packets, and verified compliance reports.",
    },
];

const VALID_SCOPES = new Set<AdminPermissionScope>(
    ALL_ADMIN_PERMISSION_SCOPES.map((s) => s.scope)
);

export function inferDefaultAdminPermissions(roleTitle?: string | null): AdminPermissionScope[] {
    const clean = String(roleTitle || "").trim().toLowerCase();
    if (!clean) return ["FULL_ADMIN"];

    if (/(bursar|account|finance|treasurer|billing|cashier)/.test(clean)) {
        return ["FINANCE_BILLS"];
    }
    if (/(matron|nurse|health|medical|welfare|counsel|guidance|discipline)/.test(clean)) {
        return ["WELFARE_HEALTH"];
    }
    if (/(registrar|admission|hr|human\s*resource|enrollment|record)/.test(clean)) {
        return ["USERS_MANAGE"];
    }
    if (/(exam|assessment|curriculum|academic|studies|dean)/.test(clean)) {
        return ["ACADEMICS_EXAMS"];
    }
    if (/(compliance|privacy|audit|dpco|dpo)/.test(clean)) {
        return ["COMPLIANCE_EXPORT"];
    }
    return ["FULL_ADMIN"];
}

export function normalizeAdminPermissions(
    rawPermissions?: unknown,
    fallbackScope?: unknown
): AdminPermissionScope[] {
    const collected: AdminPermissionScope[] = [];
    if (Array.isArray(rawPermissions)) {
        for (const item of rawPermissions) {
            const candidate = String(item || "").trim().toUpperCase() as AdminPermissionScope;
            if (VALID_SCOPES.has(candidate) && !collected.includes(candidate)) {
                collected.push(candidate);
            }
        }
    }
    if (collected.length > 0) {
        if (collected.includes("FULL_ADMIN")) {
            return ["FULL_ADMIN"];
        }
        return collected;
    }

    const fallback = String(fallbackScope || "").trim().toUpperCase() as AdminPermissionScope;
    if (VALID_SCOPES.has(fallback)) {
        return [fallback];
    }
    return ["FULL_ADMIN"];
}

export function resolvePrimaryAdminScope(permissions: AdminPermissionScope[]): AdminPermissionScope {
    if (permissions.includes("FULL_ADMIN") || permissions.length === 0) {
        return "FULL_ADMIN";
    }
    return permissions[0]!;
}

export function getEffectiveUserAdminScopes(user: {
    role?: string | null;
    adminPermissionScope?: string | null;
    adminPermissions?: string[] | null;
}): Set<AdminPermissionScope> {
    const role = String(user?.role || "").toUpperCase();
    if (role === "DIRECTOR" || role === "SUPERADMIN") {
        return new Set(ALL_ADMIN_PERMISSION_SCOPES.map((s) => s.scope));
    }
    if (role !== "ADMIN") {
        return new Set();
    }

    const normalized = normalizeAdminPermissions(user.adminPermissions, user.adminPermissionScope);
    if (normalized.includes("FULL_ADMIN")) {
        return new Set(ALL_ADMIN_PERMISSION_SCOPES.map((s) => s.scope));
    }
    return new Set(normalized);
}

export function hasAnyAdminScope(
    user: {
        role?: string | null;
        adminPermissionScope?: string | null;
        adminPermissions?: string[] | null;
    },
    allowedScopes: AdminPermissionScope[]
): boolean {
    const role = String(user?.role || "").toUpperCase();
    if (role === "DIRECTOR" || role === "SUPERADMIN") return true;
    if (role !== "ADMIN") return false;
    const effective = getEffectiveUserAdminScopes(user);
    if (effective.has("FULL_ADMIN")) return true;
    return allowedScopes.some((s) => effective.has(s));
}

export function formatAdminScopeError(required: AdminPermissionScope[]): string {
    const labels = required
        .map((s) => ALL_ADMIN_PERMISSION_SCOPES.find((d) => d.scope === s)?.label || s)
        .join(" or ");
    return `Forbidden: Your administrator capability scope does not include ${labels}.`;
}

export const ADMIN_VIEW_REQUIRED_SCOPES: Record<string, AdminPermissionScope[]> = {
    parents: ["USERS_MANAGE"],
    admins: ["USERS_MANAGE", "FULL_ADMIN"],
    administrators: ["USERS_MANAGE", "FULL_ADMIN"],
    submissions: ["ACADEMICS_EXAMS"],
    broadsheet: ["ACADEMICS_EXAMS", "COMPLIANCE_EXPORT"],
    report_sheets: ["ACADEMICS_EXAMS"],
    comments: ["ACADEMICS_EXAMS"],
    expiry: ["ACADEMICS_EXAMS", "USERS_MANAGE"],
    credentials: ["USERS_MANAGE", "COMPLIANCE_EXPORT"],
    lesson_notes: ["ACADEMICS_EXAMS"],
};

export const ADMIN_ACTION_REQUIRED_SCOPES: Record<string, AdminPermissionScope[]> = {
    // Full Admin governance
    CREATE_ADMIN: ["FULL_ADMIN"],
    ADD_ADMIN: ["FULL_ADMIN"],
    DELETE_ADMIN: ["FULL_ADMIN"],
    TERMINATE_ADMIN: ["FULL_ADMIN"],
    SUSPEND_ADMIN: ["FULL_ADMIN"],
    REINSTATE_ADMIN: ["FULL_ADMIN"],
    FORCE_SIGNOUT_ADMIN: ["FULL_ADMIN"],
    UPDATE_ADMIN_PERMISSIONS: ["FULL_ADMIN"],
    UPDATE_OFFLINE_POLICY: ["FULL_ADMIN"],

    // Finance & Bills
    CREATE_BILLS_BATCH: ["FINANCE_BILLS"],
    UPDATE_BILL: ["FINANCE_BILLS"],
    DUPLICATE_BILL: ["FINANCE_BILLS"],
    DELETE_BILL: ["FINANCE_BILLS"],
    PUBLISH_BILL: ["FINANCE_BILLS"],
    PUBLISH_ALL_BILLS: ["FINANCE_BILLS"],
    UNPUBLISH_BILL: ["FINANCE_BILLS"],

    // Academics, Grading, Reports & Management Comments
    CREATE_SESSION: ["ACADEMICS_EXAMS"],
    UPDATE_SESSION: ["ACADEMICS_EXAMS"],
    SET_ACTIVE_SESSION: ["ACADEMICS_EXAMS"],
    TOGGLE_SESSION_STATUS: ["ACADEMICS_EXAMS"],
    DELETE_SESSION: ["ACADEMICS_EXAMS"],
    CREATE_TERM: ["ACADEMICS_EXAMS"],
    SET_ACTIVE_TERM: ["ACADEMICS_EXAMS"],
    TOGGLE_TERM_STATUS: ["ACADEMICS_EXAMS"],
    DELETE_TERM: ["ACADEMICS_EXAMS"],
    CREATE_MOCK: ["ACADEMICS_EXAMS"],
    TOGGLE_MOCK: ["ACADEMICS_EXAMS"],
    UPDATE_MOCK_GRADING: ["ACADEMICS_EXAMS"],
    DELETE_MOCK: ["ACADEMICS_EXAMS"],
    CREATE_CLASS: ["ACADEMICS_EXAMS"],
    UPDATE_CLASS: ["ACADEMICS_EXAMS"],
    TOGGLE_CLASS_STATUS: ["ACADEMICS_EXAMS"],
    DELETE_CLASS: ["ACADEMICS_EXAMS"],
    CREATE_ARM: ["ACADEMICS_EXAMS"],
    UPDATE_ARM: ["ACADEMICS_EXAMS"],
    DELETE_ARM: ["ACADEMICS_EXAMS"],
    CREATE_SUBJECT: ["ACADEMICS_EXAMS"],
    TOGGLE_SUBJECT_STATUS: ["ACADEMICS_EXAMS"],
    TOGGLE_SUBJECT_GROUP_STATUS: ["ACADEMICS_EXAMS"],
    DELETE_SUBJECT: ["ACADEMICS_EXAMS"],
    DELETE_SUBJECT_GROUP: ["ACADEMICS_EXAMS"],
    SYNC_SUBJECT_GROUP: ["ACADEMICS_EXAMS"],
    BULK_APPROVE_SUBMISSIONS: ["ACADEMICS_EXAMS"],
    APPROVE_SCORE_SUBMISSION: ["ACADEMICS_EXAMS"],
    REJECT_SCORE_SUBMISSION: ["ACADEMICS_EXAMS"],
    BULK_TOGGLE_STUDENT_REPORTS: ["ACADEMICS_EXAMS"],
    PUBLISH_REPORT_SHEETS: ["ACADEMICS_EXAMS"],
    SAVE_REPORT_SETTINGS: ["ACADEMICS_EXAMS"],
    SAVE_SIGNATORY_SETTINGS: ["ACADEMICS_EXAMS"],
    CREATE_COMMENT_CATEGORY: ["ACADEMICS_EXAMS"],
    TOGGLE_COMMENT_CATEGORY: ["ACADEMICS_EXAMS"],
    UPDATE_COMMENT_CATEGORY: ["ACADEMICS_EXAMS"],
    DELETE_COMMENT_CATEGORY: ["ACADEMICS_EXAMS"],
    CREATE_COMMENT_TEMPLATE: ["ACADEMICS_EXAMS"],
    CREATE_COMMENT_TEMPLATES_BATCH: ["ACADEMICS_EXAMS"],
    TOGGLE_COMMENT_TEMPLATE: ["ACADEMICS_EXAMS"],
    UPDATE_COMMENT_TEMPLATE: ["ACADEMICS_EXAMS"],
    UPDATE_COMMENT_RANGE_GROUP: ["ACADEMICS_EXAMS"],
    DELETE_COMMENT_TEMPLATE: ["ACADEMICS_EXAMS"],
    RESHUFFLE_COMMENT_CATEGORY: ["ACADEMICS_EXAMS"],
    UPLOAD_SIGNATURE: ["ACADEMICS_EXAMS"],
    REMOVE_SIGNATURE: ["ACADEMICS_EXAMS"],
    EXECUTE_PROMOTIONS: ["ACADEMICS_EXAMS"],
    LESSON_NOTE_SETTINGS_UPDATE: ["ACADEMICS_EXAMS"],
    LESSON_NOTE_TEMPLATE_SAVE: ["ACADEMICS_EXAMS"],
    LESSON_NOTE_TEMPLATE_DELETE: ["ACADEMICS_EXAMS"],
    LESSON_NOTE_DEPARTMENT_SAVE: ["ACADEMICS_EXAMS"],
    LESSON_NOTE_DEPARTMENT_DELETE: ["ACADEMICS_EXAMS"],
    LESSON_NOTE_ADMIN_REVIEW: ["ACADEMICS_EXAMS"],

    // Users, Rosters & Announcements
    CREATE_STUDENT: ["USERS_MANAGE"],
    UPDATE_STUDENT: ["USERS_MANAGE"],
    DELETE_STUDENT: ["USERS_MANAGE"],
    BULK_IMPORT_STUDENTS: ["USERS_MANAGE"],
    BULK_REMOVE_STUDENTS: ["USERS_MANAGE"],
    BULK_DELETE_STUDENTS: ["USERS_MANAGE"],
    RESET_STUDENT_PASSWORD: ["USERS_MANAGE"],
    CREATE_TEACHER: ["USERS_MANAGE"],
    UPDATE_TEACHER: ["USERS_MANAGE"],
    DELETE_TEACHER: ["USERS_MANAGE"],
    GET_PERSONNEL_IMPACT: ["USERS_MANAGE"],
    TERMINATE_TEACHER: ["USERS_MANAGE"],
    SUSPEND_TEACHER: ["USERS_MANAGE"],
    REINSTATE_TEACHER: ["USERS_MANAGE"],
    FORCE_SIGNOUT_TEACHER: ["USERS_MANAGE"],
    BULK_IMPORT_TEACHERS: ["USERS_MANAGE"],
    RESET_TEACHER_PASSWORD: ["USERS_MANAGE"],
    ASSIGN_TEACHER_SUBJECT: ["USERS_MANAGE"],
    ASSIGN_BULK_TEACHER_SUBJECT: ["USERS_MANAGE"],
    REMOVE_TEACHER_SUBJECT: ["USERS_MANAGE"],
    ASSIGN_CLASS_TEACHER: ["USERS_MANAGE"],
    REPLACE_CLASS_TEACHER: ["USERS_MANAGE"],
    REMOVE_CLASS_TEACHER: ["USERS_MANAGE"],
    LINK_STUDENT_TO_PARENT: ["USERS_MANAGE"],
    UNLINK_STUDENT_FROM_PARENT: ["USERS_MANAGE"],
    DELETE_PARENT: ["USERS_MANAGE"],
    CREATE_ANNOUNCEMENT: ["USERS_MANAGE"],
    DELETE_ANNOUNCEMENT: ["USERS_MANAGE"],

    // Welfare & Conduct
    UPSERT_STUDENT_HEALTH_RECORD: ["WELFARE_HEALTH"],
    CREATE_STUDENT_DISCIPLINARY_NOTE: ["WELFARE_HEALTH"],
    DELETE_STUDENT_DISCIPLINARY_NOTE: ["WELFARE_HEALTH"],
};
