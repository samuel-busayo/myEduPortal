import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminDashboard } from "./components/admin/AdminDashboard";
import { Dashboard as ExamRoomDashboard } from "./components/Dashboard";
import { DirectorDashboard } from "./components/director/DirectorDashboard";
import { ExamPlayer } from "./components/ExamPlayer";
import { Login } from "./components/Login";
import { InAppRegister } from "./components/onboarding/InAppRegister";
import { ParentRegister } from "./components/onboarding/ParentRegister";
import { WelcomeGateway } from "./components/onboarding/WelcomeGateway";
import { ParentDashboard } from "./components/parent/ParentDashboard";
import { StudentPortalDashboard } from "./components/student/StudentPortalDashboard";
import { TeacherDashboard } from "./components/teacher/TeacherDashboard";
import { UniPortTopProgressBar } from "./components/NavigationProgress";
import { UpdateChecker } from "./components/UpdateChecker";
import { triggerNavigationLoading } from "./lib/loadingTracker";
import { useNetwork } from "./hooks/useNetwork";
import {
    fetchSchoolMetadata,
    getActivePortalSession,
    getSchoolConfig,
    getStudentEcosystem,
    isOfflineAuthExpired,
    listSavedPortalAccounts,
    logoutPortalSession,
    removeSavedPortalAccount,
    savePortalSession,
    scrubSavedAccountPassword,
    setStudentEcosystem,
    syncStudentToCbtVault,
    touchActiveSessionOnlineVerified,
    updateActivePortalSession,
    wipeLocalWorkspaceOnTenantPurge,
    wipeRevokedUserWorkspace,
    type PortalSessionState,
    type SavedPortalAccount,
    type SchoolConfig,
} from "./lib/auth";
import {
    portalFetch,
    subscribeAccountRevoked,
    subscribeOnlineAuthVerified,
    subscribeTenantPurged,
} from "./lib/portalApi";
import { PORTAL_ENDPOINTS } from "./lib/portalEndpoints";
import { cbtDb, isExamWindowClosed } from "./lib/db";
import { formatExamScheduleDate, isExamNotStarted } from "./lib/cbtUtils";
import {
    applyRoleEcosystemOrientation,
    type StudentEcosystem,
} from "./lib/runtimePlatform";
import { applyThemeMode, readSavedThemeMode } from "./lib/theme";
import {
    applySchoolThemeCssVars,
    DEFAULT_SCHOOL_PRIMARY,
    DEFAULT_SCHOOL_SECONDARY,
    resetDefaultSchoolThemeCssVars,
} from "./lib/themeColors";
import { unifiedDb } from "./lib/unifiedDb";
import { configureUniPortBackgroundSync } from "./lib/backgroundSyncService";
import { clearVaultMemoryForScope, clearVaultMemoryForUser } from "./lib/portalQueryStore";
import {
    clearNativeBackgroundSession,
    configureUniPortNotifications,
} from "./lib/uniportNotificationService";

type GatewayScreen =
    | "booting"
    | "welcome"
    | "register-school"
    | "register-parent"
    | "login"
    | "workspace";

export default function App() {
    const isOnline = useNetwork();
    const [screen, setScreen] = useState<GatewayScreen>("booting");
    const [school, setSchool] = useState<SchoolConfig | null>(null);
    const [session, setSession] = useState<PortalSessionState | null>(null);
    const [savedAccounts, setSavedAccounts] = useState<SavedPortalAccount[]>([]);
    const [prefillIdentifier, setPrefillIdentifier] = useState("");
    const [studentEcosystem, setStudentEcosystemState] =
        useState<StudentEcosystem>("PORTAL");
    const [activeExamData, setActiveExamData] = useState<{
        exam: any;
        questions: any[];
    } | null>(null);
    const [antiCheatActive, setAntiCheatActive] = useState(false);
    const [purgeNotice, setPurgeNotice] = useState<string | null>(null);

    // Keep lastOnlineVerifiedAt fresh whenever any authenticated request succeeds
    useEffect(() => {
        return subscribeOnlineAuthVerified(() => {
            void touchActiveSessionOnlineVerified()
                .then((updated) => {
                    if (updated) {
                        setSession((prev) =>
                            prev && prev.user.id === updated.user.id ? updated : prev
                        );
                    }
                })
                .catch(() => { });
        });
    }, []);

    // Enforce remote personnel termination / suspension / force sign-out immediately
    useEffect(() => {
        return subscribeAccountRevoked((payload) => {
            void (async () => {
                const curSession = sessionRef.current;
                const curSchool = schoolRef.current;
                const uid = curSession?.user?.id;
                setActiveExamData(null);
                setAntiCheatActive(false);
                await clearNativeBackgroundSession().catch(() => { });

                if (payload.code === "ACCOUNT_TERMINATED") {
                    const { remainingSavedAccounts } = await wipeRevokedUserWorkspace({
                        userId: uid || "",
                        schoolId: curSession?.school?.schoolId || curSchool?.schoolId,
                        subdomain: curSession?.school?.subdomain || curSchool?.subdomain,
                        identifier:
                            curSession?.user?.admissionNumber || curSession?.user?.email,
                        role: curSession?.user?.role,
                    });
                    setSavedAccounts(remainingSavedAccounts);
                    setSession(null);
                    applyRoleEcosystemOrientation(null, "PORTAL");
                    if (remainingSavedAccounts.length === 0 || !curSchool) {
                        setSchool(null);
                        resetDefaultSchoolThemeCssVars();
                        setScreen("welcome");
                    } else {
                        applySchoolThemeCssVars(
                            curSchool.themePrimary,
                            curSchool.themeSecondary
                        );
                        setScreen("login");
                    }
                } else {
                    await logoutPortalSession();
                    if (uid) {
                        clearVaultMemoryForUser(uid);
                        const updatedAccounts = await scrubSavedAccountPassword({
                            userId: uid,
                            subdomain: curSession?.school?.subdomain || curSchool?.subdomain,
                            identifier:
                                curSession?.user?.admissionNumber || curSession?.user?.email,
                            removeSavedEntry: false,
                        });
                        setSavedAccounts(updatedAccounts);
                    }
                    setSession(null);
                    applyRoleEcosystemOrientation(null, "PORTAL");
                    if (curSchool) {
                        applySchoolThemeCssVars(
                            curSchool.themePrimary,
                            curSchool.themeSecondary
                        );
                        setScreen("login");
                    } else {
                        resetDefaultSchoolThemeCssVars();
                        setScreen("welcome");
                    }
                }

                setPurgeNotice(
                    payload.message ||
                    "Your portal access has been revoked or suspended by school administration."
                );
            })();
        });
    }, []);

    // Wipe local offline SQLite & session vaults immediately if backend reports TENANT_PURGED
    useEffect(() => {
        return subscribeTenantPurged((msg) => {
            void (async () => {
                setActiveExamData(null);
                setAntiCheatActive(false);
                await wipeLocalWorkspaceOnTenantPurge();
                setSession(null);
                setSchool(null);
                setSavedAccounts([]);
                resetDefaultSchoolThemeCssVars();
                applyRoleEcosystemOrientation(null, "PORTAL");
                setPurgeNotice(
                    msg ||
                    "This school portal was permanently deleted. Local offline data has been wiped."
                );
                setScreen("welcome");
            })();
        });
    }, []);

    // Boot hydration from local SQLite vault
    useEffect(() => {
        let mounted = true;
        applyThemeMode(readSavedThemeMode());

        async function hydrate() {
            await unifiedDb.init();
            const [accounts, storedSchool, storedSession] = await Promise.all([
                listSavedPortalAccounts(),
                getSchoolConfig(),
                getActivePortalSession(),
            ]);

            if (!mounted) return;
            setSavedAccounts(accounts);
            if (storedSchool) {
                setSchool(storedSchool);
                applySchoolThemeCssVars(
                    storedSchool.themePrimary,
                    storedSchool.themeSecondary
                );
            }

            if (storedSession) {
                if (typeof navigator !== "undefined" && !navigator.onLine && isOfflineAuthExpired(storedSession)) {
                    await logoutPortalSession();
                    await clearNativeBackgroundSession().catch(() => { });
                    if (!mounted) return;
                    setSession(null);
                    applyRoleEcosystemOrientation(null, "PORTAL");
                    setPurgeNotice(
                        "Offline verification timeout reached. Please connect to the internet and sign in again to verify your access."
                    );
                    setScreen(storedSchool ? "login" : "welcome");
                    return;
                }

                setSession(storedSession);
                setSchool(storedSession.school);
                applySchoolThemeCssVars(
                    storedSession.school.themePrimary,
                    storedSession.school.themeSecondary
                );
                let eco: StudentEcosystem = "PORTAL";
                if (storedSession.user.role === "STUDENT") {
                    eco = await getStudentEcosystem(storedSession.user.id);
                    if (eco === "EXAM_ROOM") {
                        await syncStudentToCbtVault(storedSession);
                    }
                }
                if (!mounted) return;
                setStudentEcosystemState(eco);
                applyRoleEcosystemOrientation(storedSession.user.role, eco);
                setScreen("workspace");

                if (typeof navigator === "undefined" || navigator.onLine !== false) {
                    void portalFetch(
                        PORTAL_ENDPOINTS.SYNC_DIGEST(
                            storedSession.activeCampusId || undefined
                        ),
                        {
                            token: storedSession.token,
                            campusId: storedSession.activeCampusId || undefined,
                        }
                    ).catch(() => { });
                }
            } else if (storedSchool) {
                applyRoleEcosystemOrientation(null, "PORTAL");
                setScreen("login");
            } else {
                applyRoleEcosystemOrientation(null, "PORTAL");
                setScreen("welcome");
            }

            // Quietly refresh school logo/colors when online
            const subToRefresh =
                storedSession?.school?.subdomain || storedSchool?.subdomain;
            if (subToRefresh && navigator.onLine) {
                fetchSchoolMetadata(subToRefresh)
                    .then(async (fresh) => {
                        if (!mounted) return;
                        setSchool(fresh);
                        applySchoolThemeCssVars(fresh.themePrimary, fresh.themeSecondary);
                        if (storedSession) {
                            const updated = await updateActivePortalSession({ school: fresh });
                            if (mounted && updated) setSession(updated);
                        }
                    })
                    .catch(() => { });
            }
        }

        void hydrate();
        return () => {
            mounted = false;
        };
    }, []);

    const handleAuthenticated = useCallback(async (nextSession: PortalSessionState) => {
        setSession(nextSession);
        setSchool(nextSession.school);
        applySchoolThemeCssVars(
            nextSession.school.themePrimary,
            nextSession.school.themeSecondary
        );
        const accounts = await listSavedPortalAccounts();
        setSavedAccounts(accounts);

        let eco: StudentEcosystem = "PORTAL";
        if (nextSession.user.role === "STUDENT") {
            eco = await getStudentEcosystem(nextSession.user.id);
            await syncStudentToCbtVault(nextSession);
        }
        setStudentEcosystemState(eco);
        applyRoleEcosystemOrientation(nextSession.user.role, eco);
        triggerNavigationLoading("Loading workspace...");
        setScreen("workspace");
    }, []);

    const handleSignOut = useCallback(async () => {
        const uid = session?.user?.id;
        setActiveExamData(null);
        setAntiCheatActive(false);
        await logoutPortalSession();
        if (uid) clearVaultMemoryForScope(uid);
        const accounts = await listSavedPortalAccounts();
        setSavedAccounts(accounts);
        setSession(null);
        applyRoleEcosystemOrientation(null, "PORTAL");
        if (school) {
            applySchoolThemeCssVars(school.themePrimary, school.themeSecondary);
            setScreen("login");
        } else {
            resetDefaultSchoolThemeCssVars();
            setScreen("welcome");
        }
    }, [school, session?.user?.id]);

    const handleSwitchAccount = useCallback(async () => {
        const uid = session?.user?.id;
        setActiveExamData(null);
        setAntiCheatActive(false);
        await logoutPortalSession();
        if (uid) clearVaultMemoryForScope(uid);
        const accounts = await listSavedPortalAccounts();
        setSavedAccounts(accounts);
        setSession(null);
        setPrefillIdentifier("");
        applyRoleEcosystemOrientation(null, "PORTAL");
        if (school) {
            applySchoolThemeCssVars(school.themePrimary, school.themeSecondary);
        }
        setScreen("login");
    }, [school, session?.user?.id]);

    const handleSwitchStudentEcosystem = useCallback(
        async (target: StudentEcosystem) => {
            if (!session || session.user.role !== "STUDENT") return;
            triggerNavigationLoading(
                target === "EXAM_ROOM" ? "Opening CBT Exam Room..." : "Returning to Student Portal..."
            );
            await setStudentEcosystem(session.user.id, target);
            if (target === "EXAM_ROOM") {
                await syncStudentToCbtVault(session);
            } else {
                setActiveExamData(null);
                setAntiCheatActive(false);
            }
            setStudentEcosystemState(target);
            applyRoleEcosystemOrientation("STUDENT", target);
        },
        [session]
    );

    const handleSwitchActiveClass = useCallback(
        async (classTeacherId: string) => {
            const updated = await updateActivePortalSession({
                activeClassId: classTeacherId,
            });
            if (updated) setSession(updated);
        },
        []
    );

    const sessionRef = useRef(session);
    const schoolRef = useRef(school);
    sessionRef.current = session;
    schoolRef.current = school;

    // Live WhatsApp-style notification watcher (desktop tray + mobile background + foreground bell)
    useEffect(() => {
        void configureUniPortNotifications(session, {
            isOnline,
            suppressPopups: antiCheatActive,
        });
        void configureUniPortBackgroundSync(session, {
            isOnline,
            campusId: session?.activeCampusId || undefined,
        });
        if (session && isOnline) {
            void portalFetch(
                PORTAL_ENDPOINTS.SYNC_DIGEST(session.activeCampusId || undefined),
                {
                    token: session.token,
                    campusId: session.activeCampusId || undefined,
                }
            ).catch(() => { });
        }
    }, [session, isOnline, antiCheatActive]);

    const handleSchoolBrandingUpdated = useCallback(
        async (freshSchool: any) => {
            if (!freshSchool) return;
            const currentSession = sessionRef.current;
            const currentSchool = schoolRef.current;
            const baseSchool = currentSession?.school || currentSchool;
            if (!baseSchool) return;

            const nextPrimary =
                freshSchool.themePrimary ||
                baseSchool.themePrimary ||
                DEFAULT_SCHOOL_PRIMARY;
            const nextSecondary =
                freshSchool.themeSecondary ||
                baseSchool.themeSecondary ||
                DEFAULT_SCHOOL_SECONDARY;
            const nextName = freshSchool.name || baseSchool.schoolName || "";
            const nextLogo = freshSchool.logoUrl ?? baseSchool.logoUrl;
            const nextOfflineMaxDays =
                freshSchool.offlineAuthMaxDays !== undefined
                    ? Number(freshSchool.offlineAuthMaxDays || 0)
                    : Number(baseSchool.offlineAuthMaxDays || 0);

            applySchoolThemeCssVars(nextPrimary, nextSecondary);

            if (
                baseSchool.schoolName === nextName &&
                baseSchool.themePrimary === nextPrimary &&
                baseSchool.themeSecondary === nextSecondary &&
                baseSchool.logoUrl === nextLogo &&
                Number(baseSchool.offlineAuthMaxDays || 0) === nextOfflineMaxDays
            ) {
                return;
            }

            const updated = await updateActivePortalSession({
                school: {
                    ...baseSchool,
                    schoolName: nextName,
                    themePrimary: nextPrimary,
                    themeSecondary: nextSecondary,
                    logoUrl: nextLogo,
                    offlineAuthMaxDays: nextOfflineMaxDays,
                },
            });
            if (updated) {
                setSession(updated);
                setSchool(updated.school);
            }
        },
        []
    );

    const cbtStudent = useMemo(() => {
        if (!session || session.user.role !== "STUDENT") return null;
        return {
            id: session.user.studentProfileId || session.user.id,
            userId: session.user.id,
            name: session.user.name,
            admissionNumber: session.user.admissionNumber || session.user.email,
            classId: session.user.classId || "",
            class: `${session.user.className || ""} ${session.user.classArmName || ""
                }`.trim(),
            className: session.user.className || "",
            classArmId: session.user.classArmId || null,
            classArmName: session.user.classArmName || null,
            schoolId: session.user.schoolId || session.school.schoolId,
            schoolName: session.school.schoolName,
            subdomain: session.school.subdomain,
            logoUrl: session.school.cachedLogoDataUrl || session.school.logoUrl || null,
            themePrimary: session.school.themePrimary,
            themeSecondary: session.school.themeSecondary,
            token: session.token,
        };
    }, [session]);

    const handleStartExam = useCallback(
        async (examId: string) => {
            if (!cbtStudent) return;
            const details = await cbtDb.getExamDetails(examId, cbtStudent.id);
            if (!details?.exam?.id) return;
            if (
                details.exam.status &&
                details.exam.status !== "PUBLISHED" &&
                details.exam.status !== "ACTIVE"
            ) {
                alert("This assessment has been unpublished or closed.");
                return;
            }
            if (isExamWindowClosed(details.exam)) {
                alert("The scheduled window for this assessment has closed. It can no longer be taken.");
                return;
            }
            if (isExamNotStarted(details.exam)) {
                const startAt = details.exam.startAt ?? details.exam.startTime;
                alert(
                    `This assessment has not started yet. Scheduled start: ${formatExamScheduleDate(startAt)}.`
                );
                return;
            }
            setActiveExamData(details);
        },
        [cbtStudent]
    );

    const handleSelectSavedFromWelcome = useCallback(
        async (acc: SavedPortalAccount) => {
            try {
                if (acc.lastSession && !navigator.onLine) {
                    if (isOfflineAuthExpired(acc.lastSession)) {
                        setSchool(acc.lastSession.school);
                        applySchoolThemeCssVars(
                            acc.lastSession.school.themePrimary,
                            acc.lastSession.school.themeSecondary
                        );
                        setPrefillIdentifier(acc.identifier);
                        setPurgeNotice(
                            "Offline verification limit reached. Connect to the internet and sign in again to verify your account."
                        );
                        setScreen("login");
                        return;
                    }
                    const restored = await savePortalSession(acc.lastSession);
                    await handleAuthenticated(restored);
                    return;
                }
                const meta =
                    (await fetchSchoolMetadata(acc.subdomain).catch(() => null)) ||
                    acc.lastSession?.school || {
                        schoolId: "",
                        schoolName: acc.schoolName,
                        subdomain: acc.subdomain,
                        themePrimary: acc.themePrimary || DEFAULT_SCHOOL_PRIMARY,
                        themeSecondary: acc.themeSecondary || DEFAULT_SCHOOL_SECONDARY,
                        logoUrl: acc.logoUrl || null,
                    };
                setSchool(meta);
                applySchoolThemeCssVars(meta.themePrimary, meta.themeSecondary);
                setPrefillIdentifier(acc.identifier);
                setScreen("login");
            } catch {
                setScreen("login");
            }
        },
        [handleAuthenticated]
    );

    if (screen === "booting") {
        return (
            <div className="min-h-screen w-full bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center gap-5 px-6">
                <UniPortTopProgressBar />
                <div className="relative flex items-center justify-center w-20 h-20">
                    <span
                        className="absolute inset-0 rounded-full border-4 border-primary/20 dark:border-slate-800 border-t-primary dark:border-t-sky-400 animate-spin"
                        aria-hidden="true"
                    />
                    <img
                        src="/schmgt_logo.png"
                        alt="SchMgt UniPort"
                        className="w-11 h-11 rounded-xl bg-white p-1 shadow-sm border border-slate-200 dark:border-slate-700"
                    />
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] px-4 py-1.5 shadow-sm">
                    <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-primary/25 dark:border-sky-400/25 border-t-primary dark:border-t-sky-400 animate-spin shrink-0"
                        aria-hidden="true"
                    />
                    <span className="text-xs font-bold tracking-wide text-slate-700 dark:text-slate-200">
                        Loading workspace...
                    </span>
                </div>
            </div>
        );
    }

    return (
        <>
            {!antiCheatActive && <UniPortTopProgressBar />}
            {purgeNotice && (
                <div className="bg-rose-600 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 z-50 relative">
                    <span>{purgeNotice}</span>
                    <button
                        type="button"
                        onClick={() => setPurgeNotice(null)}
                        className="underline font-bold shrink-0"
                    >
                        Dismiss
                    </button>
                </div>
            )}
            {screen === "welcome" && (
                <WelcomeGateway
                    savedAccounts={savedAccounts}
                    onSchoolConnected={(s) => {
                        setSchool(s);
                        setPrefillIdentifier("");
                        applySchoolThemeCssVars(s.themePrimary, s.themeSecondary);
                        setScreen("login");
                    }}
                    onOpenSchoolRegister={() => setScreen("register-school")}
                    onOpenParentRegister={() => setScreen("register-parent")}
                    onSelectSavedAccount={(acc) => void handleSelectSavedFromWelcome(acc)}
                />
            )}

            {screen === "register-school" && (
                <InAppRegister
                    onBack={() => setScreen("welcome")}
                    onProvisioned={(s, email) => {
                        setSchool(s);
                        setPrefillIdentifier(email);
                        applySchoolThemeCssVars(s.themePrimary, s.themeSecondary);
                        setScreen("login");
                    }}
                />
            )}

            {screen === "register-parent" && (
                <ParentRegister
                    initialSchool={school}
                    onBack={() => setScreen(school ? "login" : "welcome")}
                    onRegistered={(s, email) => {
                        setSchool(s);
                        setPrefillIdentifier(email);
                        applySchoolThemeCssVars(s.themePrimary, s.themeSecondary);
                        setScreen("login");
                    }}
                />
            )}

            {screen === "login" && school && (
                <Login
                    school={school}
                    savedAccounts={savedAccounts}
                    initialIdentifier={prefillIdentifier}
                    onSuccess={(s) => void handleAuthenticated(s)}
                    onChangeSchool={() => {
                        resetDefaultSchoolThemeCssVars();
                        setScreen("welcome");
                    }}
                    onOpenParentRegister={() => setScreen("register-parent")}
                    onRemoveSavedAccount={async (uid) => {
                        const updated = await removeSavedPortalAccount(uid);
                        setSavedAccounts(updated);
                    }}
                />
            )}

            {screen === "workspace" && session && (
                <>
                    {session.user.role === "DIRECTOR" && (
                        <DirectorDashboard
                            session={session}
                            isOnline={isOnline}
                            onSchoolBrandingUpdated={(s) => void handleSchoolBrandingUpdated(s)}
                            onSwitchAccount={() => void handleSwitchAccount()}
                            onSignOut={() => void handleSignOut()}
                        />
                    )}

                    {session.user.role === "ADMIN" && (
                        <AdminDashboard
                            session={session}
                            isOnline={isOnline}
                            onSchoolBrandingUpdated={(s) => void handleSchoolBrandingUpdated(s)}
                            onSwitchAccount={() => void handleSwitchAccount()}
                            onSignOut={() => void handleSignOut()}
                        />
                    )}

                    {session.user.role === "TEACHER" && (
                        <TeacherDashboard
                            session={session}
                            isOnline={isOnline}
                            onSwitchActiveClass={(id) => void handleSwitchActiveClass(id)}
                            onSchoolBrandingUpdated={(s) => void handleSchoolBrandingUpdated(s)}
                            onSwitchAccount={() => void handleSwitchAccount()}
                            onSignOut={() => void handleSignOut()}
                        />
                    )}

                    {session.user.role === "PARENT" && (
                        <ParentDashboard
                            session={session}
                            isOnline={isOnline}
                            onSchoolBrandingUpdated={(s) => void handleSchoolBrandingUpdated(s)}
                            onSwitchAccount={() => void handleSwitchAccount()}
                            onSignOut={() => void handleSignOut()}
                        />
                    )}

                    {session.user.role === "STUDENT" &&
                        (activeExamData && cbtStudent ? (
                            <ExamPlayer
                                exam={activeExamData.exam}
                                questions={activeExamData.questions}
                                student={cbtStudent}
                                onAntiCheatChange={setAntiCheatActive}
                                onFinish={() => {
                                    setActiveExamData(null);
                                    setAntiCheatActive(false);
                                    applyRoleEcosystemOrientation("STUDENT", "EXAM_ROOM");
                                }}
                            />
                        ) : studentEcosystem === "EXAM_ROOM" && cbtStudent ? (
                            <ExamRoomDashboard
                                student={cbtStudent}
                                schoolLogoUrl={
                                    session.school.cachedLogoDataUrl ||
                                    session.school.logoUrl ||
                                    undefined
                                }
                                onStartExam={(examId) => void handleStartExam(examId)}
                                onSignOut={() => void handleSignOut()}
                                onExitExamRoom={() =>
                                    void handleSwitchStudentEcosystem("PORTAL")
                                }
                            />
                        ) : (
                            <StudentPortalDashboard
                                session={session}
                                isOnline={isOnline}
                                onSchoolBrandingUpdated={(s) => void handleSchoolBrandingUpdated(s)}
                                onEnterExamRoom={() =>
                                    void handleSwitchStudentEcosystem("EXAM_ROOM")
                                }
                                onSwitchAccount={() => void handleSwitchAccount()}
                                onSignOut={() => void handleSignOut()}
                            />
                        ))}
                </>
            )}

            {!antiCheatActive && <UpdateChecker isOnline={isOnline} />}
        </>
    );
}

