import { ENDPOINTS, resolvePortalAssetUrl } from "./config";
import { cbtDb } from "./db";
import { portalFetch, runtimeFetch } from "./portalApi";
import { clearPortalCacheForUser } from "./portalCache";
import { clearAllVaultMemory, clearVaultMemoryForUser } from "./portalQueryStore";
import { isTauriRuntime, type StudentEcosystem } from "./runtimePlatform";
import { DEFAULT_SCHOOL_PRIMARY, DEFAULT_SCHOOL_SECONDARY } from "./themeColors";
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
    offlineAuthMaxDays?: number;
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
    adminPermissionScope?: string | null;
    adminPermissions?: string[];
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
    lastOnlineVerifiedAt?: number;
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
    themeSecondary?: string;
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
        const res = await runtimeFetch(abs);
        if (!res.ok) return undefined;
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 350 * 1024) return undefined;
        const mime = res.headers.get("content-type") || "image/png";
        const blob = new Blob([buf], { type: mime });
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
    const resolvedFreshLogo = resolvePortalAssetUrl(fresh.logoUrl);
    const sameLogoUrl = resolvedFreshLogo && resolvedFreshLogo === previous?.logoUrl;
    return {
        ...previous,
        ...fresh,
        cachedLogoDataUrl:
            fresh.cachedLogoDataUrl ||
            (sameLogoUrl || !resolvedFreshLogo ? previous?.cachedLogoDataUrl : null) ||
            null,
        logoUrl: resolvedFreshLogo || previous?.logoUrl || null,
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
        themePrimary: data.themePrimary || DEFAULT_SCHOOL_PRIMARY,
        themeSecondary: data.themeSecondary || DEFAULT_SCHOOL_SECONDARY,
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
    patch: Partial<
        Pick<
            PortalSessionState,
            "activeCampusId" | "activeClassId" | "school" | "user" | "lastOnlineVerifiedAt"
        >
    >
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

export async function touchActiveSessionOnlineVerified(
    nowMs: number = Date.now()
): Promise<PortalSessionState | null> {
    return updateActivePortalSession({ lastOnlineVerifiedAt: nowMs });
}

export function isOfflineAuthExpired(
    session: PortalSessionState | null | undefined,
    nowMs: number = Date.now()
): boolean {
    if (!session) return false;
    const maxDays = Number(session.school?.offlineAuthMaxDays || 0);
    if (!Number.isFinite(maxDays) || maxDays <= 0) return false;
    const lastVerified = Number(session.lastOnlineVerifiedAt || session.signedInAt || 0);
    if (!lastVerified || !Number.isFinite(lastVerified)) return false;
    return nowMs - lastVerified > maxDays * 24 * 60 * 60 * 1000;
}

export async function scrubSavedAccountPassword(params: {
    userId: string;
    subdomain?: string | null;
    identifier?: string | null;
    removeSavedEntry?: boolean;
}): Promise<SavedPortalAccount[]> {
    const existing = await listSavedPortalAccounts();
    const targetEntry = existing.find((a) => a.userId === params.userId);
    const resolvedSubdomain = normalizeSubdomainInput(
        params.subdomain || targetEntry?.subdomain || ""
    );
    const resolvedId = (
        params.identifier ||
        targetEntry?.identifier ||
        targetEntry?.email ||
        ""
    )
        .trim()
        .toLowerCase();

    const next = params.removeSavedEntry
        ? existing.filter((a) => a.userId !== params.userId)
        : existing.map((a) => {
              if (a.userId !== params.userId) return a;
              const copy: SavedPortalAccount = { ...a };
              delete copy.rememberedPassword;
              delete copy.lastSession;
              return copy;
          });

    const json = JSON.stringify(next);
    await unifiedDb.setKv(SAVED_ACCOUNTS_KEY, json);
    try {
        localStorage.setItem(SAVED_ACCOUNTS_KEY, json);
    } catch {
        // Ignore
    }

    if (resolvedSubdomain) {
        try {
            const creds = await getRememberedCredentials(resolvedSubdomain);
            if (creds && (!resolvedId || creds.identifier.trim().toLowerCase() === resolvedId)) {
                if (params.removeSavedEntry) {
                    await clearRememberedCredentials(resolvedSubdomain);
                } else {
                    await saveRememberedCredentials(resolvedSubdomain, creds.identifier, undefined);
                }
            }
        } catch {
            // Ignore
        }
    }

    return next;
}

export async function wipeRevokedUserWorkspace(params: {
    userId: string;
    schoolId?: string | null;
    subdomain?: string | null;
    identifier?: string | null;
    role?: string | null;
}): Promise<{ remainingSavedAccounts: SavedPortalAccount[] }> {
    await logoutPortalSession();
    const remainingSavedAccounts = await scrubSavedAccountPassword({
        userId: params.userId,
        subdomain: params.subdomain,
        identifier: params.identifier,
        removeSavedEntry: true,
    });

    clearVaultMemoryForUser(params.userId);
    clearPortalCacheForUser(params.userId);

    if (remainingSavedAccounts.length === 0) {
        clearAllVaultMemory();
        await unifiedDb.wipeAllLocalData().catch(() => {});
        if (isTauriRuntime()) {
            await cbtDb.clearAllData().catch(() => {});
        }
    } else {
        await unifiedDb.wipeUserScopedLocalData(params.userId).catch(() => {});
        if (String(params.role || "").toUpperCase() === "STUDENT" && isTauriRuntime()) {
            await cbtDb.clearAllData().catch(() => {});
        }
    }

    return { remainingSavedAccounts };
}

export async function wipeLocalWorkspaceOnTenantPurge(): Promise<void> {
    clearAllVaultMemory();
    await unifiedDb.wipeAllLocalData().catch(() => {});
    if (isTauriRuntime()) {
        await cbtDb.clearAllData().catch(() => {});
    }
    try {
        for (const k of [
            ACTIVE_SESSION_KEY,
            SAVED_ACCOUNTS_KEY,
            SCHOOL_CONFIG_KEY,
            REMEMBER_CREDS_PREFIX,
        ]) {
            localStorage.removeItem(k);
        }
    } catch {
        // Ignore storage errors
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
        themeSecondary: session.school.themeSecondary,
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
    totpCode?: string;
}): Promise<PortalSessionState> {
    const cleanSubdomain = normalizeSubdomainInput(params.subdomain);
    const res = await portalFetch<any>(ENDPOINTS.PORTAL_AUTH(), {
        method: "POST",
        body: JSON.stringify({
            subdomain: cleanSubdomain,
            identifier: params.identifier.trim(),
            password: params.password,
            campusId: params.campusId || undefined,
            totpCode: params.totpCode?.trim() || undefined,
        }),
    });

    if (!res?.token || !res?.user) {
        throw new Error(res?.error || "Authentication failed");
    }

    const existingSchool = await getSchoolConfig();
    const rawUser = res.user || {};
    const rawSchool = res.school || {};
    const fallbackCampuses: CampusOption[] =
        Array.isArray(rawSchool.campuses) && rawSchool.campuses.length > 0
            ? rawSchool.campuses
            : Array.isArray(rawUser.campuses) && rawUser.campuses.length > 0
                ? rawUser.campuses
                : existingSchool?.campuses || [];

    const schoolCfg: SchoolConfig = {
        schoolId:
            rawSchool.id ||
            rawUser.schoolId ||
            fallbackCampuses[0]?.id ||
            existingSchool?.schoolId ||
            "",
        schoolName:
            rawSchool.name ||
            rawUser.schoolName ||
            existingSchool?.schoolName ||
            cleanSubdomain,
        subdomain:
            rawSchool.subdomain ||
            rawUser.subdomain ||
            existingSchool?.subdomain ||
            cleanSubdomain,
        groupId:
            rawSchool.groupId ??
            rawUser.groupId ??
            existingSchool?.groupId ??
            null,
        groupName: rawSchool.groupName ?? existingSchool?.groupName ?? null,
        isMultiCampus: Boolean(
            rawSchool.isMultiCampus ??
            existingSchool?.isMultiCampus ??
            fallbackCampuses.length > 1
        ),
        campuses: fallbackCampuses,
        themePrimary:
            rawSchool.themePrimary ||
            rawUser.themePrimary ||
            existingSchool?.themePrimary ||
            DEFAULT_SCHOOL_PRIMARY,
        themeSecondary:
            rawSchool.themeSecondary ||
            rawUser.themeSecondary ||
            existingSchool?.themeSecondary ||
            DEFAULT_SCHOOL_SECONDARY,
        logoUrl: resolvePortalAssetUrl(
            rawSchool.logoUrl || rawUser.schoolLogoUrl || existingSchool?.logoUrl
        ),
        cachedLogoDataUrl: existingSchool?.cachedLogoDataUrl || null,
        offlineAuthMaxDays: Number(
            rawSchool.offlineAuthMaxDays ?? existingSchool?.offlineAuthMaxDays ?? 0
        ),
    };

    const classTeacherAssignments: ClassTeacherAssignmentOption[] = Array.isArray(
        rawUser.classTeacherAssignments
    )
        ? rawUser.classTeacherAssignments
        : Array.isArray(rawUser.classTeacherRoles)
            ? rawUser.classTeacherRoles
            : [];

    const studentProfile = rawUser.studentProfile || null;
    const normalizedUser: PortalUser = {
        ...rawUser,
        schoolId: rawUser.schoolId || null,
        groupId: rawUser.groupId || schoolCfg.groupId || null,
        studentProfileId: rawUser.studentProfileId || studentProfile?.id || null,
        admissionNumber:
            rawUser.admissionNumber || studentProfile?.admissionNumber || null,
        classId: rawUser.classId || studentProfile?.classId || null,
        classArmId: rawUser.classArmId ?? studentProfile?.classArmId ?? null,
        className: rawUser.className || studentProfile?.class || null,
        passportPhoto: rawUser.passportPhoto || studentProfile?.passportPhoto || null,
        classTeacherAssignments,
        children: Array.isArray(rawUser.children)
            ? rawUser.children
            : Array.isArray(rawUser.parentChildren)
                ? rawUser.parentChildren
                : [],
    };

    const sessionState: PortalSessionState = {
        token: res.token,
        user: normalizedUser,
        school: schoolCfg,
        activeCampusId:
            normalizedUser.role === "DIRECTOR"
                ? null
                : normalizedUser.schoolId ||
                  params.campusId ||
                  schoolCfg.campuses?.[0]?.id ||
                  schoolCfg.schoolId ||
                  null,
        activeClassId: classTeacherAssignments[0]?.id || null,
        signedInAt: Date.now(),
        lastOnlineVerifiedAt: Date.now(),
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

export async function requestPortalPasswordReset(
    emailOrIdentifier: string,
    subdomain?: string
): Promise<{ success: boolean; message: string }> {
    return portalFetch<{ success: boolean; message: string }>(
        ENDPOINTS.FORGOT_PASSWORD(),
        {
            method: "POST",
            body: JSON.stringify({
                email: emailOrIdentifier.trim(),
                subdomain: subdomain?.trim().toLowerCase() || undefined,
            }),
        }
    );
}

export async function validatePortalResetToken(
    token: string
): Promise<{ valid: boolean; email?: string }> {
    const q = new URLSearchParams({ token: token.trim() });
    return portalFetch<{ valid: boolean; email?: string }>(
        `${ENDPOINTS.RESET_PASSWORD()}?${q.toString()}`
    );
}

export async function completePortalPasswordReset(
    token: string,
    newPassword: string
): Promise<{ success: boolean; email?: string | null; message: string }> {
    return portalFetch<{ success: boolean; email?: string | null; message: string }>(
        ENDPOINTS.RESET_PASSWORD(),
        {
            method: "POST",
            body: JSON.stringify({
                token: token.trim(),
                newPassword,
            }),
        }
    );
}

/**
 * Compatibility bridge for pre-existing CBT Exam Engine (Dashboard / ExamPlayer / SyncQueue).
 */
export async function getStoredAuth(): Promise<{ student: Student; token: string } | null> {
    const active = await getActivePortalSession();
    if (!active || active.user.role !== "STUDENT") {
        return null;
    }
    const rawStudent = (active.user as any).studentProfile || null;
    const student: Student = {
        id: active.user.studentProfileId || rawStudent?.id || active.user.id,
        userId: active.user.id,
        name: active.user.name || rawStudent?.name || "",
        admissionNumber:
            active.user.admissionNumber ||
            rawStudent?.admissionNumber ||
            active.user.email,
        classId: active.user.classId || rawStudent?.classId || "",
        className: active.user.className || rawStudent?.class || "",
        classArmId: active.user.classArmId ?? rawStudent?.classArmId ?? null,
        classArmName: active.user.classArmName ?? null,
        schoolId: active.user.schoolId || rawStudent?.schoolId || active.school.schoolId,
        schoolName: active.school.schoolName,
        subdomain: active.school.subdomain,
        logoUrl: active.school.cachedLogoDataUrl || active.school.logoUrl || null,
        themePrimary: active.school.themePrimary,
        themeSecondary: active.school.themeSecondary,
        passportPhoto: active.user.passportPhoto || rawStudent?.passportPhoto || null,
    };
    return { student, token: active.token };
}

export async function getCbtAuthHeaders(): Promise<Record<string, string>> {
    try {
        const auth = await getStoredAuth();
        if (auth?.token) {
            return { Authorization: `Bearer ${auth.token}` };
        }
        const active = await getActivePortalSession();
        if (active?.token) {
            return { Authorization: `Bearer ${active.token}` };
        }
    } catch {
        // Ignore storage lookup errors
    }
    return {};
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
