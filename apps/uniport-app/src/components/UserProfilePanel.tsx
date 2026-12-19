import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, ShieldCheck, User } from "lucide-react";
import { updateActivePortalSession, type PortalSessionState } from "../lib/auth";
import { uniportSyncEngine } from "../lib/offlineSync";
import { portalFetch, portalFetchWithVault } from "../lib/portalApi";
import { commitVaultSnapshot } from "../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../lib/portalEndpoints";
import { PortalHeroHeader } from "./shared/PortalHeroHeader";

interface UserProfilePanelProps {
    session: PortalSessionState;
    onProfileUpdated?: (updated: { name: string; email: string; roleTitle?: string | null; mustChangePassword?: boolean }) => void;
}

const ADMIN_ROLE_PRESETS = [
    "Principal",
    "Vice Principal",
    "Head of School",
    "Proprietor / Proprietress",
    "Bursar / Accounts",
    "Registrar / Examinations Officer",
    "Campus Administrator",
];

export function UserProfilePanel({ session, onProfileUpdated }: UserProfilePanelProps) {
    const [name, setName] = useState(session.user.name || "");
    const [email, setEmail] = useState(session.user.email || "");
    const [roleTitle, setRoleTitle] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isDemoLocked, setIsDemoLocked] = useState(false);
    const [mustChangePassword, setMustChangePassword] = useState(
        Boolean((session.user as any)?.mustChangePassword)
    );
    const [loadingProfile, setLoadingProfile] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const roleUpper = String(session.user.role || "").toUpperCase();
    const isStaff = ["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"].includes(roleUpper);

    const profileScope = `profile:${session.user.id}`;

    useEffect(() => {
        let cancelled = false;
        setLoadingProfile(true);
        portalFetchWithVault<any>(
            profileScope,
            "profile",
            PORTAL_ENDPOINTS.PROFILE(),
            { token: session.token },
            (fresh) => {
                if (cancelled || !fresh?.profile) return;
                setName(fresh.profile.name || session.user.name || "");
                setEmail(fresh.profile.email || session.user.email || "");
                setRoleTitle(fresh.profile.roleTitle || "");
                setIsDemoLocked(Boolean(fresh.profile.isDemoLocked));
                setMustChangePassword(Boolean(fresh.profile.mustChangePassword));
            }
        )
            .then((res) => {
                const p = res?.data?.profile;
                if (cancelled || !p) return;
                setName(p.name || session.user.name || "");
                setEmail(p.email || session.user.email || "");
                setRoleTitle(p.roleTitle || "");
                setIsDemoLocked(Boolean(p.isDemoLocked));
                setMustChangePassword(Boolean(p.mustChangePassword));
            })
            .catch(() => {
                // Offline fallback uses cached session fields cleanly
            })
            .finally(() => {
                if (!cancelled) setLoadingProfile(false);
            });
        return () => {
            cancelled = true;
        };
    }, [profileScope, session.token, session.user.email, session.user.name]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        if (password && password !== confirmPassword) {
            setError("New password and confirmation do not match.");
            return;
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim();
        const cleanRoleTitle = roleUpper === "ADMIN" && roleTitle.trim() ? roleTitle.trim() : undefined;
        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;

        if (offlineNow && password) {
            setError("Changing your password requires an internet connection. You can still update your display name offline.");
            return;
        }

        setSaving(true);
        try {
            if (offlineNow) {
                const nextProfile = {
                    profile: {
                        id: session.user.id,
                        name: cleanName,
                        email: cleanEmail,
                        role: session.user.role,
                        roleTitle: cleanRoleTitle ?? roleTitle,
                        mustChangePassword,
                        isDemoLocked,
                    },
                };
                await commitVaultSnapshot(profileScope, "profile", nextProfile, { source: "ram" });
                await updateActivePortalSession({
                    user: {
                        ...session.user,
                        name: cleanName,
                        ...(cleanRoleTitle ? { roleTitle: cleanRoleTitle } : {}),
                    },
                });
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: session.activeCampusId,
                    action: "PROFILE_NAME_UPDATE",
                    label: `Update profile name to ${cleanName}`,
                    payload: {
                        name: cleanName,
                        ...(cleanRoleTitle ? { roleTitle: cleanRoleTitle } : {}),
                    },
                    token: session.token,
                    snapshotPatches: [{ scope: profileScope, key: "profile" }],
                });
                setSuccess("Profile changes saved offline and queued for automatic sync.");
                onProfileUpdated?.({
                    name: cleanName,
                    email: cleanEmail,
                    roleTitle: cleanRoleTitle ?? (roleTitle || null),
                    mustChangePassword,
                });
                return;
            }

            const res = await portalFetch<any>(PORTAL_ENDPOINTS.PROFILE(), {
                method: "PATCH",
                token: session.token,
                body: JSON.stringify({
                    name: cleanName,
                    email: cleanEmail,
                    ...(cleanRoleTitle ? { roleTitle: cleanRoleTitle } : {}),
                    ...(password ? { password } : {}),
                }),
            });

            if (res?.user) {
                await commitVaultSnapshot(
                    profileScope,
                    "profile",
                    {
                        profile: {
                            id: res.user.id || session.user.id,
                            name: res.user.name,
                            email: res.user.email,
                            role: session.user.role,
                            roleTitle: res.user.roleTitle ?? null,
                            mustChangePassword: Boolean(res.user.mustChangePassword),
                            isDemoLocked,
                        },
                    },
                    { source: "network" }
                );
                setPassword("");
                setConfirmPassword("");
                setMustChangePassword(Boolean(res.user.mustChangePassword));
                setSuccess("Profile and security settings updated successfully.");
                onProfileUpdated?.({
                    name: res.user.name,
                    email: res.user.email,
                    roleTitle: res.user.roleTitle,
                    mustChangePassword: Boolean(res.user.mustChangePassword),
                });
            }
        } catch (err: any) {
            setError(err?.message || "Failed to update profile.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="max-w-3xl space-y-6">
            <PortalHeroHeader
                badge={roleUpper}
                extraBadges={
                    roleTitle ? (
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            • {roleTitle}
                        </span>
                    ) : undefined
                }
                topRight={
                    loadingProfile ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Syncing...
                        </span>
                    ) : undefined
                }
                avatarSlot={
                    <div className="h-14 w-14 rounded-2xl bg-primary text-white flex items-center justify-center font-black text-xl">
                        {(name || "U").trim().charAt(0).toUpperCase()}
                    </div>
                }
                title={name || session.user.name}
                subtitle={email || session.user.email}
            />

            {mustChangePassword && (
                <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
                    <KeyRound className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                        <p className="font-bold">Security Notice: Temporary Password Active</p>
                        <p className="mt-0.5">
                            Please choose a personal password below to clear this security alert across your portal account.
                        </p>
                    </div>
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3.5 text-xs font-semibold text-rose-700 dark:text-rose-200">
                    {error}
                </div>
            )}

            {success && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 p-3.5 text-xs font-semibold text-emerald-700 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{success}</span>
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 shadow-sm"
            >
                <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <User className="w-4 h-4 text-primary dark:text-primary-accent" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Account Identity
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">Full Name</span>
                        <input
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                    </label>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">Email Address</span>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                    </label>

                    {roleUpper === "ADMIN" && (
                        <div className="sm:col-span-2 space-y-1.5">
                            <span className="font-bold text-slate-700 dark:text-slate-300 block">
                                Administrative Role Title
                            </span>
                            <div className="flex flex-wrap gap-1.5 mb-2">
                                {ADMIN_ROLE_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setRoleTitle(preset)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                            roleTitle === preset
                                                ? "bg-primary text-white border-primary"
                                                : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                        }`}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                            <input
                                value={roleTitle}
                                onChange={(e) => setRoleTitle(e.target.value)}
                                placeholder="e.g. Principal, Vice Principal, Bursar..."
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                            />
                        </div>
                    )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-primary dark:text-primary-accent" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            Change Password (Optional)
                        </h3>
                    </div>

                    {isDemoLocked ? (
                        <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                            Password modification is locked on the public Demonstration institution.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <label className="space-y-1.5 block">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                    New Password
                                </span>
                                <div className="relative">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Leave blank to keep current password"
                                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((v) => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </label>

                            <label className="space-y-1.5 block">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                    Confirm New Password
                                </span>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Re-enter new password"
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                                />
                            </label>
                            <p className="sm:col-span-2 text-[11px] text-slate-500 dark:text-slate-400">
                                {isStaff
                                    ? "Staff policy: minimum 8 characters with uppercase, lowercase, number, and symbol."
                                    : "Minimum 6 characters required."}
                            </p>
                        </div>
                    )}
                </div>

                <div className="flex justify-end pt-2">
                    <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2.5 rounded-xl bg-primary hover:opacity-95 text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60"
                    >
                        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Save Profile Changes
                    </button>
                </div>
            </form>
        </div>
    );
}
