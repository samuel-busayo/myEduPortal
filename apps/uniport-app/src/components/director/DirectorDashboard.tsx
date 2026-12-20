import { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    ArrowUpRight,
    BarChart3,
    Bell,
    BookOpen,
    Building2,
    Calendar,
    CheckCircle2,
    Clock,
    Download,
    Edit3,
    Eye,
    FileText,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Mail,
    Megaphone,
    Paperclip,
    Plus,
    Power,
    RefreshCw,
    School,
    Search,
    Settings,
    ShieldCheck,
    Sparkles,
    Trash2,
    Upload,
    UserCheck,
    Users,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { stageFileInOfflineBlobs } from "../../lib/offlineFiles";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { persistPortalSnapshot, portalFetch, portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { mutateVaultSnapshot, subscribeVaultKey } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    sanitizeClientUploadError,
    uploadFileWithPresignedSlot,
} from "../../lib/portalUpload";
import { formatDateDdMmmYyyy } from "../../lib/staffUtils";
import { applySchoolThemeCssVars } from "../../lib/themeColors";
import { AdminDashboard } from "../admin/AdminDashboard";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { SectionSkeleton } from "../shared/SectionSkeleton";
import { KeepAlivePanel, useVisitedTabs } from "../shared/VisitedTabsKeepAlive";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";
import { InAppLessonNoteStudio } from "../shared/InAppLessonNoteStudio";
import { InAppSubscriptionSection } from "../shared/InAppSubscriptionSection";
import { subscribeUniPortNotifications } from "../../lib/uniportNotificationService";
import {
    DirectorOversightWorkspace,
    type DirectorOversightSection,
} from "./DirectorOversightWorkspace";
import { DirectorSectionHero } from "./DirectorSectionHero";

interface DirectorDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSchoolBrandingUpdated?: (school: any) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function DirectorDashboard({
    session,
    isOnline,
    onSchoolBrandingUpdated,
    onSwitchAccount,
    onSignOut,
}: DirectorDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [inspectCampus, setInspectCampus] = useState<{ id: string; name: string } | null>(null);
    const [notifUnread, setNotifUnread] = useState(0);

    useEffect(() => {
        return subscribeUniPortNotifications((snap) => {
            if (snap.lastSyncedAt !== null) {
                setNotifUnread(snap.unreadCount);
            }
        });
    }, []);

    const [profileOverride, setProfileOverride] = useState<{
        name?: string;
        email?: string;
        mustChangePassword?: boolean;
    } | null>(null);

    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(undefined);

    // Campus Provision & Rename form
    const [campusForm, setCampusForm] = useState({
        campusName: "",
        adminName: "",
        adminEmail: "",
        adminPassword: "",
        roleTitle: "Principal",
    });
    const [creatingCampus, setCreatingCampus] = useState(false);
    const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
    const [confirmToggleCampus, setConfirmToggleCampus] = useState<{
        id: string;
        name: string;
        status: string;
    } | null>(null);
    const [togglingCampusId, setTogglingCampusId] = useState<string | null>(null);

    // Executive Circular state
    const [noticeTitle, setNoticeTitle] = useState("");
    const [noticeBody, setNoticeBody] = useState("");
    const [targetAdminsList, setTargetAdminsList] = useState<any[]>([]);
    const [selectedAdminUserIds, setSelectedAdminUserIds] = useState<string[]>([]);
    const [noticeFile, setNoticeFile] = useState<File | null>(null);
    const [noticeDragging, setNoticeDragging] = useState(false);
    const [sendingNotice, setSendingNotice] = useState(false);
    const [noticeSearch, setNoticeSearch] = useState("");
    const [noticeCampusFilter, setNoticeCampusFilter] = useState("ALL");
    const [confirmDeleteNotice, setConfirmDeleteNotice] = useState<any | null>(null);
    const [deletingNoticeId, setDeletingNoticeId] = useState<string | null>(null);

    const scope = `director:${session.user.id}`;

    const showToast = useCallback((msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4200);
    }, []);

    const handleOpenDocument = useCallback(
        (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => {
            setViewerFetchFn(() => fetchFn);
            setViewerDoc(doc);
        },
        []
    );

    const loadTargetAdmins = useCallback(async () => {
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "staff_vault",
                PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "staff_vault" }),
                { token: session.token },
                (fresh) => {
                    const list = fresh?.admins || [];
                    setTargetAdminsList(list);
                    setSelectedAdminUserIds((prev) =>
                        prev.length > 0 ? prev : list.map((a: any) => a.userId)
                    );
                }
            );
            const list = res?.data?.admins || [];
            setTargetAdminsList(list);
            setSelectedAdminUserIds((prev) =>
                prev.length > 0 ? prev : list.map((a: any) => a.userId)
            );
        } catch {
            // Non-blocking fallback
        }
    }, [scope, session.token]);

    const brandingCbRef = useRef(onSchoolBrandingUpdated);
    brandingCbRef.current = onSchoolBrandingUpdated;

    const loadBootstrap = useCallback(
        async (forceFresh = false) => {
            if (!data) setLoading(true);
            else if (forceFresh) setRefreshing(true);
            setError(null);
            try {
                if (forceFresh && isOnline) {
                    const fresh = await portalFetch<any>(ENDPOINTS.DIRECTOR_BOOTSTRAP(), {
                        token: session.token,
                    });
                    setData(fresh);
                    await persistPortalSnapshot(scope, "bootstrap", fresh);
                    if (fresh?.group && brandingCbRef.current) {
                        brandingCbRef.current(fresh.group);
                    }
                } else {
                    const res = await portalFetchWithVault<any>(
                        scope,
                        "bootstrap",
                        ENDPOINTS.DIRECTOR_BOOTSTRAP(),
                        { token: session.token },
                        (fresh) => {
                            setData(fresh);
                            if (fresh?.group && brandingCbRef.current) {
                                brandingCbRef.current(fresh.group);
                            }
                        }
                    );
                    setData(res.data);
                    if (res.data?.group && brandingCbRef.current) {
                        brandingCbRef.current(res.data.group);
                    }
                }
            } catch (err: any) {
                setError(err?.message || "Failed to load director workspace");
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [isOnline, scope, session.token]
    );

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    useEffect(() => {
        return subscribeVaultKey<any>(scope, "bootstrap", (entry) => {
            if (entry?.data) {
                setData(entry.data);
                if (entry.data?.group && brandingCbRef.current) {
                    brandingCbRef.current(entry.data.group);
                }
            }
        });
    }, [scope]);

    useEffect(() => {
        if (activeTab === "announcements") {
            void loadTargetAdmins();
        }
    }, [activeTab, loadTargetAdmins]);

    // Seamless in-app campus drill-down into AdminDashboard (previews campus colors cleanly without mutating group session)
    if (inspectCampus) {
        return (
            <AdminDashboard
                session={session}
                isOnline={isOnline}
                campusOverride={inspectCampus}
                onExitCampusDrillDown={() => {
                    setInspectCampus(null);
                    applySchoolThemeCssVars(
                        data?.group?.themePrimary || session.school?.themePrimary,
                        data?.group?.themeSecondary || session.school?.themeSecondary
                    );
                }}
                onSchoolBrandingUpdated={(campusSchool) => {
                    if (campusSchool) {
                        applySchoolThemeCssVars(
                            campusSchool.themePrimary || data?.group?.themePrimary || session.school?.themePrimary,
                            campusSchool.themeSecondary || data?.group?.themeSecondary || session.school?.themeSecondary
                        );
                    }
                }}
                onSwitchAccount={onSwitchAccount}
                onSignOut={onSignOut}
            />
        );
    }

    const campuses: any[] = data?.campuses || [];
    const announcements: any[] = data?.announcements || [];
    const summary = data?.summary || {};
    const maxCampuses = data?.group?.maxCampuses ?? Math.max(campuses.length, 1);

    const handleCreateCampus = async (e: React.FormEvent) => {
        e.preventDefault();
        if (campuses.length >= maxCampuses) {
            showToast(`Campus quota limit (${maxCampuses}) reached.`);
            return;
        }
        setCreatingCampus(true);
        const offlineNow = !isOnline || (typeof navigator !== "undefined" && navigator.onLine === false);
        try {
            if (offlineNow) {
                const tempId = `offline_campus_${Date.now()}`;
                const optimisticCampus = {
                    id: tempId,
                    pendingSync: true,
                    name: campusForm.campusName.trim() || "New Campus",
                    campusName: campusForm.campusName.trim() || "New Campus",
                    status: "ACTIVE",
                    _count: { students: 0, teachers: 0 },
                };
                const optimisticAdmin = {
                    id: `offline_adm_${Date.now()}`,
                    pendingSync: true,
                    name: campusForm.adminName,
                    email: campusForm.adminEmail,
                    roleTitle: campusForm.roleTitle || "Principal",
                    campusId: tempId,
                    campusName: optimisticCampus.campusName,
                    isApproved: true,
                };
                await mutateVaultSnapshot<any>(scope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              campuses: [...(prev.campuses || []), optimisticCampus],
                              admins: [...(prev.admins || []), optimisticAdmin],
                          }
                        : prev
                );
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    action: "DIRECTOR_CAMPUS_CREATE",
                    label: `Provision campus ${optimisticCampus.campusName}`,
                    payload: { ...campusForm },
                    token: session.token,
                    clientTempId: tempId,
                    snapshotPatches: [{ scope, key: "bootstrap" }],
                });
                setCampusForm({
                    campusName: "",
                    adminName: "",
                    adminEmail: "",
                    adminPassword: "",
                    roleTitle: "Principal",
                });
                showToast("Campus provisioned offline & queued for cloud sync.");
                return;
            }
            await portalFetch(ENDPOINTS.DIRECTOR_CAMPUSES(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify(campusForm),
            });
            setCampusForm({
                campusName: "",
                adminName: "",
                adminEmail: "",
                adminPassword: "",
                roleTitle: "Principal",
            });
            showToast("New campus and administrator provisioned.");
            void loadBootstrap(true);
        } catch (err: any) {
            showToast(err?.message || "Campus provisioning failed.");
        } finally {
            setCreatingCampus(false);
        }
    };

    const handleRenameCampus = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!renameTarget || !renameTarget.name.trim()) return;
        const cleanName = renameTarget.name.trim();
        const targetId = renameTarget.id;
        const offlineNow = !isOnline || (typeof navigator !== "undefined" && navigator.onLine === false);
        try {
            if (offlineNow || String(targetId).startsWith("offline_")) {
                await mutateVaultSnapshot<any>(scope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              campuses: (prev.campuses || []).map((c: any) =>
                                  c.id === targetId ? { ...c, name: cleanName, campusName: cleanName } : c
                              ),
                          }
                        : prev
                );
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    action: "DIRECTOR_RENAME_CAMPUS",
                    label: `Rename campus to ${cleanName}`,
                    payload: { campusId: targetId, campusName: cleanName },
                    token: session.token,
                    snapshotPatches: [{ scope, key: "bootstrap" }],
                });
                showToast("Campus renamed offline & queued for sync.");
                setRenameTarget(null);
                return;
            }
            await portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    action: "RENAME_CAMPUS",
                    campusId: targetId,
                    campusName: cleanName,
                }),
            });
            showToast("Campus renamed.");
            setRenameTarget(null);
            void loadBootstrap(true);
        } catch (err: any) {
            showToast(err?.message || "Failed to rename campus.");
        }
    };

    const handleToggleCampusStatus = async (campusId: string) => {
        setTogglingCampusId(campusId);
        const offlineNow = !isOnline || (typeof navigator !== "undefined" && navigator.onLine === false);
        try {
            if (offlineNow || String(campusId).startsWith("offline_")) {
                await mutateVaultSnapshot<any>(scope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              campuses: (prev.campuses || []).map((c: any) =>
                                  c.id === campusId
                                      ? { ...c, status: c.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }
                                      : c
                              ),
                          }
                        : prev
                );
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    action: "DIRECTOR_CAMPUS_TOGGLE",
                    label: "Toggle campus active status",
                    payload: { campusId },
                    token: session.token,
                    snapshotPatches: [{ scope, key: "bootstrap" }],
                });
                setConfirmToggleCampus(null);
                showToast("Campus status updated offline & queued for sync.");
                return;
            }
            await portalFetch(ENDPOINTS.DIRECTOR_CAMPUSES(), {
                method: "PATCH",
                token: session.token,
                body: JSON.stringify({ action: "TOGGLE_CAMPUS_STATUS", campusId }),
            });
            setConfirmToggleCampus(null);
            showToast("Campus status updated.");
            void loadBootstrap(true);
        } catch (err: any) {
            showToast(err?.message || "Failed to update campus status.");
        } finally {
            setTogglingCampusId(null);
        }
    };

    const handlePickNoticeFile = (file: File | null) => {
        if (!file) {
            setNoticeFile(null);
            return;
        }
        if (file.size > 20 * 1024 * 1024) {
            showToast("Attachment exceeds the maximum allowed size of 20 MB.");
            return;
        }
        setNoticeFile(file);
    };

    const handleSendExecutiveBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedAdminUserIds.length === 0) {
            showToast("Select at least one Campus Administrator recipient.");
            return;
        }
        if (!noticeBody.trim() && !noticeFile) {
            showToast("Enter a message or attach a file (up to 20 MB).");
            return;
        }
        setSendingNotice(true);
        const offlineNow = !isOnline || (typeof navigator !== "undefined" && navigator.onLine === false);
        try {
            if (offlineNow) {
                let stagedBlobId: string | undefined;
                if (noticeFile) {
                    const staged = await stageFileInOfflineBlobs({
                        scope,
                        file: noticeFile,
                        kind: "OUTBOX_UPLOAD",
                    });
                    stagedBlobId = staged.blobId;
                }
                const tempId = `offline_dir_notice_${Date.now()}`;
                const optimisticNotice = {
                    id: tempId,
                    pendingSync: true,
                    title: noticeTitle.trim(),
                    content: noticeBody.trim(),
                    senderName: session.user.name || "School Director",
                    targetAdminIds: selectedAdminUserIds,
                    targetAdmins: targetAdminsList.filter((a) =>
                        selectedAdminUserIds.includes(a.userId)
                    ),
                    fileName: noticeFile?.name || null,
                    fileSize: noticeFile?.size || null,
                    createdAt: new Date().toISOString(),
                };
                await mutateVaultSnapshot<any>(scope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              announcements: [optimisticNotice, ...(prev.announcements || [])],
                          }
                        : prev
                );
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    action: "DIRECTOR_ANNOUNCEMENT_CREATE",
                    label: `Send circular "${noticeTitle.trim()}"`,
                    payload: {
                        title: noticeTitle.trim(),
                        content: noticeBody.trim(),
                        targetAdminIds: selectedAdminUserIds,
                        ...(stagedBlobId ? { stagedBlobId } : {}),
                    },
                    token: session.token,
                    clientTempId: tempId,
                    attachmentBlobIds: stagedBlobId ? [stagedBlobId] : undefined,
                    snapshotPatches: [{ scope, key: "bootstrap" }],
                });
                setNoticeTitle("");
                setNoticeBody("");
                setNoticeFile(null);
                showToast("Executive circular saved offline & queued to send automatically.");
                return;
            }

            let attachmentMeta: any = null;
            if (noticeFile) {
                const pres = await portalFetch<any>(
                    PORTAL_ENDPOINTS.DIRECTOR_ANNOUNCEMENT_PRESIGNED(),
                    {
                        method: "POST",
                        token: session.token,
                        body: JSON.stringify({
                            fileName: noticeFile.name,
                            fileSize: noticeFile.size,
                            supportsBlobFailover: true,
                        }),
                    }
                );
                const finalPath = await uploadFileWithPresignedSlot({
                    provider: pres.provider,
                    slot: pres,
                    file: noticeFile,
                    token: session.token,
                    context: "announcement",
                    route: "/api/director/announcements/presigned",
                });
                attachmentMeta = {
                    storagePath: finalPath,
                    fileUrl: finalPath || pres.signedUrl,
                    fileName: noticeFile.name,
                    fileSize: noticeFile.size,
                    mimeType: noticeFile.type || "application/octet-stream",
                };
            }

            await portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    action: "SEND_ANNOUNCEMENT",
                    title: noticeTitle.trim(),
                    content: noticeBody.trim(),
                    targetAdminIds: selectedAdminUserIds,
                    attachment: attachmentMeta,
                }),
            });

            setNoticeTitle("");
            setNoticeBody("");
            setNoticeFile(null);
            showToast("Executive circular sent to selected Campus Administrators.");
            void loadBootstrap(true);
        } catch (err: any) {
            showToast(
                sanitizeClientUploadError({
                    error: err,
                    fileSizeBytes: noticeFile?.size ?? null,
                    context: "announcement",
                })
            );
        } finally {
            setSendingNotice(false);
        }
    };

    const handleDeleteCircular = async (announcementId: string) => {
        setDeletingNoticeId(announcementId);
        const offlineNow = !isOnline || (typeof navigator !== "undefined" && navigator.onLine === false);
        try {
            if (offlineNow || String(announcementId).startsWith("offline_")) {
                await mutateVaultSnapshot<any>(scope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              announcements: (prev.announcements || []).filter(
                                  (a: any) => a.id !== announcementId
                              ),
                          }
                        : prev
                );
                if (!String(announcementId).startsWith("offline_")) {
                    await uniportSyncEngine.enqueueAndMaybeSync({
                        userId: session.user.id,
                        role: session.user.role,
                        action: "DIRECTOR_ANNOUNCEMENT_DELETE",
                        label: "Delete executive circular",
                        payload: { announcementId },
                        token: session.token,
                        snapshotPatches: [{ scope, key: "bootstrap" }],
                    });
                }
                setConfirmDeleteNotice(null);
                showToast("Circular deleted offline & queued for sync.");
                return;
            }
            await portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    action: "DELETE_ANNOUNCEMENT",
                    announcementId,
                }),
            });
            setConfirmDeleteNotice(null);
            showToast("Circular deleted.");
            void loadBootstrap(true);
        } catch (err: any) {
            showToast(err?.message || "Failed to delete circular.");
        } finally {
            setDeletingNoticeId(null);
        }
    };

    // Identical menu grouping and labels to Web Portal (`apps/web/components/sidebar.tsx` NAV_ITEMS.director)
    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Executive Overview", icon: <LayoutDashboard className="w-4 h-4" /> },
        {
            id: "announcements",
            label: "Announcements",
            icon: <Megaphone className="w-4 h-4" />,
            badge: announcements.length || undefined,
        },
        {
            id: "notifications",
            label: "Notifications",
            icon: <Bell className="w-4 h-4" />,
            badge: notifUnread || undefined,
        },
        {
            id: "campuses",
            label: "Campuses",
            icon: <Building2 className="w-4 h-4" />,
            badge: summary.campusesCount ?? campuses.length,
        },
        {
            id: "campus_personnel",
            label: "Campus Personnel",
            icon: <Users className="w-4 h-4" />,
            children: [
                { id: "admins", label: "Campus Administrators" },
                { id: "teachers", label: "Teachers & Class Teachers" },
                {
                    id: "approvals",
                    label: "Co-Admin Approvals",
                    badge: summary.pendingAdminApprovals || undefined,
                },
            ],
        },
        {
            id: "academic_oversight",
            label: "Academic Oversight",
            icon: <BookOpen className="w-4 h-4" />,
            children: [
                { id: "exams", label: "Exams & CBT Hub" },
                { id: "lesson_notes", label: "Lesson Notes" },
                { id: "enotes", label: "E-Notes Oversight" },
                { id: "broadsheet", label: "Master Broadsheets" },
                { id: "report_cards", label: "Report Cards" },
            ],
        },
        {
            id: "campus_analytics",
            label: "Campus Analytics",
            icon: <BarChart3 className="w-4 h-4" />,
            children: [
                { id: "analytics_students", label: "Students & Enrollment" },
                { id: "analytics_academics", label: "Academic Progress" },
                { id: "analytics_cbt", label: "CBT & Exams" },
                { id: "analytics_reports", label: "Report Cards" },
                { id: "analytics_staff", label: "Staff & Admins" },
            ],
        },
        {
            id: "institution",
            label: "Institution",
            icon: <Settings className="w-4 h-4" />,
            children: [
                { id: "settings", label: "Platform Settings" },
                { id: "subscription", label: "Subscription & Invoices" },
            ],
        },
    ];

    const sessionForShell: PortalSessionState = {
        ...session,
        user: {
            ...session.user,
            ...(profileOverride
                ? {
                    name: profileOverride.name ?? session.user.name,
                    email: profileOverride.email ?? session.user.email,
                    ...(profileOverride.mustChangePassword !== undefined
                        ? { mustChangePassword: profileOverride.mustChangePassword }
                        : {}),
                }
                : {}),
        },
        ...(data?.group
            ? {
                school: {
                    ...session.school,
                    schoolName: data.group.name || session.school?.schoolName,
                    groupName: data.group.name || session.school?.groupName,
                    subdomain: data.group.subdomain || session.school?.subdomain,
                    logoUrl: data.group.logoUrl ?? session.school?.logoUrl,
                },
            }
            : {}),
    };

    const resolvedAnalyticsTab = activeTab.startsWith("analytics_")
        ? (activeTab.replace("analytics_", "") as "students" | "academics" | "cbt" | "reports" | "staff")
        : undefined;
    const oversightSectionsList: DirectorOversightSection[] = [
        "admins",
        "teachers",
        "approvals",
        "exams",
        "enotes",
        "broadsheet",
        "report_cards",
        "analytics",
        "settings",
    ];
    const keepAliveTabKey = activeTab.startsWith("analytics") ? "analytics" : activeTab;
    const { visitedIds } = useVisitedTabs(keepAliveTabKey, scope);

    return (
        <UnifiedShellLayout
            session={sessionForShell}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            unreadNotificationsCount={notifUnread || summary.pendingAdminApprovals || 0}
            onOpenNotifications={() => setActiveTab("notifications")}
            billingBadge={data?.billingSummary?.badge || null}
            onOpenBilling={() => setActiveTab("subscription")}
            onProfileUpdated={(updated) => setProfileOverride(updated)}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div
                    role="status"
                    className={`fixed top-4 right-4 z-[140] max-w-md px-4 py-2.5 rounded-xl border text-xs font-bold shadow-xl flex items-center gap-2 ${/fail|error|invalid|cannot|not assigned|required|already exists|warning|denied/i.test(
                        toastMsg
                    )
                        ? "bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200"
                        : "bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-200"
                        }`}
                >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {loading && !data ? (
                <SectionSkeleton variant="overview" label="Loading Executive Directorate" />
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap(true)}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    <KeepAlivePanel id="overview" activeTab={keepAliveTabKey} visitedIds={visitedIds}>
                        {(() => {
                        const groupName =
                            data?.group?.name || session.school?.groupName || "Executive Directorate";
                        const groupSubdomain =
                            data?.group?.subdomain || session.school?.subdomain || "portal";
                        const pendingApprovals = summary.pendingAdminApprovals ?? 0;
                        const totalStudents = summary.totalStudents ?? summary.studentsCount ?? 0;
                        const totalTeachers = summary.totalTeachers ?? 0;
                        const quotaPercentage = Math.min(
                            100,
                            Math.round((campuses.length / Math.max(1, maxCampuses)) * 100)
                        );
                        const adminsList: any[] = data?.admins || [];

                        return (
                            <div className="space-y-8 pb-6">
                                {/* Executive Hero Command Banner matching other UniPort roles */}
                                <DirectorSectionHero
                                    badge="Executive Governance"
                                    badgeIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                                    extraBadges={
                                        <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                                            {groupSubdomain}.schmgtportal.com
                                        </span>
                                    }
                                    title={`Welcome back, ${sessionForShell.user.name || "Director"}`}
                                    subtitle={`${groupName} Command Center • Oversee ${campuses.length} operational ${campuses.length === 1 ? "campus" : "campuses"}, staff directories, and cross-campus academics.`}
                                    metaPills={
                                        <>
                                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700">
                                                <Building2 className="h-3.5 w-3.5 text-primary dark:text-sky-400" />
                                                <span>
                                                    Campuses: {campuses.length} / {maxCampuses}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700">
                                                <Users className="h-3.5 w-3.5 text-primary dark:text-sky-400" />
                                                <span>Staff: {totalTeachers.toLocaleString()}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/5 dark:bg-sky-500/10 border border-primary/20 dark:border-sky-400/30 text-primary dark:text-sky-300">
                                                <GraduationCap className="h-3.5 w-3.5" />
                                                <span>Enrollment: {totalStudents.toLocaleString()} Students</span>
                                            </div>
                                        </>
                                    }
                                    actions={
                                        <>
                                            <button
                                                type="button"
                                                disabled={refreshing || !isOnline}
                                                onClick={() => void loadBootstrap(true)}
                                                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors disabled:opacity-50"
                                            >
                                                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                                                Sync
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("settings")}
                                                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
                                            >
                                                <Settings className="w-3.5 h-3.5 text-primary dark:text-sky-400" />
                                                Platform Branding
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("campuses")}
                                                className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 shadow-sm transition-opacity"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                Manage Campuses
                                            </button>
                                        </>
                                    }
                                />

                                {/* Welcome Banner for Zero-Campus Groups */}
                                {campuses.length === 0 && (
                                    <div className="rounded-2xl border-2 border-primary/25 dark:border-sky-500/30 bg-gradient-to-br from-primary/5 via-white to-secondary/5 dark:from-indigo-950/50 dark:via-[#0b1224] dark:to-sky-950/40 p-6 space-y-3 shadow-sm">
                                        <div className="inline-flex items-center gap-1.5 text-primary dark:text-sky-300 font-bold text-xs uppercase tracking-wider">
                                            <Sparkles className="w-4 h-4" /> Ready to Setup Your Institution
                                        </div>
                                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                                            Welcome, School Director! Provision your first campus.
                                        </h2>
                                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                                            Your institutional governance hub is live. Add your first school campus (e.g.,{" "}
                                            <span className="font-semibold text-slate-900 dark:text-white">Primary Section</span> or{" "}
                                            <span className="font-semibold text-slate-900 dark:text-white">Secondary Section</span>) and assign a Campus Administrator to begin academic operations.
                                        </p>
                                        <div className="pt-1">
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("campuses")}
                                                className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 shadow-sm"
                                            >
                                                <Plus className="w-4 h-4" />
                                                Add First Campus
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Pending Co-Admin Approvals Alert matching Web /director */}
                                {pendingApprovals > 0 && (
                                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="flex items-start sm:items-center gap-3">
                                            <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                                <ShieldCheck className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                                                    {pendingApprovals} Pending Administrator{" "}
                                                    {pendingApprovals === 1 ? "Approval" : "Approvals"}
                                                </h3>
                                                <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                                                    Campus administrators have appointed co-admins awaiting your executive approval.
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("approvals")}
                                            className="px-3.5 py-2 rounded-lg border border-amber-500/40 text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 text-xs font-bold inline-flex items-center gap-1 shrink-0"
                                        >
                                            Review Approvals
                                            <ArrowUpRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                )}

                                {/* 4 Executive KPI Cards matching Web /director */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("campuses")}
                                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 p-5 shadow-sm transition-colors flex flex-col justify-between"
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Campus Quota
                                            </span>
                                            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                                <Building2 className="w-4 h-4" />
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                                                {campuses.length} / {maxCampuses}
                                            </div>
                                            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2.5">
                                                <div
                                                    className="h-full bg-blue-600 dark:bg-sky-400 rounded-full transition-all"
                                                    style={{ width: `${quotaPercentage}%` }}
                                                />
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                                                {Math.max(0, maxCampuses - campuses.length)} campus allocation remaining
                                            </p>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("analytics_students")}
                                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 p-5 shadow-sm transition-colors flex flex-col justify-between"
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Total Students
                                            </span>
                                            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                                <GraduationCap className="w-4 h-4" />
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                                                {totalStudents.toLocaleString()}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-1">
                                                <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                                                Enrolled across all active campuses
                                            </p>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("teachers")}
                                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 p-5 shadow-sm transition-colors flex flex-col justify-between"
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Total Staff &amp; Faculty
                                            </span>
                                            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                                <Users className="w-4 h-4" />
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                                                {totalTeachers.toLocaleString()}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                                                Certified educators on active rosters
                                            </p>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveTab(pendingApprovals > 0 ? "approvals" : "admins")}
                                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 p-5 shadow-sm transition-colors flex flex-col justify-between"
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Compliance &amp; Security
                                            </span>
                                            <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                                                <ShieldCheck className="w-4 h-4" />
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                                                {pendingApprovals === 0 ? "100%" : `${pendingApprovals} Pending`}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                                                {pendingApprovals === 0
                                                    ? "All administrator accounts verified"
                                                    : "Action required in Approvals tab"}
                                            </p>
                                        </div>
                                    </button>
                                </div>

                                {/* Operational Campuses Breakdown matching Web /director */}
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] shadow-sm overflow-hidden">
                                    <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                                                Operational Campuses
                                            </h2>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                Individual campus performance, administrators, academic terms, and direct drill-down.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("campuses")}
                                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        >
                                            View All Details
                                            <ArrowUpRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    {campuses.length === 0 ? (
                                        <div className="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">
                                            <School className="w-8 h-8 mx-auto opacity-40 mb-2" />
                                            No campuses provisioned yet.
                                        </div>
                                    ) : (
                                        <>
                                            {/* Desktop Table matching Web /director */}
                                            <div className="hidden md:block overflow-x-auto">
                                                <table className="w-full text-left border-collapse">
                                                    <thead>
                                                        <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                            <th className="py-3 px-4">Campus Name</th>
                                                            <th className="py-3 px-4">Campus Administrator</th>
                                                            <th className="py-3 px-4">Academic Term</th>
                                                            <th className="py-3 px-4 text-center">Students</th>
                                                            <th className="py-3 px-4 text-center">Teachers</th>
                                                            <th className="py-3 px-4 text-center">Status</th>
                                                            <th className="py-3 px-4 text-right">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                        {campuses.map((c) => {
                                                            const campusLabel = c.campusName || c.name || "Campus";
                                                            const studentsCount =
                                                                c.stats?.activeStudents ?? c._count?.students ?? c.studentsCount ?? 0;
                                                            const teachersCount =
                                                                c.stats?.teachers ?? c._count?.teachers ?? c.teachersCount ?? 0;
                                                            const classesCount = c.stats?.classes ?? c._count?.classes ?? 0;
                                                            const fallbackAdmin = adminsList.find((a) => a.campusId === c.id);
                                                            const adminName = c.adminName || fallbackAdmin?.name || "Unassigned";
                                                            const adminRoleTitle =
                                                                c.adminRoleTitle || fallbackAdmin?.roleTitle || "Campus Administrator";
                                                            const adminEmail = c.adminEmail || fallbackAdmin?.email || c.email || "—";
                                                            return (
                                                                <tr
                                                                    key={c.id}
                                                                    className="hover:bg-slate-50/70 dark:hover:bg-slate-900/50 transition-colors"
                                                                >
                                                                    <td className="py-3.5 px-4">
                                                                        <div className="flex items-center gap-2.5">
                                                                            <div className="w-8 h-8 rounded-lg bg-primary/10 dark:bg-sky-500/15 text-primary dark:text-sky-300 flex items-center justify-center font-bold text-xs shrink-0">
                                                                                {campusLabel.slice(0, 2).toUpperCase()}
                                                                            </div>
                                                                            <div>
                                                                                <p className="text-sm font-bold text-slate-900 dark:text-white leading-none">
                                                                                    {campusLabel}
                                                                                </p>
                                                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                                                    {classesCount} active classes
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-3.5 px-4">
                                                                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                                                            {adminName}
                                                                        </div>
                                                                        <div className="text-xs text-slate-500 dark:text-slate-400">
                                                                            {adminRoleTitle} • {adminEmail}
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-3.5 px-4">
                                                                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                                                            {c.activeSession || "Not Configured"}
                                                                        </div>
                                                                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                                                            <Clock className="w-3 h-3 text-primary dark:text-sky-400 shrink-0" />
                                                                            {c.activeTerm || "None"}
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-center font-bold text-slate-900 dark:text-white tabular-nums">
                                                                        {studentsCount.toLocaleString()}
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-center font-bold text-slate-900 dark:text-white tabular-nums">
                                                                        {teachersCount.toLocaleString()}
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-center">
                                                                        <span
                                                                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${c.status === "ACTIVE"
                                                                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                                                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                                                                                }`}
                                                                        >
                                                                            {c.status}
                                                                        </span>
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-right">
                                                                        <div className="inline-flex items-center gap-1.5">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    setInspectCampus({
                                                                                        id: c.id,
                                                                                        name: campusLabel,
                                                                                    })
                                                                                }
                                                                                className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:opacity-95"
                                                                            >
                                                                                Manage Campus
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setActiveTab("campuses")}
                                                                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                                            >
                                                                                Configure
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* Mobile Card List */}
                                            <div className="md:hidden grid grid-cols-1 gap-3 p-4">
                                                {campuses.map((c) => {
                                                    const campusLabel = c.campusName || c.name || "Campus";
                                                    const studentsCount =
                                                        c.stats?.activeStudents ?? c._count?.students ?? c.studentsCount ?? 0;
                                                    const teachersCount =
                                                        c.stats?.teachers ?? c._count?.teachers ?? c.teachersCount ?? 0;
                                                    const classesCount = c.stats?.classes ?? c._count?.classes ?? 0;
                                                    const fallbackAdmin = adminsList.find((a) => a.campusId === c.id);
                                                    const adminName = c.adminName || fallbackAdmin?.name || "Unassigned";
                                                    return (
                                                        <div
                                                            key={c.id}
                                                            className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 bg-slate-50/50 dark:bg-slate-900/50"
                                                        >
                                                            <div className="flex items-start justify-between gap-2">
                                                                <div>
                                                                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                                                                        {campusLabel}
                                                                    </h4>
                                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                                        Admin: {adminName} • {c.activeTerm || "None"} ({c.activeSession || "Not Configured"})
                                                                    </p>
                                                                </div>
                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === "ACTIVE"
                                                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                                                        : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                                                        }`}
                                                                >
                                                                    {c.status}
                                                                </span>
                                                            </div>
                                                            <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300 font-semibold">
                                                                <span>{studentsCount} students</span>
                                                                <span>•</span>
                                                                <span>{teachersCount} teachers</span>
                                                                <span>•</span>
                                                                <span>{classesCount} classes</span>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setInspectCampus({
                                                                        id: c.id,
                                                                        name: campusLabel,
                                                                    })
                                                                }
                                                                className="w-full py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                                                            >
                                                                Manage Campus In-App
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </>
                                    )}
                                </div>

                                {/* Executive Personnel & Academic Oversight Suite matching Web /director */}
                                <div className="space-y-3">
                                    <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        Executive Personnel &amp; Academic Oversight
                                    </h2>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 transition-colors p-5 flex flex-col justify-between shadow-sm">
                                            <div>
                                                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                                                    <ShieldCheck className="w-4 h-4" />
                                                </div>
                                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                                    Campus Administrators
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                    Full profiles, login emails &amp; credentials per campus.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("admins")}
                                                className="w-full mt-4 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            >
                                                Open Admin Directory <ArrowUpRight className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 transition-colors p-5 flex flex-col justify-between shadow-sm">
                                            <div>
                                                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                                                    <Users className="w-4 h-4" />
                                                </div>
                                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                                    Teachers &amp; Class Teachers
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                    Faculty profiles, class/subject assignments &amp; rosters.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("teachers")}
                                                className="w-full mt-4 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            >
                                                Open Faculty Directory <ArrowUpRight className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 transition-colors p-5 flex flex-col justify-between shadow-sm">
                                            <div>
                                                <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3">
                                                    <GraduationCap className="w-4 h-4" />
                                                </div>
                                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                                    Campus Exams &amp; CBT Stats
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                    Inspect question papers, answer keys &amp; read-only results.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("exams")}
                                                className="w-full mt-4 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            >
                                                Inspect Campus Exams <ArrowUpRight className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 transition-colors p-5 flex flex-col justify-between shadow-sm">
                                            <div>
                                                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                                                    <BarChart3 className="w-4 h-4" />
                                                </div>
                                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                                    Broadsheets &amp; Report Cards
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                    Detailed matrices, A4 report sheets &amp; breakdowns.
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 mt-4">
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("broadsheet")}
                                                    className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                >
                                                    Broadsheets
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("report_cards")}
                                                    className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                >
                                                    Report Cards
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* 3 Quick Analytics & Governance Cards matching Web /director */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 transition-colors p-6 shadow-sm flex flex-col justify-between">
                                        <div>
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-primary/10 dark:bg-sky-500/15 text-primary dark:text-sky-300 flex items-center justify-center">
                                                    <BarChart3 className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                                        Cross-Campus Analytics
                                                    </h3>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                                        Comparative statistics
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                                                Compare enrollment distributions, academic terms, and CBT performance across all campuses in your group.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("analytics_students")}
                                            className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        >
                                            Explore Analytics <ArrowUpRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 transition-colors p-6 shadow-sm flex flex-col justify-between">
                                        <div>
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                                                    <ShieldCheck className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                                        Administrator Governance
                                                    </h3>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                                        Co-admin authorizations
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                                                Maintain executive control by reviewing and approving staff members appointed as co-administrators by campus heads.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("approvals")}
                                            className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        >
                                            Review Approvals ({pendingApprovals}) <ArrowUpRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] hover:border-primary/40 dark:hover:border-sky-400/40 transition-colors p-6 shadow-sm flex flex-col justify-between">
                                        <div>
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                                    <Settings className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                                        Unified Branding
                                                    </h3>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                                        Group-wide identity
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                                                Manage your institution&apos;s legal name, crest/logo, and color themes. Changes automatically synchronize across all campuses.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("settings")}
                                            className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        >
                                            Branding Settings <ArrowUpRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="campuses" activeTab={keepAliveTabKey} visitedIds={visitedIds}>
                        {(() => {
                        const quotaReached = campuses.length >= maxCampuses;
                        const PRESET_CAMPUSES = [
                            "Primary Section",
                            "Secondary Section",
                            "Junior High Section",
                            "Senior High Section",
                            "Nursery & Primary",
                            "Main Branch",
                        ];
                        const adminsAll: any[] = data?.admins || [];

                        return (
                            <div className="space-y-6 text-xs pb-12">
                                <DirectorSectionHero
                                    badge="Campus Infrastructure"
                                    badgeIcon={<Building2 className="h-3.5 w-3.5" />}
                                    title="Campuses & Branch Management"
                                    subtitle={`Provision new school branches, manage campus administrator assignments, and inspect any campus portal (${campuses.length} of ${maxCampuses} slots used).`}
                                    metaPills={
                                        <>
                                            <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                                Licensed Slots: {campuses.length} / {maxCampuses}
                                            </span>
                                            <span className="px-3 py-1 rounded-xl bg-primary/5 dark:bg-sky-500/10 border border-primary/20 dark:border-sky-400/30 text-primary dark:text-sky-300">
                                                Active Branches: {campuses.filter((c) => c.status === "ACTIVE").length}
                                            </span>
                                        </>
                                    }
                                    actions={
                                        <button
                                            type="button"
                                            disabled={refreshing || !isOnline}
                                            onClick={() => void loadBootstrap(true)}
                                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors disabled:opacity-50"
                                        >
                                            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Sync
                                        </button>
                                    }
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                                                Campus Licensing Quota
                                            </p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                {campuses.length} of {maxCampuses} licensed campuses provisioned
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="font-black text-sm tabular-nums text-slate-900 dark:text-white">
                                                {campuses.length}/{maxCampuses}
                                            </span>
                                            <div className="w-44 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                                <div
                                                    className="h-full bg-primary transition-all"
                                                    style={{
                                                        width: `${Math.min(100, Math.round((campuses.length / Math.max(1, maxCampuses)) * 100))}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </DirectorSectionHero>

                                {quotaReached && (
                                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-amber-800 dark:text-amber-200">
                                        <AlertTriangle className="w-5 h-5 shrink-0" />
                                        <div>
                                            <p className="font-bold">Campus Allocation Limit Reached</p>
                                            <p className="text-[11px] opacity-85">
                                                All {maxCampuses} licensed campus slots are currently in use. Contact platform support to expand your quota before adding new branches.
                                            </p>
                                        </div>
                                    </div>
                                )}

                                <form
                                    onSubmit={(e) => void handleCreateCampus(e)}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="text-sm font-black flex items-center gap-2">
                                            <Plus className="w-4 h-4 text-primary" /> Provision New Campus &amp; Primary Admin
                                        </h4>
                                    </div>

                                    {/* 6 Campus Name Suggestion Chips */}
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                                            Quick Presets:
                                        </span>
                                        {PRESET_CAMPUSES.map((preset) => (
                                            <button
                                                key={preset}
                                                type="button"
                                                disabled={quotaReached}
                                                onClick={() =>
                                                    setCampusForm((p) => ({ ...p, campusName: preset }))
                                                }
                                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${campusForm.campusName === preset
                                                    ? "bg-primary text-white border-primary"
                                                    : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-primary/40"
                                                    }`}
                                            >
                                                {preset}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                        <input
                                            required
                                            disabled={quotaReached}
                                            placeholder="Campus Name (e.g. Victoria Island Annex)"
                                            value={campusForm.campusName}
                                            onChange={(e) =>
                                                setCampusForm((p) => ({ ...p, campusName: e.target.value }))
                                            }
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-50"
                                        />
                                        <input
                                            required
                                            disabled={quotaReached}
                                            placeholder="Primary Admin Full Name"
                                            value={campusForm.adminName}
                                            onChange={(e) =>
                                                setCampusForm((p) => ({ ...p, adminName: e.target.value }))
                                            }
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-50"
                                        />
                                        <input
                                            required
                                            type="email"
                                            disabled={quotaReached}
                                            placeholder="Admin Email Address"
                                            value={campusForm.adminEmail}
                                            onChange={(e) =>
                                                setCampusForm((p) => ({ ...p, adminEmail: e.target.value }))
                                            }
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-50"
                                        />
                                        <input
                                            disabled={quotaReached}
                                            placeholder="Role Title (e.g. Principal)"
                                            value={campusForm.roleTitle}
                                            onChange={(e) =>
                                                setCampusForm((p) => ({ ...p, roleTitle: e.target.value }))
                                            }
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-50"
                                        />
                                        <input
                                            required
                                            type="password"
                                            minLength={8}
                                            disabled={quotaReached}
                                            placeholder="Temporary Password (min 8 chars)"
                                            value={campusForm.adminPassword}
                                            onChange={(e) =>
                                                setCampusForm((p) => ({ ...p, adminPassword: e.target.value }))
                                            }
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-50"
                                        />
                                        <button
                                            type="submit"
                                            disabled={creatingCampus || quotaReached}
                                            className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                                        >
                                            {creatingCampus ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                                <Plus className="w-3.5 h-3.5" />
                                            )}
                                            Create Campus
                                        </button>
                                    </div>
                                </form>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {campuses.map((c) => {
                                        const fallbackAdmin = adminsAll.find((a) => a.campusId === c.id);
                                        const primaryAdminName = c.adminName || fallbackAdmin?.name || "Unassigned";
                                        const primaryAdminEmail = c.adminEmail || fallbackAdmin?.email || c.email || "—";
                                        const primaryRoleTitle =
                                            c.adminRoleTitle || fallbackAdmin?.roleTitle || "Campus Administrator";

                                        return (
                                            <div
                                                key={c.id}
                                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3 shadow-sm"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <h4 className="font-black text-base text-slate-900 dark:text-white">
                                                            {c.campusName || c.name}
                                                        </h4>
                                                        <p className="text-[11px] font-mono text-slate-500">
                                                            {c.subdomain}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${c.status === "ACTIVE"
                                                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                                            : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                                            }`}
                                                    >
                                                        {c.status}
                                                    </span>
                                                </div>

                                                {/* Primary Admin + Established Date */}
                                                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                            Primary Campus Administrator
                                                        </span>
                                                        {c.createdAt && (
                                                            <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                                                                <Calendar className="w-3 h-3" />
                                                                Est. {formatDateDdMmmYyyy(c.createdAt)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="font-bold text-slate-800 dark:text-slate-100">
                                                        {primaryAdminName}{" "}
                                                        <span className="font-normal text-slate-500">
                                                            ({primaryRoleTitle})
                                                        </span>
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                                                        <Mail className="w-3 h-3 shrink-0" /> {primaryAdminEmail}
                                                    </p>
                                                </div>

                                                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Students</p>
                                                        <p className="font-black">{c.stats?.activeStudents ?? 0}</p>
                                                    </div>
                                                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Teachers</p>
                                                        <p className="font-black">{c.stats?.teachers ?? 0}</p>
                                                    </div>
                                                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Classes</p>
                                                        <p className="font-black">{c.stats?.classes ?? 0}</p>
                                                    </div>
                                                </div>

                                                {(c.activeSession || c.activeTerm) && (
                                                    <p className="text-[11px] text-slate-500 flex items-center gap-1">
                                                        <Clock className="w-3 h-3 text-primary" />
                                                        {c.activeSession || "Session"} • {c.activeTerm || "Term"}
                                                    </p>
                                                )}

                                                {renameTarget?.id === c.id && (
                                                    <form
                                                        onSubmit={(e) => void handleRenameCampus(e)}
                                                        className="flex gap-2"
                                                    >
                                                        <input
                                                            required
                                                            value={renameTarget?.name ?? ""}
                                                            onChange={(e) =>
                                                                setRenameTarget((prev) =>
                                                                    prev ? { ...prev, name: e.target.value } : null
                                                                )
                                                            }
                                                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                                        />
                                                        <button
                                                            type="submit"
                                                            className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold"
                                                        >
                                                            Save
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setRenameTarget(null)}
                                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </form>
                                                )}

                                                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setInspectCampus({
                                                                id: c.id,
                                                                name: c.campusName || c.name,
                                                            })
                                                        }
                                                        className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold"
                                                    >
                                                        Manage Campus
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setRenameTarget({
                                                                id: c.id,
                                                                name: c.campusName || c.name,
                                                            })
                                                        }
                                                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                                    >
                                                        <Edit3 className="w-3 h-3" /> Rename
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={togglingCampusId === c.id}
                                                        onClick={() =>
                                                            setConfirmToggleCampus({
                                                                id: c.id,
                                                                name: c.campusName || c.name,
                                                                status: c.status,
                                                            })
                                                        }
                                                        className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 ${c.status === "ACTIVE"
                                                            ? "border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400"
                                                            : "bg-emerald-600 text-white"
                                                            }`}
                                                    >
                                                        <Power className="w-3 h-3" />
                                                        {c.status === "ACTIVE" ? "Deactivate" : "Activate"}
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })()}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="announcements" activeTab={keepAliveTabKey} visitedIds={visitedIds}>
                        {(() => {
                        const groupedRecipients = targetAdminsList.reduce<Record<string, any[]>>(
                            (acc, admin) => {
                                const cName = admin.campusName || "Main Campus";
                                if (!acc[cName]) acc[cName] = [];
                                acc[cName].push(admin);
                                return acc;
                            },
                            {}
                        );

                        const qNotice = noticeSearch.trim().toLowerCase();
                        const filteredAnnouncements = announcements.filter((a) => {
                            if (noticeCampusFilter !== "ALL") {
                                const matchesCampus = (a.targetAdmins || []).some(
                                    (ta: any) =>
                                        ta.campusName === noticeCampusFilter ||
                                        targetAdminsList.some(
                                            (x) =>
                                                x.userId === ta.id &&
                                                x.campusId === noticeCampusFilter
                                        )
                                );
                                if (!matchesCampus) return false;
                            }
                            if (qNotice) {
                                const hay = `${a.title || ""} ${a.content || ""} ${a.fileName || ""} ${(
                                    a.targetAdmins || []
                                )
                                    .map((t: any) => `${t.name} ${t.campusName}`)
                                    .join(" ")}`.toLowerCase();
                                if (!hay.includes(qNotice)) return false;
                            }
                            return true;
                        });

                        return (
                            <div className="space-y-6 text-xs pb-12">
                                <DirectorSectionHero
                                    badge="Executive Communications"
                                    badgeIcon={<Megaphone className="h-3.5 w-3.5" />}
                                    title="Executive Circulars & Announcements"
                                    subtitle="Broadcast official directives and attached policy documents directly to selected Campus Administrators across your institution."
                                    metaPills={
                                        <>
                                            <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                                Sent Circulars: {announcements.length}
                                            </span>
                                            <span className="px-3 py-1 rounded-xl bg-primary/5 dark:bg-sky-500/10 border border-primary/20 dark:border-sky-400/30 text-primary dark:text-sky-300">
                                                Admin Recipients: {targetAdminsList.length}
                                            </span>
                                        </>
                                    }
                                    actions={
                                        <button
                                            type="button"
                                            disabled={refreshing || !isOnline}
                                            onClick={() => {
                                                void loadBootstrap(true);
                                                void loadTargetAdmins();
                                            }}
                                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors disabled:opacity-50"
                                        >
                                            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Sync
                                        </button>
                                    }
                                />
                                <form
                                    onSubmit={(e) => void handleSendExecutiveBroadcast(e)}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4 shadow-sm"
                                >
                                    <h4 className="text-sm font-black flex items-center gap-2">
                                        <Megaphone className="w-4 h-4 text-primary" /> Dispatch Executive Circular
                                    </h4>
                                    <input
                                        required
                                        placeholder="Circular Headline"
                                        value={noticeTitle}
                                        onChange={(e) => setNoticeTitle(e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    />
                                    <textarea
                                        rows={3}
                                        placeholder="Circular directive or announcement details..."
                                        value={noticeBody}
                                        onChange={(e) => setNoticeBody(e.target.value)}
                                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />

                                    {/* Grouped Target Campus Administrators */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between flex-wrap gap-2">
                                            <span className="font-bold text-slate-600 dark:text-slate-300">
                                                Target Campus Administrators ({selectedAdminUserIds.length} selected)
                                            </span>
                                            <div className="flex gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedAdminUserIds(
                                                            targetAdminsList.map((a) => a.userId)
                                                        )
                                                    }
                                                    className="font-bold text-primary dark:text-primary-accent hover:underline"
                                                >
                                                    Select All
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedAdminUserIds([])}
                                                    className="font-bold text-slate-400 hover:underline"
                                                >
                                                    Clear
                                                </button>
                                            </div>
                                        </div>
                                        <div className="max-h-44 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                                            {targetAdminsList.length === 0 ? (
                                                <span className="text-slate-400">Loading administrators...</span>
                                            ) : (
                                                Object.entries(groupedRecipients).map(
                                                    ([campusName, adminsGroup]) => (
                                                        <div key={campusName} className="space-y-1">
                                                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                                                <Building2 className="w-3 h-3" /> {campusName}
                                                            </p>
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {adminsGroup.map((a) => {
                                                                    const checked =
                                                                        selectedAdminUserIds.includes(a.userId);
                                                                    return (
                                                                        <button
                                                                            key={a.userId}
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setSelectedAdminUserIds((prev) =>
                                                                                    checked
                                                                                        ? prev.filter(
                                                                                            (id) =>
                                                                                                id !== a.userId
                                                                                        )
                                                                                        : [...prev, a.userId]
                                                                                )
                                                                            }
                                                                            className={`px-2.5 py-1 rounded-lg border font-semibold ${checked
                                                                                ? "bg-primary text-white border-primary"
                                                                                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                                                                }`}
                                                                        >
                                                                            {a.name} ({a.roleTitle || "Admin"})
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    )
                                                )
                                            )}
                                        </div>
                                    </div>

                                    {/* 20 MB Drag & Drop Attachment Zone */}
                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setNoticeDragging(true);
                                        }}
                                        onDragLeave={() => setNoticeDragging(false)}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            setNoticeDragging(false);
                                            const f = e.dataTransfer?.files?.[0] || null;
                                            handlePickNoticeFile(f);
                                        }}
                                        className={`rounded-xl border-2 border-dashed p-3.5 transition-colors flex flex-wrap items-center justify-between gap-3 ${noticeDragging
                                            ? "border-primary bg-primary/5"
                                            : "border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40"
                                            }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
                                            {noticeFile ? (
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                                        {noticeFile.name} (
                                                        {Math.max(1, Math.round(noticeFile.size / 1024))} KB)
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setNoticeFile(null)}
                                                        className="p-1 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                                        title="Remove attachment"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <span className="text-slate-500">
                                                    Drag &amp; drop memo file here, or{" "}
                                                    <label className="font-bold text-primary cursor-pointer hover:underline">
                                                        browse files
                                                        <input
                                                            type="file"
                                                            className="hidden"
                                                            onChange={(e) =>
                                                                handlePickNoticeFile(
                                                                    e.target.files?.[0] || null
                                                                )
                                                            }
                                                        />
                                                    </label>{" "}
                                                    (Max 20 MB)
                                                </span>
                                            )}
                                        </div>
                                        <button
                                            type="submit"
                                            disabled={sendingNotice}
                                            className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                                        >
                                            {sendingNotice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                            <Upload className="w-3.5 h-3.5" /> Send Circular
                                        </button>
                                    </div>
                                </form>

                                {/* History Filter Toolbar */}
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
                                        Dispatched Circulars ({filteredAnnouncements.length})
                                    </h4>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <select
                                            value={noticeCampusFilter}
                                            onChange={(e) => setNoticeCampusFilter(e.target.value)}
                                            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24] font-semibold"
                                        >
                                            <option value="ALL">All Recipient Campuses</option>
                                            {campuses.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.campusName || c.name}
                                                </option>
                                            ))}
                                        </select>
                                        <div className="relative w-56">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                value={noticeSearch}
                                                onChange={(e) => setNoticeSearch(e.target.value)}
                                                placeholder="Search circulars or recipients..."
                                                className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    {filteredAnnouncements.map((a) => {
                                        const readSet = new Set<string>(a.readByAdminIds || []);
                                        const recipients: any[] = a.targetAdmins || [];
                                        return (
                                            <div
                                                key={a.id}
                                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3 shadow-sm"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div>
                                                        <h4 className="text-sm font-black">{a.title}</h4>
                                                        <p className="text-[11px] text-slate-500">
                                                            {a.senderName || "School Director"} •{" "}
                                                            {new Date(a.createdAt).toLocaleString()} • Read by{" "}
                                                            <strong>
                                                                {a.readByAdminIds?.length ?? 0} /{" "}
                                                                {a.targetAdminIds?.length ?? 0}
                                                            </strong>{" "}
                                                            admin(s)
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={deletingNoticeId === a.id}
                                                        onClick={() => setConfirmDeleteNotice(a)}
                                                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                                        title="Delete circular"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>

                                                {a.content && (
                                                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                                                        {a.content}
                                                    </p>
                                                )}

                                                {/* Per-Recipient Read / Unread Status Chips */}
                                                {recipients.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                                        {recipients.map((rec: any) => {
                                                            const isRead = readSet.has(rec.id);
                                                            return (
                                                                <span
                                                                    key={rec.id}
                                                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${isRead
                                                                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                                                        : "bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700"
                                                                        }`}
                                                                >
                                                                    <UserCheck className="w-2.5 h-2.5" />
                                                                    {rec.name} ({rec.campusName}) ·{" "}
                                                                    {isRead ? "Read" : "Pending"}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {(a.fileUrl || a.downloadUrl) && (
                                                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleOpenDocument(
                                                                    {
                                                                        title: a.title,
                                                                        filename:
                                                                            a.fileName || "circular-attachment",
                                                                        mimeType:
                                                                            a.mimeType ||
                                                                            "application/octet-stream",
                                                                    },
                                                                    () =>
                                                                        portalFetchBlob(
                                                                            PORTAL_ENDPOINTS.DIRECTOR_ANNOUNCEMENT_DOWNLOAD(
                                                                                a.id,
                                                                                true
                                                                            ),
                                                                            { token: session.token }
                                                                        )
                                                                )
                                                            }
                                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" /> Preview Attachment
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                armNextPreviewAutoSave();
                                                                handleOpenDocument(
                                                                    {
                                                                        title: a.title,
                                                                        filename:
                                                                            a.fileName || "circular-attachment",
                                                                        mimeType:
                                                                            a.mimeType ||
                                                                            "application/octet-stream",
                                                                    },
                                                                    () =>
                                                                        portalFetchBlob(
                                                                            PORTAL_ENDPOINTS.DIRECTOR_ANNOUNCEMENT_DOWNLOAD(
                                                                                a.id,
                                                                                false
                                                                            ),
                                                                            { token: session.token }
                                                                        )
                                                                );
                                                            }}
                                                            className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1"
                                                        >
                                                            <Download className="w-3.5 h-3.5" /> Download
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    {filteredAnnouncements.length === 0 && (
                                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-slate-400">
                                            <FileText className="w-6 h-6 mx-auto mb-2 opacity-40" />
                                            No executive circulars match your current filter.
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="notifications" activeTab={keepAliveTabKey} visitedIds={visitedIds}>
                        <InAppNotificationCenter
                            session={session}
                            onOpenDocument={handleOpenDocument}
                            onUnreadCountChanged={setNotifUnread}
                            onNavigateTarget={(tab) => setActiveTab(tab)}
                        />
                    </KeepAlivePanel>

                    {oversightSectionsList.map((sec) => (
                        <KeepAlivePanel key={sec} id={sec} activeTab={keepAliveTabKey} visitedIds={visitedIds}>
                            <DirectorOversightWorkspace
                                section={sec}
                                initialAnalyticsTab={
                                    sec === "analytics" ? resolvedAnalyticsTab || "students" : undefined
                                }
                                session={session}
                                data={data}
                                onReloadBootstrap={() => void loadBootstrap(true)}
                                onSchoolBrandingUpdated={onSchoolBrandingUpdated}
                                onOpenDocument={handleOpenDocument}
                                onNavigateTab={setActiveTab}
                                onToast={showToast}
                                onInspectCampus={(c) => setInspectCampus(c)}
                            />
                        </KeepAlivePanel>
                    ))}

                    <KeepAlivePanel id="lesson_notes" activeTab={keepAliveTabKey} visitedIds={visitedIds}>
                        <InAppLessonNoteStudio
                            session={session}
                            mode="oversight"
                            directorCampuses={data?.campuses || []}
                            isOnline={isOnline}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="subscription" activeTab={keepAliveTabKey} visitedIds={visitedIds}>
                        <InAppSubscriptionSection
                            session={session}
                            initialBillingSummary={data?.billingSummary || null}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>
                </div>
            )}

            {/* Confirm Toggle Campus Status Modal */}
            {confirmToggleCampus && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 text-xs">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 shadow-2xl space-y-4">
                        <h4 className="text-base font-black">
                            {confirmToggleCampus.status === "ACTIVE"
                                ? `Deactivate ${confirmToggleCampus.name}?`
                                : `Activate ${confirmToggleCampus.name}?`}
                        </h4>
                        <p className="text-slate-500">
                            {confirmToggleCampus.status === "ACTIVE"
                                ? "Deactivating a campus immediately restricts staff, student, and parent logins for that campus while preserving all data in read-only Director oversight."
                                : "Activating this campus restores full portal access for its staff, students, and parents."}
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmToggleCampus(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={togglingCampusId === confirmToggleCampus.id}
                                onClick={() => void handleToggleCampusStatus(confirmToggleCampus.id)}
                                className={`px-4 py-2 rounded-xl text-white font-bold inline-flex items-center gap-1.5 ${confirmToggleCampus.status === "ACTIVE"
                                    ? "bg-rose-600 hover:bg-rose-700"
                                    : "bg-emerald-600 hover:bg-emerald-700"
                                    }`}
                            >
                                {togglingCampusId === confirmToggleCampus.id && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirm Delete Announcement Modal */}
            {confirmDeleteNotice && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 text-xs">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 shadow-2xl space-y-4">
                        <h4 className="text-base font-black">Delete Executive Circular?</h4>
                        <p className="text-slate-500">
                            Permanently delete &ldquo;<strong>{confirmDeleteNotice.title}</strong>&rdquo; and any stored attachment? Campus Administrators will no longer see this circular.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmDeleteNotice(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deletingNoticeId === confirmDeleteNotice.id}
                                onClick={() => void handleDeleteCircular(confirmDeleteNotice.id)}
                                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5"
                            >
                                {deletingNoticeId === confirmDeleteNotice.id && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                Delete Circular
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <InAppDocumentViewer
                document={viewerDoc}
                onFetchBlob={viewerFetchFn}
                onClose={() => {
                    setViewerDoc(null);
                    setViewerFetchFn(undefined);
                }}
            />
        </UnifiedShellLayout>
    );
}
