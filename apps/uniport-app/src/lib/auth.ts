import { ENDPOINTS, resolvePortalAssetUrl } from "./config";
import { cbtDb } from "./db";
import { portalFetch } from "./portalApi";
import { isTauriRuntime, type StudentEcosystem } from "./runtimePlatform";
import { unifiedDb } from "./unifiedDb";

export type PortalRole = "DIRECTOR" | "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export interface CampusOption {
    id: string;
    name: string;
    campusName?: string | null;
    subdomain?: string;
    logoUrl?: string | null;
    themePrimary?: string | null;
    themeSecondary?: string | null;
}

export interface ClassTeacherAssignmentOption {
    id: string;
    classId: string;
    classArmId?: string | null;
    className: string;
    classArmName?: string | null;
}

export interface SchoolConfig {
    schoolId: string;
    schoolName: string;
    subdomain: string;
    groupId?: string | null;
    groupName?: string | null;
    isMultiCampus?: boolean;
    campuses?: CampusOption[];
    themePrimary: string;
    themeSecondary: string;
    logoUrl?: string | null;
    cachedLogoDataUrl?: string | null;
}

export interface PortalUser {
    id: string;
    name: string;
    email: string;
    role: PortalRole;
    schoolId: string | null;
    groupId: string | null;
    mustChangePassword?: boolean;
    studentProfileId?: string | null;
    teacherProfileId?: string | null;
    parentProfileId?: string | null;
    directorProfileId?: string | null;
    adminProfileId?: string | null;
    roleTitle?: string | null;
    admissionNumber?: string | null;
    classId?: string | null;
    classArmId?: string | null;
    className?: string | null;
    classArmName?: string | null;
    passportPhoto?: string | null;
    hasClassTeacherRole?: boolean;
    classTeacherAssignments?: ClassTeacherAssignmentOption[];
    children?: Array<{
        id: string;
        name: string;
        admissionNumber: string;
        className: string;
        classArmName?: string | null;
    }>;
}

export interface PortalSessionState {
    token: string;
    user: PortalUser;
    school: SchoolConfig;
    activeCampusId: string | null;
    activeClassId: string | null;
    signedInAt: number;
}

export interface SavedPortalAccount {
    userId: string;
    name: string;
    email: string;
    identifier: string;
    role: PortalRole;
    roleLabel: string;
    subdomain: string;
    schoolName: string;
    logoUrl?: string | null;
    themePrimary: string;
    rememberedPassword?: string;
    lastSession?: PortalSessionState;
    lastUsedAt: number;
}

/** Student interface preserved for pre-existing CBT Exam Engine components. */
export interface Student {
    id: string;
    userId?: string;
    name: string;
    admissionNumber: string;
    classId: string;
    className: string;
    classArmId?: string | null;
    classArmName?: string | null;
    schoolId: string;
    schoolName: string;
    subdomain: string;
    logoUrl?: string | null;
    themePrimary?: string | null;
    themeSecondary?: string | null;
    passportPhoto?: string | null;
}

export interface SavedLoginCredentials {
    subdomain: string;
    identifier: string;
    password?: string;
}

const ACTIVE_SESSION_KEY = "uniport_active_session_v1";
const SCHOOL_CONFIG_KEY = "uniport_school_config_v1";
const SAVED_ACCOUNTS_KEY = "saved_accounts_v1";
const REMEMBER_CREDS_PREFIX = "uniport_remembered:";
const ECOSYSTEM_PREFIX = "student_ecosystem:";

export function formatRoleLabel(user: Pick<PortalUser, "role" | "hasClassTeacherRole" | "roleTitle">): string {
    if (user.role === "DIRECTOR") return "School Director";
    if (user.role === "ADMIN") return user.roleTitle || "School Admin";
    if (user.role === "TEACHER") {
        return user.hasClassTeacherRole ? "Class Teacher & Subject Teacher" : "Teacher";
    }
    if (user.role === "STUDENT") return "Student";
    if (user.role === "PARENT") return "Parent / Guardian";
    return user.role;
}

export function normalizeSubdomainInput(raw: string): string {
    let clean = (raw || "").trim().toLowerCase();
    clean = clean.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] || "";
    clean = clean.replace(/:\d+$/, "").replace(/^www\./, "");
    clean = clean.replace(/\.(?:schmgtportal\.com|schmgtportal\.app|localhost)$/i, "");
    if (clean.includes(".")) {
        clean = clean.split(".")[0] || clean;
    }
    return clean.replace(/[^a-z0-9-]/g, "");
}

export async function cacheLogoDataUrl(resolvedUrl?: string | null): Promise<string | undefined> {
    const abs = resolvePortalAssetUrl(resolvedUrl);
    if (!abs) return undefined;
    if (abs.startsWith("data:")) return abs;
    try {
        const res = await fetch(abs);
        if (!res.ok) return undefined;
        const blob = await res.blob();
        if (blob.size > 350 * 1024) return undefined;
        return await new Promise<string | undefined>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () =>
                resolve(typeof reader.result === "string" ? reader.result : undefined);
            reader.onerror = () => resolve(undefined);
            reader.readAsDataURL(blob);
        });
    } catch {
        return undefined;
    }
}

export function mergeSchoolConfig(
    previous: SchoolConfig | null,
    fresh: SchoolConfig
): SchoolConfig {
    return {
        ...previous,
        ...fresh,
        cachedLogoDataUrl: fresh.cachedLogoDataUrl || previous?.cachedLogoDataUrl || null,
        logoUrl: resolvePortalAssetUrl(fresh.logoUrl) || previous?.logoUrl || null,
    };
}

export async function getSchoolConfig(): Promise<SchoolConfig | null> {
    try {
        const raw = await unifiedDb.getKv(SCHOOL_CONFIG_KEY);
        if (raw) return JSON.parse(raw) as SchoolConfig;
    } catch {
        // Fallback localStorage
    }
    try {
        const raw = localStorage.getItem(SCHOOL_CONFIG_KEY);
        return raw ? (JSON.parse(raw) as SchoolConfig) : null;
    } catch {
        return null;
    }
}

export async function saveSchoolConfig(fresh: SchoolConfig): Promise<SchoolConfig> {
    const prev = await getSchoolConfig();
    const merged = mergeSchoolConfig(prev, fresh);
    if (merged.logoUrl && !merged.cachedLogoDataUrl) {
        merged.cachedLogoDataUrl = (await cacheLogoDataUrl(merged.logoUrl)) || null;
    }
    const json = JSON.stringify(merged);
    await unifiedDb.setKv(SCHOOL_CONFIG_KEY, json);
    try {
        localStorage.setItem(SCHOOL_CONFIG_KEY, json);
    } catch {
        // Ignore
    }
    return merged;
}

export async function fetchSchoolMetadata(subdomain: string): Promise<SchoolConfig> {
    const clean = normalizeSubdomainInput(subdomain);
    if (!clean) {
        throw new Error("Please enter a valid school portal code or subdomain.");
    }
    const data = await portalFetch<any>(ENDPOINTS.PROVISION(clean));
    const config: SchoolConfig = {
        schoolId: data.schoolId || data.campuses?.[0]?.id || "",
        schoolName: data.name || data.schoolName || clean,
        subdomain: data.subdomain || clean,
        groupId: data.groupId || null,
        groupName: data.groupName || null,
        isMultiCampus: Boolean(data.isMultiCampus),
        campuses: Array.isArray(data.campuses) ? data.campuses : [],
        themePrimary: data.themePrimary || "#1e3a5f",
        themeSecondary: data.themeSecondary || "#c8a84b",
        logoUrl: resolvePortalAssetUrl(data.logoUrl),
    };
    return saveSchoolConfig(config);
}

/**
 * Persists Student Ecosystem ("PORTAL" | "EXAM_ROOM") per userId in SQLite + localStorage.
 * Intentionally survives BOTH app restarts AND explicit logout -> re-login cycles!
 */
export async function getStudentEcosystem(
    userId: string | null | undefined
): Promise<StudentEcosystem> {
    if (!userId) return "PORTAL";
    const key = `${ECOSYSTEM_PREFIX}${userId}`;
    try {
        const raw = await unifiedDb.getKv(key);
        if (raw === "EXAM_ROOM" || raw === "PORTAL") return raw;
    } catch {
        // Fallback
    }
    try {
        const raw = localStorage.getItem(key);
        if (raw === "EXAM_ROOM" || raw === "PORTAL") return raw;
    } catch {
        // Ignore
    }
    return "PORTAL";
}

export async function setStudentEcosystem(
    userId: string | null | undefined,
    ecosystem: StudentEcosystem
): Promise<void> {
    if (!userId) return;
    const key = `${ECOSYSTEM_PREFIX}${userId}`;
    try {
        localStorage.setItem(key, ecosystem);
    } catch {
        // Ignore
    }
    await unifiedDb.setKv(key, ecosystem);
}

export async function getActivePortalSession(): Promise<PortalSessionState | null> {
    try {
        const raw = await unifiedDb.getKv(ACTIVE_SESSION_KEY);
        if (raw) return JSON.parse(raw) as PortalSessionState;
    } catch {
        // Fallback
    }
    try {
        const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
        return raw ? (JSON.parse(raw) as PortalSessionState) : null;
    } catch {
        return null;
    }
}

export async function syncStudentToCbtVault(session: PortalSessionState): Promise<void> {
    if (session.user.role !== "STUDENT" || !isTauriRuntime()) return;
    try {
        await cbtDb.getDb();
    } catch (err) {
        console.warn("[auth] CBT SQLite vault init warning:", err);
    }
}

export async function savePortalSession(session: PortalSessionState): Promise<PortalSessionState> {
    const mergedSchool = await saveSchoolConfig(session.school);
    const nextSession: PortalSessionState = {
        ...session,
        school: mergedSchool,
    };
    const json = JSON.stringify(nextSession);
    await unifiedDb.setKv(ACTIVE_SESSION_KEY, json);
    try {
        localStorage.setItem(ACTIVE_SESSION_KEY, json);
    } catch {
        // Ignore
    }
    await syncStudentToCbtVault(nextSession);
    return nextSession;
}

export async function updateActivePortalSession(
    patch: Partial<Pick<PortalSessionState, "activeCampusId" | "activeClassId" | "school" | "user">>
): Promise<PortalSessionState | null> {
    const current = await getActivePortalSession();
    if (!current) return null;
    const updated: PortalSessionState = {
        ...current,
        ...patch,
        school: patch.school ? mergeSchoolConfig(current.school, patch.school) : current.school,
        user: patch.user ? { ...current.user, ...patch.user } : current.user,
    };
    await savePortalSession(updated);
    await upsertSavedAccountFromSession(updated, updated.user.admissionNumber || updated.user.email);
    return updated;
}

/**
 * Logs out of the active session while deliberately preserving:
 * - saved_accounts_v1 (Saved Logins switcher)
 * - student_ecosystem:{userId} (Portal vs Exam Room persistence across logout)
 * - offline_mutations & offline_snapshots
 */
export async function logoutPortalSession(): Promise<void> {
    await unifiedDb.deleteKv(ACTIVE_SESSION_KEY);
    try {
        localStorage.removeItem(ACTIVE_SESSION_KEY);
    } catch {
        // Ignore
    }
}

export async function listSavedPortalAccounts(): Promise<SavedPortalAccount[]> {
    try {
        const raw = await unifiedDb.getKv(SAVED_ACCOUNTS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as SavedPortalAccount[];
            return Array.isArray(parsed)
                ? parsed.sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0))
                : [];
        }
    } catch {
        // Fallback
    }
    try {
        const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
        return raw ? (JSON.parse(raw) as SavedPortalAccount[]) : [];
    } catch {
        return [];
    }
}

export async function upsertSavedAccountFromSession(
    session: PortalSessionState,
    identifier: string,
    rememberedPassword?: string
): Promise<void> {
    const existing = await listSavedPortalAccounts();
    const prev = existing.find((a) => a.userId === session.user.id);
    const entry: SavedPortalAccount = {
        userId: session.user.id,
        name: session.user.name,
        email: session.user.email,
        identifier: identifier || prev?.identifier || session.user.admissionNumber || session.user.email,
        role: session.user.role,
        roleLabel: formatRoleLabel(session.user),
        subdomain: session.school.subdomain,
        schoolName: session.school.schoolName,
        logoUrl: session.school.cachedLogoDataUrl || session.school.logoUrl || null,
        themePrimary: session.school.themePrimary,
        rememberedPassword:
            rememberedPassword !== undefined ? rememberedPassword : prev?.rememberedPassword,
        lastSession: session,
        lastUsedAt: Date.now(),
    };
    const next = [entry, ...existing.filter((a) => a.userId !== session.user.id)].slice(0, 12);
    const json = JSON.stringify(next);
    await unifiedDb.setKv(SAVED_ACCOUNTS_KEY, json);
    try {
        localStorage.setItem(SAVED_ACCOUNTS_KEY, json);
    } catch {
        // Ignore
    }
}

export async function removeSavedPortalAccount(userId: string): Promise<SavedPortalAccount[]> {
    const next = (await listSavedPortalAccounts()).filter((a) => a.userId !== userId);
    const json = JSON.stringify(next);
    await unifiedDb.setKv(SAVED_ACCOUNTS_KEY, json);
    try {
        localStorage.setItem(SAVED_ACCOUNTS_KEY, json);
    } catch {
        // Ignore
    }
    return next;
}

export async function loginUnifiedPortal(params: {
    subdomain: string;
    identifier: string;
    password: string;
    campusId?: string;
    rememberMe?: boolean;
}): Promise<PortalSessionState> {
    const cleanSubdomain = normalizeSubdomainInput(params.subdomain);
    const res = await portalFetch<any>(ENDPOINTS.PORTAL_AUTH(), {
        method: "POST",
        body: JSON.stringify({
            subdomain: cleanSubdomain,
            identifier: params.identifier.trim(),
            password: params.password,
            campusId: params.campusId || undefined,
        }),
    });

    if (!res?.token || !res?.user) {
        throw new Error(res?.error || "Authentication failed");
    }

    const schoolCfg: SchoolConfig = {
        schoolId: res.school?.id || res.user?.schoolId || "",
        schoolName: res.school?.name || cleanSubdomain,
        subdomain: res.school?.subdomain || cleanSubdomain,
        groupId: res.school?.groupId || res.user?.groupId || null,
        groupName: res.school?.groupName || null,
        isMultiCampus: Boolean(res.school?.isMultiCampus),
        campuses: Array.isArray(res.school?.campuses) ? res.school.campuses : [],
        themePrimary: res.school?.themePrimary || "#1e3a5f",
        themeSecondary: res.school?.themeSecondary || "#c8a84b",
        logoUrl: resolvePortalAssetUrl(res.school?.logoUrl),
    };

    const classTeacherAssignments: ClassTeacherAssignmentOption[] = Array.isArray(
        res.user.classTeacherAssignments
    )
        ? res.user.classTeacherAssignments
        : [];

    const sessionState: PortalSessionState = {
        token: res.token,
        user: res.user,
        school: schoolCfg,
        activeCampusId:
            res.user.schoolId || res.school?.campuses?.[0]?.id || schoolCfg.schoolId || null,
        activeClassId: classTeacherAssignments[0]?.id || null,
        signedInAt: Date.now(),
    };

    const saved = await savePortalSession(sessionState);
    if (params.rememberMe !== false) {
        await upsertSavedAccountFromSession(
            saved,
            params.identifier.trim(),
            params.password
        );
        await saveRememberedCredentials(
            cleanSubdomain,
            params.identifier.trim(),
            params.password
        );
    }
    return saved;
}

/**
 * Compatibility bridge for pre-existing CBT Exam Engine (Dashboard / ExamPlayer / SyncQueue).
 */
export async function getStoredAuth(): Promise<{ student: Student; token: string } | null> {
    const active = await getActivePortalSession();
    if (!active || active.user.role !== "STUDENT") {
        return null;
    }
    const student: Student = {
        id: active.user.studentProfileId || active.user.id,
        userId: active.user.id,
        name: active.user.name,
        admissionNumber: active.user.admissionNumber || active.user.email,
        classId: active.user.classId || "",
        className: active.user.className || "",
        classArmId: active.user.classArmId || null,
        classArmName: active.user.classArmName || null,
        schoolId: active.user.schoolId || active.school.schoolId,
        schoolName: active.school.schoolName,
        subdomain: active.school.subdomain,
        logoUrl: active.school.cachedLogoDataUrl || active.school.logoUrl || null,
        themePrimary: active.school.themePrimary,
        themeSecondary: active.school.themeSecondary,
        passportPhoto: active.user.passportPhoto || null,
    };
    return { student, token: active.token };
}

export async function getRememberedCredentials(
    subdomain: string
): Promise<SavedLoginCredentials | null> {
    const clean = normalizeSubdomainInput(subdomain);
    if (!clean) return null;
    const raw = await unifiedDb.getKv(`${REMEMBER_CREDS_PREFIX}${clean}`);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as SavedLoginCredentials;
    } catch {
        return null;
    }
}

export async function saveRememberedCredentials(
    subdomain: string,
    identifier: string,
    password?: string
): Promise<void> {
    const clean = normalizeSubdomainInput(subdomain);
    if (!clean || !identifier) return;
    await unifiedDb.setKv(
        `${REMEMBER_CREDS_PREFIX}${clean}`,
        JSON.stringify({ subdomain: clean, identifier, password })
    );
}

export async function clearRememberedCredentials(subdomain: string): Promise<void> {
    const clean = normalizeSubdomainInput(subdomain);
    if (!clean) return;
    await unifiedDb.deleteKv(`${REMEMBER_CREDS_PREFIX}${clean}`);
}

export async function logSecurityEvent(
    _student: Student,
    _action: string,
    _details: Record<string, any> = {}
): Promise<void> {
    // Non-blocking audit hook during active CBT sessions
}
