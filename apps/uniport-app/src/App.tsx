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
import { UpdateChecker } from "./components/UpdateChecker";
import { useNetwork } from "./hooks/useNetwork";
import {
    fetchSchoolMetadata,
    getActivePortalSession,
    getSchoolConfig,
    getStudentEcosystem,
    listSavedPortalAccounts,
    logoutPortalSession,
    removeSavedPortalAccount,
    savePortalSession,
    setStudentEcosystem,
    syncStudentToCbtVault,
    updateActivePortalSession,
    wipeLocalWorkspaceOnTenantPurge,
    type PortalSessionState,
    type SavedPortalAccount,
    type SchoolConfig,
} from "./lib/auth";
import { subscribeTenantPurged } from "./lib/portalApi";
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
import { clearVaultMemoryForScope } from "./lib/portalQueryStore";
import { configureUniPortNotifications } from "./lib/uniportNotificationService";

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

            applySchoolThemeCssVars(nextPrimary, nextSecondary);

            if (
                baseSchool.schoolName === nextName &&
                baseSchool.themePrimary === nextPrimary &&
                baseSchool.themeSecondary === nextSecondary &&
                baseSchool.logoUrl === nextLogo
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
            <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col items-center justify-center gap-5 px-6">
                <div className="relative flex items-center justify-center w-24 h-24">
                    <span
                        className="absolute inset-0 rounded-full border-[3.5px] border-slate-800 border-t-indigo-400 border-r-indigo-400/50 animate-spin"
                        aria-hidden="true"
                    />
                    <img
                        src="/schmgt_logo.png"
                        alt="SchMgt UniPort"
                        className="w-14 h-14 rounded-2xl bg-white p-1.5 shadow-lg"
                    />
                </div>
                <div className="text-center space-y-1">
                    <p className="text-sm font-black tracking-wide">SchMgt UniPort</p>
                    <p className="text-xs text-slate-400 inline-flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-indigo-400 animate-ping" />
                        Restoring offline workspace...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <>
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

