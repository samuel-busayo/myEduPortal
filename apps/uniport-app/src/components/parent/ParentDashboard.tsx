import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    AlertTriangle,
    Award,
    BarChart3,
    Bell,
    BookOpenText,
    Building2,
    Camera,
    CheckCircle2,
    Clock,
    Cpu,
    CreditCard,
    Download,
    Eye,
    FileText,
    GraduationCap,
    Info,
    LayoutDashboard,
    Loader2,
    Lock,
    Plus,
    Receipt,
    Save,
    Search,
    ShieldCheck,
    Sparkles,
    TrendingUp,
    UserCheck,
    UserCog,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { withForegroundLoad } from "../../lib/loadingTracker";
import {
    filterAssessmentsByAcademicWindow,
    resolveDefaultAcademicWindow,
    summarizeParentAssessments,
} from "../../lib/cbtUtils";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { buildCsvBlob, prepareBlobDownload } from "../../lib/csvExport";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { persistPortalSnapshot, portalFetch, portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { subscribeVaultKey } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { NewMessagePopup } from "../NewMessagePopup";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { InAppStakeholderCurriculumView } from "../shared/InAppStakeholderCurriculumView";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";
import { PortalHeroHeader } from "../shared/PortalHeroHeader";
import { SectionSkeleton } from "../shared/SectionSkeleton";
import { KeepAlivePanel, useVisitedTabs } from "../shared/VisitedTabsKeepAlive";
import { subscribeUniPortNotifications } from "../../lib/uniportNotificationService";

interface ParentDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSchoolBrandingUpdated?: (school: any) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function ParentDashboard({
    session,
    isOnline,
    onSchoolBrandingUpdated,
    onSwitchAccount,
    onSignOut,
}: ParentDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [selectedChildId, setSelectedChildId] = useState<string>("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [notifUnread, setNotifUnread] = useState<number>(0);

    useEffect(() => {
        return subscribeUniPortNotifications((snap) => {
            if (snap.lastSyncedAt !== null) {
                setNotifUnread(snap.unreadCount);
            }
        });
    }, []);

    // Performance tab data
    const [perfData, setPerfData] = useState<any>(null);
    const [perfLoading, setPerfLoading] = useState(false);
    const [perfTermFilter, setPerfTermFilter] = useState("ALL");
    const [assessmentSessionFilter, setAssessmentSessionFilter] = useState("all");
    const [assessmentTermFilter, setAssessmentTermFilter] = useState("all");
    const assessmentWindowChildRef = useRef<string | null>(null);
    const [assessmentKindFilter, setAssessmentKindFilter] = useState<
        "ALL" | "TEST_EXAM" | "ASSIGNMENT"
    >("ALL");
    const [assessmentSearch, setAssessmentSearch] = useState("");

    // Reports filter state
    const [reportStatusFilter, setReportStatusFilter] = useState<"ALL" | "PUBLISHED" | "PENDING">("ALL");

    // Bills filter state
    const [billSearch, setBillSearch] = useState("");

    // Report Card inline preview modal + in-memory cache
    const [previewReport, setPreviewReport] = useState<any | null>(null);
    const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
    const reportPreviewCacheRef = useRef<Map<string, any>>(new Map());

    // Link Another Child modal
    const [showLinkModal, setShowLinkModal] = useState(false);
    const [admInput, setAdmInput] = useState("");
    const [lookupStudent, setLookupStudent] = useState<any | null>(null);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [linking, setLinking] = useState(false);

    // Startup announcement popup state
    const [popupDismissed, setPopupDismissed] = useState(false);

    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );

    // NDPA Section 31 Parental Consent state
    const [consentWards, setConsentWards] = useState<any[]>([]);
    const [consentLoading, setConsentLoading] = useState(false);
    const [consentSaving, setConsentSaving] = useState(false);
    const [consentDraft, setConsentDraft] = useState<{
        consentCoreProcessing: boolean;
        consentAcademicAnalytics: boolean;
        consentMediaPublicity: boolean;
        consentThirdPartyEdtech: boolean;
    }>({
        consentCoreProcessing: true,
        consentAcademicAnalytics: true,
        consentMediaPublicity: false,
        consentThirdPartyEdtech: false,
    });

    const scope = `parent:${session.user.id}`;

    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((p) => (p === msg ? null : p)), 4000);
    };

    const brandingCbRef = useRef(onSchoolBrandingUpdated);
    brandingCbRef.current = onSchoolBrandingUpdated;

    const loadBootstrap = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "bootstrap",
                ENDPOINTS.PARENT_BOOTSTRAP(),
                { token: session.token },
                (fresh) => {
                    setData(fresh);
                    if (fresh?.school && brandingCbRef.current) {
                        brandingCbRef.current(fresh.school);
                    }
                }
            );
            setData(res.data);
            if (res.data?.school && brandingCbRef.current) {
                brandingCbRef.current(res.data.school);
            }
            setSelectedChildId((prev) => prev || res.data?.children?.[0]?.id || "");
        } catch (err: any) {
            setError(err?.message || "Failed to load parent workspace");
        } finally {
            setLoading(false);
        }
    }, [scope, session.token]);

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    const { visitedIds } = useVisitedTabs(activeTab, scope);

    useEffect(() => {
        return subscribeVaultKey<any>(scope, "bootstrap", (entry) => {
            if (entry?.data) {
                setData(entry.data);
                if (entry.data?.school && brandingCbRef.current) {
                    brandingCbRef.current(entry.data.school);
                }
            }
        });
    }, [scope]);

    const children: any[] = data?.children || [];
    const activeChild = children.find((c) => c.id === selectedChildId) || children[0] || null;
    const messages: any[] = data?.messages || [];
    const latestUnread = messages.find((m) => !m.isRead) || null;
    const childReportsAll = useMemo<any[]>(
        () => activeChild?.allReportStatuses || activeChild?.reportStatuses || [],
        [activeChild?.allReportStatuses, activeChild?.reportStatuses]
    );
    const filteredChildReports = useMemo(() => {
        return childReportsAll.filter((r) => {
            const isPub = Boolean(r.isPublished);
            if (reportStatusFilter === "PUBLISHED" && !isPub) return false;
            if (reportStatusFilter === "PENDING" && isPub) return false;
            return true;
        });
    }, [childReportsAll, reportStatusFilter]);

    const filteredPerfGroups = useMemo(() => {
        const groups: any[] = perfData?.termGroups || [];
        if (perfTermFilter === "ALL") return groups;
        return groups.filter((g) => g.key === perfTermFilter);
    }, [perfData?.termGroups, perfTermFilter]);

    const assessmentSessions: any[] = useMemo(
        () => perfData?.assessmentAnalytics?.sessions || [],
        [perfData?.assessmentAnalytics?.sessions]
    );
    const assessmentWindow = useMemo(
        () => resolveDefaultAcademicWindow(assessmentSessions),
        [assessmentSessions]
    );
    const availableAssessmentTerms = useMemo(
        () =>
            assessmentSessionFilter === "all"
                ? assessmentWindow.allTerms
                : assessmentWindow.allTerms.filter((t) => t.sessionId === assessmentSessionFilter),
        [assessmentWindow.allTerms, assessmentSessionFilter]
    );

    useEffect(() => {
        if (activeChild?.id && assessmentSessions.length > 0 && assessmentWindowChildRef.current !== activeChild.id) {
            setAssessmentSessionFilter(assessmentWindow.defaultSessionId);
            setAssessmentTermFilter(assessmentWindow.defaultTermId);
            assessmentWindowChildRef.current = activeChild.id;
        }
    }, [activeChild?.id, assessmentSessions.length, assessmentWindow.defaultSessionId, assessmentWindow.defaultTermId]);

    const termScopedParentAssessments = useMemo(() => {
        const list: any[] = perfData?.assessmentAnalytics?.assessments || [];
        return filterAssessmentsByAcademicWindow(
            list.map((a) => ({ ...a, status: a.examStatus })),
            {
                sessions: assessmentSessions,
                terms: assessmentWindow.allTerms,
                selectedSessionId: assessmentSessionFilter,
                selectedTermId: assessmentTermFilter,
                activeTermId: assessmentWindow.activeTermId,
            }
        );
    }, [
        perfData?.assessmentAnalytics?.assessments,
        assessmentSessions,
        assessmentWindow.allTerms,
        assessmentWindow.activeTermId,
        assessmentSessionFilter,
        assessmentTermFilter,
    ]);

    const parentAssessmentComputed = useMemo(
        () => summarizeParentAssessments(termScopedParentAssessments),
        [termScopedParentAssessments]
    );

    const filteredAssessments = useMemo(() => {
        const q = assessmentSearch.trim().toLowerCase();
        return termScopedParentAssessments.filter((item) => {
            if (assessmentKindFilter === "TEST_EXAM" && item.isAssignment) return false;
            if (assessmentKindFilter === "ASSIGNMENT" && !item.isAssignment) return false;
            if (!q) return true;
            const hay = `${item.title || ""} ${item.subjectName || ""} ${item.category || ""}`.toLowerCase();
            return hay.includes(q);
        });
    }, [assessmentKindFilter, assessmentSearch, termScopedParentAssessments]);

    const activeChildBills: any[] = activeChild?.bills || [];
    const filteredBills = useMemo(() => {
        const q = billSearch.trim().toLowerCase();
        if (!q) return activeChildBills;
        return activeChildBills.filter(
            (b) =>
                (b.title || "").toLowerCase().includes(q) ||
                (b.term?.name || "").toLowerCase().includes(q) ||
                (b.session?.name || "").toLowerCase().includes(q)
        );
    }, [activeChildBills, billSearch]);
    const totalBillsAmount = useMemo(
        () => filteredBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0),
        [filteredBills]
    );

    const loadPerformance = useCallback(
        async (childId: string) => {
            if (!childId) return;
            setPerfLoading(true);
            try {
                const res = await portalFetchWithVault<any>(
                    scope,
                    `perf:${childId}`,
                    PORTAL_ENDPOINTS.PARENT_PERFORMANCE(childId),
                    { token: session.token },
                    (fresh) => setPerfData(fresh)
                );
                setPerfData(res.data);
            } catch {
                // Use cached if available
            } finally {
                setPerfLoading(false);
            }
        },
        [scope, session.token]
    );

    useEffect(() => {
        if (activeChild?.id && (activeTab === "performance" || activeTab === "overview")) {
            void loadPerformance(activeChild.id);
        }
    }, [activeChild?.id, activeTab, loadPerformance]);

    useEffect(() => {
        if (!activeChild?.id) return;
        return subscribeVaultKey<any>(scope, `perf:${activeChild.id}`, (entry) => {
            if (entry?.data) setPerfData(entry.data);
        });
    }, [activeChild?.id, scope]);

    const loadConsents = useCallback(async () => {
        setConsentLoading(true);
        try {
            const { data: resData } = await portalFetchWithVault<any>(
                scope,
                "parent-consents",
                PORTAL_ENDPOINTS.PARENT_CONSENTS(),
                { token: session.token },
                (fresh) => {
                    setConsentWards(fresh?.wards || []);
                }
            );
            setConsentWards(resData?.wards || []);
        } catch (err: any) {
            showToast(err?.message || "Failed to load parental privacy preferences.");
        } finally {
            setConsentLoading(false);
        }
    }, [scope, session.token]);

    useEffect(() => {
        if (activeTab === "consents") {
            void loadConsents();
        }
    }, [activeTab, loadConsents]);

    useEffect(() => {
        return subscribeVaultKey<any>(scope, "parent-consents", (entry) => {
            if (entry?.data?.wards) setConsentWards(entry.data.wards);
        });
    }, [scope]);

    const activeConsentWard = useMemo(
        () =>
            consentWards.find((w: any) => w.studentId === activeChild?.id) ||
            consentWards[0] ||
            null,
        [activeChild?.id, consentWards]
    );

    useEffect(() => {
        if (!activeConsentWard) return;
        setConsentDraft({
            consentCoreProcessing: Boolean(activeConsentWard.consentCoreProcessing),
            consentAcademicAnalytics: Boolean(activeConsentWard.consentAcademicAnalytics),
            consentMediaPublicity: Boolean(activeConsentWard.consentMediaPublicity),
            consentThirdPartyEdtech: Boolean(activeConsentWard.consentThirdPartyEdtech),
        });
    }, [
        activeConsentWard?.studentId,
        activeConsentWard?.consentUpdatedAt,
        activeConsentWard?.consentCoreProcessing,
        activeConsentWard?.consentAcademicAnalytics,
        activeConsentWard?.consentMediaPublicity,
        activeConsentWard?.consentThirdPartyEdtech,
    ]);

    const handleSaveConsents = async () => {
        if (!activeConsentWard) return;
        if (!isOnline) {
            showToast("Connect to the internet to record NDPA Section 31 consent updates.");
            return;
        }
        setConsentSaving(true);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.PARENT_CONSENTS(), {
                method: "POST",
                token: session.token,
                campusId: activeConsentWard.schoolId,
                body: JSON.stringify({
                    studentId: activeConsentWard.studentId,
                    campusId: activeConsentWard.schoolId,
                    ...consentDraft,
                }),
            });
            setConsentWards((prev) => {
                const updated = prev.map((w: any) =>
                    w.studentId === activeConsentWard.studentId
                        ? {
                              ...w,
                              consentCoreProcessing: res.consent.consentCoreProcessing,
                              consentAcademicAnalytics: res.consent.consentAcademicAnalytics,
                              consentMediaPublicity: res.consent.consentMediaPublicity,
                              consentThirdPartyEdtech: res.consent.consentThirdPartyEdtech,
                              consentUpdatedAt:
                                  res.consent.consentUpdatedAt || new Date().toISOString(),
                              consentMethod: res.consent.consentMethod || "PARENT_PORTAL",
                              history: [res.event, ...(w.history || [])].slice(0, 15),
                          }
                        : w
                );
                void persistPortalSnapshot(scope, "parent-consents", { wards: updated });
                return updated;
            });
            showToast(`NDPA Section 31 preferences saved for ${activeConsentWard.fullName}.`);
        } catch (err: any) {
            showToast(err?.message || "Failed to update privacy preferences.");
        } finally {
            setConsentSaving(false);
        }
    };

    const handleMarkRead = async (messageId?: string) => {
        setData((prev: any) => {
            if (!prev) return prev;
            const next = {
                ...prev,
                unreadCount: messageId ? Math.max(0, (prev.unreadCount || 1) - 1) : 0,
                messages: (prev.messages || []).map((m: any) =>
                    !messageId || m.id === messageId ? { ...m, isRead: true } : m
                ),
            };
            void persistPortalSnapshot(scope, "bootstrap", next);
            return next;
        });

        await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: activeChild?.schoolId || session.activeCampusId,
            action: "PARENT_MESSAGE_READ",
            label: messageId ? "Mark parent message read" : "Mark all parent messages read",
            payload: messageId ? { messageId } : { markAll: true },
            token: session.token,
            snapshotPatches: [{ scope, key: "bootstrap" }],
        });
    };

    const handlePreviewInlineReport = async (child: any, report: any) => {
        const termId = report.termId || report.term?.id;
        const sessionId = report.sessionId || report.session?.id;
        const cacheKey = `${child.id}:${sessionId}:${termId}`;
        const cached = reportPreviewCacheRef.current.get(cacheKey);
        if (cached) {
            setPreviewReport(cached);
            return;
        }
        const rowKey = report.id || `${sessionId}:${termId}`;
        setLoadingPreviewId(rowKey);
        try {
            await withForegroundLoad("Loading report card...", async () => {
                const compiledRes = await portalFetchWithVault<any>(
                    scope,
                    `child-report:${child.id}:${sessionId}:${termId}`,
                    ENDPOINTS.STUDENT_REPORT_DETAILS(child.id, termId, sessionId, child.schoolId),
                    { token: session.token, campusId: child.schoolId },
                    (fresh) => {
                        reportPreviewCacheRef.current.set(cacheKey, fresh);
                    }
                );
                reportPreviewCacheRef.current.set(cacheKey, compiledRes.data);
                setPreviewReport(compiledRes.data);
            });
        } catch (err: any) {
            showToast(err?.message || "Failed to load report card details.");
        } finally {
            setLoadingPreviewId(null);
        }
    };

    // Background pre-warm the top 2 published reports when Parent opens the Reports tab
    useEffect(() => {
        if (activeTab !== "reports" || !activeChild?.id) return;
        const topPublished = childReportsAll.filter((r) => Boolean(r.isPublished)).slice(0, 2);
        topPublished.forEach((rep) => {
            const termId = rep.termId || rep.term?.id;
            const sessionId = rep.sessionId || rep.session?.id;
            if (!termId || !sessionId) return;
            const cacheKey = `${activeChild.id}:${sessionId}:${termId}`;
            if (reportPreviewCacheRef.current.has(cacheKey)) return;
            void portalFetchWithVault<any>(
                scope,
                `child-report:${activeChild.id}:${sessionId}:${termId}`,
                ENDPOINTS.STUDENT_REPORT_DETAILS(activeChild.id, termId, sessionId, activeChild.schoolId),
                { token: session.token, campusId: activeChild.schoolId }
            )
                .then((res) => {
                    if (res?.data) reportPreviewCacheRef.current.set(cacheKey, res.data);
                })
                .catch(() => { });
        });
    }, [activeTab, activeChild?.id, activeChild?.schoolId, childReportsAll, scope, session.token]);

    const handleOpenBillPdf = (bill: any, autoDownload = false) => {
        if (autoDownload) armNextPreviewAutoSave();
        const childFull = activeChild ? `${activeChild.firstName} ${activeChild.lastName}` : undefined;
        setViewerFetchFn(() => () =>
            portalFetchBlob(PORTAL_ENDPOINTS.EXPORT_BILL_PDF(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({ billId: bill.id, studentName: childFull }),
            })
        );
        setViewerDoc({
            title: bill.title,
            subtitle: `${bill.class?.name || ""} • ${bill.term?.name || ""} ${bill.session?.name || ""}`,
            filename: `${(bill.title || "School_Bill").replace(/\s+/g, "_")}.pdf`,
            mimeType: "application/pdf",
        });
    };

    const handleLookupChild = async () => {
        if (!admInput.trim()) return;
        setLookupError(null);
        setLookupStudent(null);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.PARENT_LINK_CHILD(admInput.trim()), {
                token: session.token,
            });
            setLookupStudent(res?.student || null);
        } catch (err: any) {
            setLookupError(err?.message || "Student not found.");
        }
    };

    const handleLinkChild = async () => {
        if (!admInput.trim()) return;
        setLinking(true);
        setLookupError(null);
        try {
            await portalFetch(PORTAL_ENDPOINTS.PARENT_LINK_CHILD(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({ admissionNumber: admInput.trim() }),
            });
            setShowLinkModal(false);
            setAdmInput("");
            setLookupStudent(null);
            showToast("Child successfully linked to your Parent account.");
            void loadBootstrap();
        } catch (err: any) {
            setLookupError(err?.message || "Failed to link child.");
        } finally {
            setLinking(false);
        }
    };

    // Identical menu grouping and labels to Web Portal (`apps/web/components/sidebar.tsx` NAV_ITEMS.parent)
    const navItems: ShellNavItem[] = [
        {
            id: "overview",
            label: "Dashboard",
            icon: <LayoutDashboard className="w-4 h-4" />,
            badge: children.length || undefined,
        },
        {
            id: "child_progress",
            label: "Child Progress",
            icon: <BarChart3 className="w-4 h-4" />,
            children: [
                { id: "performance", label: "Performance" },
                { id: "curriculum", label: "Curriculum & Syllabus" },
                { id: "reports", label: "Report Sheets", badge: activeChild?.reportStatuses?.length || 0 },
                { id: "enotes", label: "E-Notes" },
            ],
        },
        {
            id: "bills",
            label: "School Bills",
            icon: <Receipt className="w-4 h-4" />,
            badge: activeChild?.bills?.length || 0,
        },
        {
            id: "notifications",
            label: "Notifications",
            icon: <Bell className="w-4 h-4" />,
            badge: notifUnread || data?.unreadCount || 0,
        },
        {
            id: "consents",
            label: "Privacy & Consents",
            icon: <ShieldCheck className="w-4 h-4" />,
        },
    ];

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            unreadNotificationsCount={notifUnread || data?.unreadCount || 0}
            onOpenNotifications={() => setActiveTab("notifications")}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    {toastMsg}
                </div>
            )}

            {loading && !data ? (
                <SectionSkeleton variant="overview" label="Loading Parent Portal" />
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {/* Global Child Switcher */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                            {children.map((c) => {
                                const selected = activeChild?.id === c.id;
                                return (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => setSelectedChildId(c.id)}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${selected
                                            ? "bg-primary text-primary-foreground border-primary dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/50"
                                            : "bg-white dark:bg-[#0b1224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                                            }`}
                                    >
                                        {c.firstName} {c.lastName} • {c.class?.name} {c.classArm?.name || ""}
                                        {c.campusName || c.school?.campusName
                                            ? ` • ${c.campusName || c.school?.campusName}`
                                            : ""}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowLinkModal(true)}
                            className="px-3.5 py-2 rounded-xl border border-primary/30 text-primary dark:text-primary-accent dark:border-primary/40 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-3.5 h-3.5" /> Link Child
                        </button>
                    </div>

                    <KeepAlivePanel id="overview" activeTab={activeTab} visitedIds={visitedIds}>
                        <div className="space-y-6">
                            {/* Web-Parity Family Portal Hero */}
                            <PortalHeroHeader
                                badge="Family Portal"
                                badgeIcon={<GraduationCap className="w-3.5 h-3.5" />}
                                title="Parent Hub"
                                subtitle="Manage and monitor your children's academic activities, report cards, e-notes, and school bills."
                                metaPills={
                                    <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5">
                                        <UserCheck className="w-3.5 h-3.5 text-primary dark:text-sky-300" />
                                        Registered Children: {children.length}
                                    </span>
                                }
                                actions={
                                    children.length > 0 ? (
                                        <button
                                            type="button"
                                            onClick={() => setShowLinkModal(true)}
                                            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95"
                                        >
                                            <Plus className="w-3.5 h-3.5" /> Link Another Child
                                        </button>
                                    ) : undefined
                                }
                            />

                            {children.length === 0 ? (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-8 text-center space-y-3 max-w-lg mx-auto shadow-sm">
                                    <div className="h-16 w-16 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center mx-auto">
                                        <GraduationCap className="w-8 h-8 text-amber-600 dark:text-amber-300" />
                                    </div>
                                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                                        No Connected Child Profiles
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Link your ward using their official school Admission Number to view report cards, grades, and bills.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setShowLinkModal(true)}
                                        className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Link Child Profile Now
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <h3 className="text-sm font-black flex items-center gap-2 text-slate-800 dark:text-slate-100">
                                        <UserCheck className="w-4 h-4 text-primary dark:text-sky-300" /> Registered Children ({children.length})
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {children.map((child) => {
                                            const isSelected = activeChild?.id === child.id;
                                            const resolvedTeacher =
                                                child.classTeacherName ||
                                                child.classTeacher?.name ||
                                                (isSelected ? perfData?.classTeacher?.name : null) ||
                                                "Not assigned yet";

                                            return (
                                                <div
                                                    key={child.id}
                                                    onClick={() => setSelectedChildId(child.id)}
                                                    className={`rounded-2xl border bg-white dark:bg-[#0b1224] overflow-hidden transition cursor-pointer shadow-sm ${isSelected
                                                        ? "border-primary ring-2 ring-primary/15 dark:border-sky-400/60 dark:ring-sky-400/20"
                                                        : "border-slate-200 dark:border-slate-800 hover:border-primary/40"
                                                        }`}
                                                >
                                                    <div className="bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-3">
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:bg-sky-500/15 dark:text-sky-300 flex items-center justify-center font-black overflow-hidden shrink-0 border border-primary/20 dark:border-sky-400/30">
                                                                {child.passportPhoto ? (
                                                                    <img
                                                                        src={resolvePortalAssetUrl(child.passportPhoto) || child.passportPhoto}
                                                                        alt={child.firstName}
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                ) : (
                                                                    `${child.firstName?.[0] || ""}${child.lastName?.[0] || ""}`
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h4 className="text-base font-black truncate text-slate-900 dark:text-white">
                                                                    {child.firstName} {child.lastName}
                                                                </h4>
                                                                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                                                    Admission: {child.admissionNumber}
                                                                </p>
                                                                {(child.campusName || child.school?.campusName || child.school?.name) && (
                                                                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                                        <Building2 className="w-2.5 h-2.5" />
                                                                        {child.campusName || child.school?.campusName || child.school?.name}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {isSelected && (
                                                            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 dark:bg-sky-500/20 text-primary dark:text-sky-300 text-[10px] font-bold uppercase shrink-0">
                                                                Active
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="p-5 space-y-4">
                                                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                                                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                                    Active Class
                                                                </span>
                                                                <strong className="text-slate-900 dark:text-white">
                                                                    {child.class?.name} {child.classArm?.name || ""}
                                                                </strong>
                                                            </div>
                                                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                                    Gender
                                                                </span>
                                                                <strong className="capitalize text-slate-900 dark:text-white">
                                                                    {String(child.gender || "-").toLowerCase()}
                                                                </strong>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                                                            <UserCog className="w-4 h-4 text-primary dark:text-sky-300 shrink-0" />
                                                            <div className="min-w-0">
                                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                                    Class Teacher
                                                                </span>
                                                                <strong className="text-slate-900 dark:text-slate-100 truncate block">
                                                                    {resolvedTeacher}
                                                                </strong>
                                                            </div>
                                                        </div>

                                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedChildId(child.id);
                                                                    setActiveTab("enotes");
                                                                }}
                                                                className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                                                            >
                                                                <BookOpenText className="w-3.5 h-3.5" /> E-Notes
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedChildId(child.id);
                                                                    setActiveTab("performance");
                                                                }}
                                                                className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                                                            >
                                                                <BarChart3 className="w-3.5 h-3.5" /> Performance
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedChildId(child.id);
                                                                    setActiveTab("reports");
                                                                }}
                                                                className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                                                            >
                                                                <Award className="w-3.5 h-3.5" /> Report Sheet
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedChildId(child.id);
                                                                    setActiveTab("bills");
                                                                }}
                                                                className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                                                            >
                                                                <CreditCard className="w-3.5 h-3.5" /> Bills
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedChildId(child.id);
                                                                    setActiveTab("consents");
                                                                }}
                                                                className="col-span-2 sm:col-span-4 py-2 px-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 font-bold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200"
                                                            >
                                                                <ShieldCheck className="w-3.5 h-3.5" /> Privacy &amp; NDPA Consents
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </KeepAlivePanel>

                    <KeepAlivePanel id="performance" activeTab={activeTab} visitedIds={visitedIds}>
                        {activeChild && (() => {
                        const analytics = perfData?.assessmentAnalytics;
                        const allAssessmentsCount = analytics?.assessments?.length || 0;
                        const summary = parentAssessmentComputed.summary;
                        const insights: any[] = parentAssessmentComputed.insights || [];
                        const subjectBreakdown: any[] = parentAssessmentComputed.subjectBreakdown || [];
                        const hasTermScores = Boolean(perfData?.termGroups?.length);
                        const hasAssessments = allAssessmentsCount > 0;
                        const avgDelta =
                            summary?.overallWardAvgPct !== null &&
                                summary?.overallWardAvgPct !== undefined &&
                                summary?.overallClassAvgPct !== null &&
                                summary?.overallClassAvgPct !== undefined
                                ? parseFloat((summary.overallWardAvgPct - summary.overallClassAvgPct).toFixed(1))
                                : null;

                        const renderAssessmentStatusBadge = (item: any) => {
                            switch (item.attemptStatus) {
                                case "GRADED":
                                    return (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold uppercase">
                                            Graded
                                        </span>
                                    );
                                case "PENDING_GRADING":
                                    return (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-[10px] font-bold uppercase">
                                            Pending Grading
                                        </span>
                                    );
                                case "IN_PROGRESS":
                                    return (
                                        <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[10px] font-bold uppercase">
                                            In Progress
                                        </span>
                                    );
                                case "REJECTED":
                                    return (
                                        <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold uppercase">
                                            Retake Required
                                        </span>
                                    );
                                case "MISSED":
                                    return (
                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase">
                                            Missed Window
                                        </span>
                                    );
                                default:
                                    return (
                                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold uppercase">
                                            Scheduled
                                        </span>
                                    );
                            }
                        };

                        return (
                            <div className="space-y-5">
                                {perfLoading && !perfData ? (
                                    <SectionSkeleton variant="analytics" label="Loading Performance & Analytics" />
                                ) : (
                                    <>
                                        {/* Header */}
                                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div>
                                                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                                                    <TrendingUp className="w-4 h-4 text-primary dark:text-sky-300" />
                                                    {activeChild.firstName} {activeChild.lastName} — Performance &amp; Assessment Analytics
                                                </h3>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                    Tests, exams, assignments benchmarks, and termly CA/Exam marks
                                                    {activeChild.campusName ? ` · ${activeChild.campusName}` : ""}.
                                                </p>
                                            </div>
                                            {hasTermScores && (
                                                <select
                                                    value={perfTermFilter}
                                                    onChange={(e) => setPerfTermFilter(e.target.value)}
                                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                                >
                                                    <option value="ALL">All Terms ({perfData.termGroups.length})</option>
                                                    {perfData.termGroups.map((g: any) => (
                                                        <option key={g.key} value={g.key}>
                                                            {g.termName} • {g.sessionName}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>

                                        {/* Assessments Analytics & Insights */}
                                        {hasAssessments && (
                                            <div className="space-y-4">
                                                {assessmentSessions.length > 0 && (
                                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                        <span className="font-bold text-slate-600 dark:text-slate-300">
                                                            Assessment Period Filter
                                                        </span>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <select
                                                                value={assessmentSessionFilter}
                                                                onChange={(e) => {
                                                                    setAssessmentSessionFilter(e.target.value);
                                                                    setAssessmentTermFilter("all");
                                                                }}
                                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                                            >
                                                                <option value="all">All Sessions</option>
                                                                {assessmentSessions.map((s) => (
                                                                    <option key={s.id} value={s.id}>
                                                                        {s.name}{s.isActive ? " (Active)" : ""}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <select
                                                                value={assessmentTermFilter}
                                                                onChange={(e) => setAssessmentTermFilter(e.target.value)}
                                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                                            >
                                                                <option value="all">All Terms</option>
                                                                {availableAssessmentTerms.map((t) => (
                                                                    <option key={t.id} value={t.id}>
                                                                        {t.name}{t.isActive ? " (Active)" : ""}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                )}
                                                {/* 4-Card KPI Strip */}
                                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary dark:border-t-sky-400 bg-white dark:bg-[#0b1224] p-4">
                                                        <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                                                            Assessments Avg
                                                        </p>
                                                        <p className="text-2xl font-black text-primary dark:text-sky-300 mt-1 tabular-nums">
                                                            {summary.overallWardAvgPct !== null ? `${summary.overallWardAvgPct}%` : "—"}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                            {avgDelta !== null
                                                                ? `${avgDelta >= 0 ? "+" : ""}${avgDelta}% vs class mean`
                                                                : `${summary.gradedCount} graded paper(s)`}
                                                        </p>
                                                    </div>

                                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 bg-white dark:bg-[#0b1224] p-4">
                                                        <p className="text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                                                            Class Benchmark
                                                        </p>
                                                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                                                            {summary.overallClassAvgPct !== null ? `${summary.overallClassAvgPct}%` : "—"}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                            Tests: {summary.testsExamsAvgPct !== null ? `${summary.testsExamsAvgPct}%` : "—"} • Assign:{" "}
                                                            {summary.assignmentsAvgPct !== null ? `${summary.assignmentsAvgPct}%` : "—"}
                                                        </p>
                                                    </div>

                                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 bg-white dark:bg-[#0b1224] p-4">
                                                        <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                                                            Participation
                                                        </p>
                                                        <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
                                                            {summary.attemptedCount} / {summary.totalAssessments}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                            {summary.aboveAverageCount} at/above class avg
                                                        </p>
                                                    </div>

                                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 bg-white dark:bg-[#0b1224] p-4">
                                                        <p className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                                                            Pending / Missed
                                                        </p>
                                                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                                                            {summary.pendingGradingCount}{" "}
                                                            <span className="text-xs font-bold text-slate-400">
                                                                ({summary.missedCount} missed)
                                                            </span>
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                            Awaiting manual grading
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Insights + Subject Mastery */}
                                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 space-y-3">
                                                        <h4 className="font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                                                            <Sparkles className="w-4 h-4 text-amber-500" /> Key Learning Insights
                                                        </h4>
                                                        {insights.length === 0 ? (
                                                            <p className="text-slate-400 py-4 text-center">
                                                                Insights will appear once assessments are graded.
                                                            </p>
                                                        ) : (
                                                            <div className="space-y-2">
                                                                {insights.map((ins, idx) => {
                                                                    const toneCls =
                                                                        ins.tone === "positive"
                                                                            ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                                                                            : ins.tone === "warning"
                                                                                ? "bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                                                                                : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200";
                                                                    const IconComp =
                                                                        ins.tone === "positive"
                                                                            ? CheckCircle2
                                                                            : ins.tone === "warning"
                                                                                ? AlertTriangle
                                                                                : Info;
                                                                    return (
                                                                        <div
                                                                            key={idx}
                                                                            className={`rounded-xl border p-3 flex items-start gap-2 ${toneCls}`}
                                                                        >
                                                                            <IconComp className="w-4 h-4 shrink-0 mt-0.5" />
                                                                            <div>
                                                                                <p className="font-black">{ins.title}</p>
                                                                                <p className="opacity-90 mt-0.5 leading-relaxed">{ins.detail}</p>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 space-y-3">
                                                        <h4 className="font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                                                            <Award className="w-4 h-4 text-primary dark:text-sky-300" /> Subject Assessment Mastery
                                                        </h4>
                                                        <div className="space-y-2.5">
                                                            {subjectBreakdown.map((sub) => (
                                                                <div key={sub.subjectId} className="space-y-1">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                                                                            {sub.subjectName}
                                                                        </span>
                                                                        <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                                                            {sub.wardAveragePct !== null ? `${sub.wardAveragePct}%` : "Pending"}
                                                                            {sub.classAveragePct !== null && (
                                                                                <span className="text-slate-400 font-normal">
                                                                                    {" "}
                                                                                    • Class {sub.classAveragePct}%
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                    </div>
                                                                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                                                        <div
                                                                            className="h-full rounded-full bg-primary dark:bg-sky-400"
                                                                            style={{
                                                                                width: `${Math.min(100, Math.max(0, sub.wardAveragePct ?? 0))}%`,
                                                                            }}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Per-Assessment Breakdown */}
                                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] overflow-hidden text-xs">
                                                    <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                                                        <div>
                                                            <h4 className="text-sm font-black text-slate-900 dark:text-white">
                                                                Tests, Exams &amp; Assignments ({filteredAssessments.length})
                                                            </h4>
                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                                Individual assessment score, class average, and cohort rank.
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <input
                                                                value={assessmentSearch}
                                                                onChange={(e) => setAssessmentSearch(e.target.value)}
                                                                placeholder="Search assessment..."
                                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                                            />
                                                            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
                                                                {(
                                                                    [
                                                                        { id: "ALL", label: "All" },
                                                                        { id: "TEST_EXAM", label: "Tests & Exams" },
                                                                        { id: "ASSIGNMENT", label: "Assignments" },
                                                                    ] as const
                                                                ).map((tab) => (
                                                                    <button
                                                                        key={tab.id}
                                                                        type="button"
                                                                        onClick={() => setAssessmentKindFilter(tab.id)}
                                                                        className={`px-2.5 py-1 rounded-lg font-bold ${assessmentKindFilter === tab.id
                                                                                ? "bg-primary text-primary-foreground"
                                                                                : "text-slate-600 dark:text-slate-300"
                                                                            }`}
                                                                    >
                                                                        {tab.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="hidden md:block overflow-x-auto">
                                                        <table className="w-full text-left">
                                                            <thead className="bg-slate-50/70 dark:bg-slate-900/70 text-[10px] uppercase text-slate-500 dark:text-slate-400">
                                                                <tr>
                                                                    <th className="p-3">Assessment</th>
                                                                    <th className="p-3 text-center">Format</th>
                                                                    <th className="p-3 text-center">Status</th>
                                                                    <th className="p-3 text-center">Ward Score</th>
                                                                    <th className="p-3 text-center">Class Benchmark</th>
                                                                    <th className="p-3 text-right">Rank &amp; Time</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                                {filteredAssessments.map((item) => (
                                                                    <tr key={item.examId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                                                        <td className="p-3">
                                                                            <p className="font-bold text-slate-900 dark:text-white">{item.title}</p>
                                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.subjectName}</p>
                                                                        </td>
                                                                        <td className="p-3 text-center">
                                                                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-[10px] uppercase">
                                                                                {item.isAssignment ? `Assign • ${item.category}` : item.category}
                                                                            </span>
                                                                        </td>
                                                                        <td className="p-3 text-center">{renderAssessmentStatusBadge(item)}</td>
                                                                        <td className="p-3 text-center">
                                                                            {item.attemptStatus === "GRADED" && item.wardScore !== null ? (
                                                                                <div>
                                                                                    <span className="font-black text-slate-900 dark:text-white">
                                                                                        {item.wardScore}/{item.totalScore}
                                                                                    </span>
                                                                                    <span className="block text-[11px] font-bold text-primary dark:text-sky-300">
                                                                                        {item.wardPercentage}% ({item.wardGrade})
                                                                                    </span>
                                                                                </div>
                                                                            ) : item.attemptStatus === "PENDING_GRADING" ? (
                                                                                <span className="font-bold text-amber-600 dark:text-amber-300">
                                                                                    Awaiting Grading
                                                                                </span>
                                                                            ) : (
                                                                                <span className="text-slate-400">—</span>
                                                                            )}
                                                                        </td>
                                                                        <td className="p-3 text-center">
                                                                            {item.cohortSize > 0 ? (
                                                                                <div>
                                                                                    <span className="font-bold">Avg: {item.classAveragePct}%</span>
                                                                                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                                                                        High: {item.classHighestPct}% ({item.cohortSize})
                                                                                    </span>
                                                                                </div>
                                                                            ) : (
                                                                                <span className="text-slate-400">No peer data</span>
                                                                            )}
                                                                        </td>
                                                                        <td className="p-3 text-right">
                                                                            <p className="font-bold">
                                                                                {item.wardRank ? `#${item.wardRank} / ${item.cohortSize}` : "—"}
                                                                            </p>
                                                                            {item.durationMinutes && (
                                                                                <p className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                                                                                    <Clock className="w-3 h-3" /> {item.durationMinutes}m
                                                                                </p>
                                                                            )}
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>

                                                    <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                                                        {filteredAssessments.map((item) => (
                                                            <div key={item.examId} className="p-3.5 space-y-2">
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div>
                                                                        <p className="font-black text-slate-900 dark:text-white">{item.title}</p>
                                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                                            {item.subjectName} • {item.isAssignment ? `Assign (${item.category})` : item.category}
                                                                        </p>
                                                                    </div>
                                                                    {renderAssessmentStatusBadge(item)}
                                                                </div>
                                                                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-slate-900 p-2">
                                                                    <div>
                                                                        <span className="text-[10px] uppercase text-slate-400 block">Ward</span>
                                                                        <strong>
                                                                            {item.attemptStatus === "GRADED" && item.wardScore !== null
                                                                                ? `${item.wardScore}/${item.totalScore} (${item.wardPercentage}%)`
                                                                                : item.attemptStatus === "PENDING_GRADING"
                                                                                    ? "Pending"
                                                                                    : "—"}
                                                                        </strong>
                                                                    </div>
                                                                    <div>
                                                                        <span className="text-[10px] uppercase text-slate-400 block">Class Avg</span>
                                                                        <strong>{item.classAveragePct !== null ? `${item.classAveragePct}%` : "—"}</strong>
                                                                    </div>
                                                                    <div>
                                                                        <span className="text-[10px] uppercase text-slate-400 block">Rank</span>
                                                                        <strong>{item.wardRank ? `#${item.wardRank}/${item.cohortSize}` : "—"}</strong>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Termly CA & Exam Ledger */}
                                        {!hasTermScores && !hasAssessments ? (
                                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-10 text-center text-xs text-slate-400">
                                                No continuous assessment, exam marks, or CBT assessments recorded yet for {activeChild.firstName}.
                                            </div>
                                        ) : hasTermScores ? (
                                            <>
                                                {filteredPerfGroups.map((group: any) => {
                                                    const gradedCount = group.items.filter(
                                                        (it: any) => it.totalScore !== null && it.totalScore !== undefined
                                                    ).length;
                                                    const passCount = group.items.filter(
                                                        (it: any) => Number(it.totalScore ?? 0) >= 50
                                                    ).length;
                                                    return (
                                                        <div
                                                            key={group.key}
                                                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] overflow-hidden"
                                                        >
                                                            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2">
                                                                <div>
                                                                    <h4 className="text-sm font-black">
                                                                        {group.termName} • {group.sessionName}
                                                                    </h4>
                                                                    <p className="text-[11px] text-slate-500">
                                                                        {gradedCount} graded subjects • Pass Rate:{" "}
                                                                        {gradedCount > 0 ? Math.round((passCount / gradedCount) * 100) : 0}%
                                                                        {group.bestSubject
                                                                            ? ` • Best: ${group.bestSubject.subjectName} (${group.bestSubject.score})`
                                                                            : ""}
                                                                    </p>
                                                                </div>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="px-3 py-1 rounded-full bg-primary/10 text-primary dark:bg-sky-500/15 dark:text-sky-300 text-xs font-black">
                                                                        Term Average: {group.average}%
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            const dl = prepareBlobDownload({
                                                                                blob: buildCsvBlob(
                                                                                    ["Subject", "CA", "Exam", "Total", "Grade", "Remark"],
                                                                                    group.items.map((it: any) => [
                                                                                        it.subjectName,
                                                                                        it.caScore ?? "-",
                                                                                        it.examScore ?? "-",
                                                                                        it.totalScore ?? "-",
                                                                                        it.grade,
                                                                                        it.remark,
                                                                                    ])
                                                                                ),
                                                                                title: `${activeChild.firstName} ${group.termName} Scores`,
                                                                                filename: `${activeChild.firstName}_${group.termName}_Scores.csv`.replace(/\s+/g, "_"),
                                                                                mimeType: "text/csv;charset=utf-8",
                                                                            });
                                                                            setViewerFetchFn(() => dl.fetchFn);
                                                                            setViewerDoc(dl.doc);
                                                                        }}
                                                                        className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                                                                    >
                                                                        <Download className="w-3.5 h-3.5" /> CSV
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <div className="overflow-x-auto">
                                                                <table className="w-full text-xs text-left">
                                                                    <thead className="bg-slate-50/70 dark:bg-slate-800/50 text-slate-500 uppercase">
                                                                        <tr>
                                                                            <th className="p-3">Subject</th>
                                                                            <th className="p-3 text-center">CA</th>
                                                                            <th className="p-3 text-center">Exam</th>
                                                                            <th className="p-3 text-center">Total</th>
                                                                            <th className="p-3 text-center">Grade</th>
                                                                            <th className="p-3">Remark</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                                        {group.items.map((item: any) => {
                                                                            const g = String(item.grade || "").toUpperCase();
                                                                            const badgeCls = g.startsWith("A")
                                                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                                : g.startsWith("B")
                                                                                    ? "bg-blue-50 text-blue-700 border-blue-200"
                                                                                    : g.startsWith("C")
                                                                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                                                                        : g.startsWith("F")
                                                                                            ? "bg-rose-50 text-rose-700 border-rose-200"
                                                                                            : "bg-slate-100 text-slate-700 border-slate-200";
                                                                            return (
                                                                                <tr key={item.subjectId}>
                                                                                    <td className="p-3 font-bold">{item.subjectName}</td>
                                                                                    <td className="p-3 text-center">{item.caScore ?? "-"}</td>
                                                                                    <td className="p-3 text-center">{item.examScore ?? "-"}</td>
                                                                                    <td className="p-3 text-center font-black">{item.totalScore ?? "-"}</td>
                                                                                    <td className="p-3 text-center">
                                                                                        <span className={`px-2 py-0.5 rounded border font-black ${badgeCls}`}>
                                                                                            {item.grade}
                                                                                        </span>
                                                                                    </td>
                                                                                    <td className="p-3 text-slate-600 dark:text-slate-300">{item.remark}</td>
                                                                                </tr>
                                                                            );
                                                                        })}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </>
                                        ) : null}
                                    </>
                                )}
                            </div>
                        );
                    })()}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="reports" activeTab={activeTab} visitedIds={visitedIds}>
                        {activeChild && (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                    <h3 className="text-sm font-black">
                                        {activeChild.firstName} {activeChild.lastName} — Report Sheets
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        View published termly report sheets for your ward (Preview Only).
                                    </p>
                                </div>
                                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
                                    {(
                                        [
                                            { id: "ALL", label: `All (${childReportsAll.length})` },
                                            {
                                                id: "PUBLISHED",
                                                label: `Published (${childReportsAll.filter((r) => Boolean(r.isPublished)).length})`,
                                            },
                                            {
                                                id: "PENDING",
                                                label: `Pending (${childReportsAll.filter((r) => !r.isPublished).length})`,
                                            },
                                        ] as const
                                    ).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setReportStatusFilter(tab.id)}
                                            className={`px-3 py-1 rounded-lg font-bold ${reportStatusFilter === tab.id
                                                ? "bg-primary text-white"
                                                : "text-slate-600 dark:text-slate-300"
                                                }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {filteredChildReports.map((r: any) => {
                                    const isPub = Boolean(r.isPublished);
                                    return (
                                        <div
                                            key={r.id}
                                            className={`rounded-2xl border bg-white dark:bg-[#090f24] p-4 flex items-center justify-between gap-3 flex-wrap ${isPub
                                                ? "border-slate-200 dark:border-slate-800"
                                                : "border-slate-200/70 dark:border-slate-800/70 opacity-85"
                                                }`}
                                        >
                                            <div>
                                                <span
                                                    className={`text-[10px] font-bold uppercase inline-flex items-center gap-1 ${isPub ? "text-emerald-600" : "text-slate-500"
                                                        }`}
                                                >
                                                    {isPub ? (
                                                        <>
                                                            <CheckCircle2 className="w-3 h-3" /> Official / Released
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Lock className="w-3 h-3" /> Pending Release
                                                        </>
                                                    )}
                                                </span>
                                                <h4 className="text-sm font-bold mt-0.5">
                                                    {r.term?.name} • {r.session?.name}
                                                </h4>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    disabled={loadingPreviewId === (r.id || `${r.sessionId}:${r.termId}`) || !isPub}
                                                    onClick={() => void handlePreviewInlineReport(activeChild, r)}
                                                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 hover:border-primary/40"
                                                >
                                                    {loadingPreviewId === (r.id || `${r.sessionId}:${r.termId}`) ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : (
                                                        <Eye className="w-3.5 h-3.5" />
                                                    )}
                                                    {loadingPreviewId === (r.id || `${r.sessionId}:${r.termId}`) ? "Loading..." : "View"}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {filteredChildReports.length === 0 && (
                                    <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-xs text-slate-400">
                                        No reports match your filter for {activeChild.firstName}.
                                    </div>
                                )}
                            </div>
                        </div>
                        )}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="curriculum" activeTab={activeTab} visitedIds={visitedIds}>
                        {activeChild && (
                            <InAppStakeholderCurriculumView
                                session={session}
                                audience="PARENT"
                                selectedChildId={activeChild.id}
                                isOnline={isOnline}
                            />
                        )}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="enotes" activeTab={activeTab} visitedIds={visitedIds}>
                        {activeChild && (
                        <InAppENotesManager
                            session={session}
                            mode="library"
                            campusId={activeChild.schoolId}
                            studentId={activeChild.id}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                        )}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="bills" activeTab={activeTab} visitedIds={visitedIds}>
                        {activeChild && (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div>
                                    <h3 className="text-sm font-black">
                                        School Fee Bills ({filteredBills.length})
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Total Published Fees: <strong className="text-emerald-600">₦{totalBillsAmount.toLocaleString()}</strong>
                                    </p>
                                </div>
                                <div className="relative min-w-[200px]">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={billSearch}
                                        onChange={(e) => setBillSearch(e.target.value)}
                                        placeholder="Search bill or term..."
                                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </div>
                            </div>

                            {filteredBills.map((bill: any) => (
                                <div
                                    key={bill.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h4 className="text-base font-bold">{bill.title}</h4>
                                            <p className="text-xs text-slate-500">
                                                {bill.class?.name} {bill.classArm?.name || ""} •{" "}
                                                {bill.campusName ? `${bill.campusName} • ` : ""}
                                                {bill.term?.name} • {bill.session?.name}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="text-right">
                                                <p className="text-[11px] text-slate-500">Total Bill</p>
                                                <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                                                    ₦{Number(bill.totalAmount || 0).toLocaleString()}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenBillPdf(bill, true)}
                                                className="px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                                            >
                                                <FileText className="w-3.5 h-3.5" />
                                                Invoice PDF
                                            </button>
                                        </div>
                                    </div>

                                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                                        {(bill.items || []).map((it: any) => (
                                            <div
                                                key={it.id}
                                                className="py-2 flex justify-between text-xs"
                                            >
                                                <span>{it.name}</span>
                                                <span className="font-semibold">
                                                    ₦{Number(it.amount || 0).toLocaleString()}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                            {filteredBills.length === 0 && (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                                    No published bills available for {activeChild.firstName} right now.
                                </div>
                            )}
                        </div>
                        )}
                    </KeepAlivePanel>

                    <KeepAlivePanel id="notifications" activeTab={activeTab} visitedIds={visitedIds}>
                        <InAppNotificationCenter
                            session={session}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onNavigateTarget={(tab) => setActiveTab(tab)}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="consents" activeTab={activeTab} visitedIds={visitedIds}>
                        <div className="space-y-5">
                            <PortalHeroHeader
                                badge="NDPA Section 31 Child Privacy"
                                badgeIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                                title="Parental Privacy & Consent Controls"
                                subtitle="Review and manage how your child's academic analytics, publicity photography, and external EdTech data is processed across linked campuses."
                                actions={
                                    <button
                                        type="button"
                                        onClick={() => void loadConsents()}
                                        disabled={consentLoading}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                                    >
                                        {consentLoading && (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        )}
                                        Refresh Preferences
                                    </button>
                                }
                            />

                            {consentLoading && consentWards.length === 0 ? (
                                <SectionSkeleton variant="overview" label="Loading Privacy Consents" />
                            ) : !activeConsentWard ? (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-xs text-slate-500">
                                    No linked wards found for consent management.
                                </div>
                            ) : (
                                <div className="grid gap-5 lg:grid-cols-3">
                                    <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                                            <div>
                                                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                                    {activeConsentWard.fullName}
                                                </h3>
                                                <p className="text-[11px] text-slate-500">
                                                    {activeConsentWard.admissionNumber} • {activeConsentWard.className} • {activeConsentWard.campusName}
                                                </p>
                                            </div>
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-200">
                                                <CheckCircle2 className="w-3 h-3" /> NDPA Verified
                                            </span>
                                        </div>

                                        {[
                                            {
                                                key: "consentCoreProcessing" as const,
                                                icon: GraduationCap,
                                                title: "Core Educational & Statutory Records",
                                                desc: "Required for enrollment, class attendance, CBT exams, report sheets, and safeguarding.",
                                                checked: consentDraft.consentCoreProcessing,
                                            },
                                            {
                                                key: "consentAcademicAnalytics" as const,
                                                icon: BarChart3,
                                                title: "Academic Diagnostics & Progress Insights",
                                                desc: "Subject trend breakdowns and performance intelligence charts.",
                                                checked: consentDraft.consentAcademicAnalytics,
                                            },
                                            {
                                                key: "consentMediaPublicity" as const,
                                                icon: Camera,
                                                title: "School Media, Newsletter & Publicity",
                                                desc: "Optional photos or achievements in newsletters, yearbooks, and honours galleries.",
                                                checked: consentDraft.consentMediaPublicity,
                                            },
                                            {
                                                key: "consentThirdPartyEdtech" as const,
                                                icon: Cpu,
                                                title: "Approved Third-Party EdTech Tools",
                                                desc: "Sharing limited roster identifiers with vetted partner learning tools.",
                                                checked: consentDraft.consentThirdPartyEdtech,
                                            },
                                        ].map((item) => {
                                            const Icon = item.icon;
                                            return (
                                                <label
                                                    key={item.key}
                                                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 cursor-pointer"
                                                >
                                                    <div className="flex items-start gap-2.5">
                                                        <div className="h-8 w-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                                                            <Icon className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                                                        </div>
                                                        <div>
                                                            <p className="text-xs font-black text-slate-900 dark:text-slate-100">
                                                                {item.title}
                                                            </p>
                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                                {item.desc}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={item.checked}
                                                        onChange={(e) =>
                                                            setConsentDraft((prev) => ({
                                                                ...prev,
                                                                [item.key]: e.target.checked,
                                                            }))
                                                        }
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-primary shrink-0"
                                                    />
                                                </label>
                                            );
                                        })}

                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                            <p className="text-[11px] text-slate-500">
                                                Last verified:{" "}
                                                <strong className="text-slate-700 dark:text-slate-300">
                                                    {activeConsentWard.consentUpdatedAt
                                                        ? new Date(activeConsentWard.consentUpdatedAt).toLocaleString()
                                                        : "On enrollment"}
                                                </strong>
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => void handleSaveConsents()}
                                                disabled={consentSaving || !isOnline}
                                                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-black text-white shadow-sm hover:opacity-90 disabled:opacity-50"
                                            >
                                                {consentSaving ? (
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                    <Save className="w-3.5 h-3.5" />
                                                )}
                                                {isOnline ? "Save Consent Preferences" : "Online Required to Save"}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3">
                                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                                            <Clock className="w-3.5 h-3.5" /> Consent History
                                        </h4>
                                        {(!activeConsentWard.history || activeConsentWard.history.length === 0) ? (
                                            <p className="text-[11px] text-slate-500">
                                                Initial consent attested on admission. Future updates appear here with timestamps.
                                            </p>
                                        ) : (
                                            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                                                {activeConsentWard.history.map((ev: any) => (
                                                    <div
                                                        key={ev.id}
                                                        className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-2.5 text-[11px] space-y-1"
                                                    >
                                                        <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                                                            <span>{ev.actorName}</span>
                                                            <span className="text-[9px] uppercase text-slate-500">{ev.method}</span>
                                                        </div>
                                                        <p className="text-[10px] text-slate-500">
                                                            {new Date(ev.createdAt).toLocaleString()}
                                                        </p>
                                                        <p className="text-[10px] text-slate-600 dark:text-slate-400">
                                                            Core: {ev.consentCoreProcessing ? "Y" : "N"} • Analytics: {ev.consentAcademicAnalytics ? "Y" : "N"} • Media: {ev.consentMediaPublicity ? "Y" : "N"} • EdTech: {ev.consentThirdPartyEdtech ? "Y" : "N"}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </KeepAlivePanel>
                </div>
            )}

            {/* Startup New Message Popup for Parents */}
            {!popupDismissed && latestUnread && (
                <NewMessagePopup
                    message={latestUnread}
                    unreadCount={data?.unreadCount || 1}
                    onMarkRead={(id) => void handleMarkRead(id)}
                    onViewMessages={() => setActiveTab("notifications")}
                    onDismiss={() => setPopupDismissed(true)}
                />
            )}

            {/* Inline Report Card Inspection Modal */}
            {previewReport && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-3xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h3 className="text-base font-black text-primary dark:text-primary-accent">
                                    {previewReport.school?.name}
                                </h3>
                                <p className="text-xs font-bold">
                                    {previewReport.student?.firstName} {previewReport.student?.lastName} •{" "}
                                    {previewReport.term?.name} ({previewReport.session?.name})
                                </p>
                            </div>
                            <button type="button" onClick={() => setPreviewReport(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">Total Obtained</span>
                                <p className="font-black text-sm">
                                    {previewReport.summary?.totalObtained}/{previewReport.summary?.totalObtainable}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">
                                    {previewReport.summary?.isThirdTerm ? "Annual Cum. Avg" : "Average %"}
                                </span>
                                <p className="font-black text-sm">
                                    {previewReport.summary?.isThirdTerm
                                        ? `${previewReport.summary?.annualAverage ?? previewReport.summary?.percentage}%`
                                        : `${previewReport.summary?.percentage}%`}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">Grade</span>
                                <p className="font-black text-sm">{previewReport.summary?.grade}</p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">Position</span>
                                <p className="font-black text-sm">
                                    {previewReport.summary?.classPosition
                                        ? `${previewReport.summary.classPosition} of ${previewReport.summary.classSize}`
                                        : "-"}
                                </p>
                            </div>
                        </div>

                        {previewReport.summary?.isThirdTerm && (
                            <div className="grid grid-cols-3 gap-2">
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <span className="text-slate-500">1st Term Avg</span>
                                    <p className="font-black text-sm">
                                        {previewReport.summary?.firstTermAverage !== null && previewReport.summary?.firstTermAverage !== undefined
                                            ? `${previewReport.summary.firstTermAverage}%`
                                            : "—"}
                                    </p>
                                </div>
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <span className="text-slate-500">2nd Term Avg</span>
                                    <p className="font-black text-sm">
                                        {previewReport.summary?.secondTermAverage !== null && previewReport.summary?.secondTermAverage !== undefined
                                            ? `${previewReport.summary.secondTermAverage}%`
                                            : "—"}
                                    </p>
                                </div>
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <span className="text-slate-500">3rd Term Avg</span>
                                    <p className="font-black text-sm">{previewReport.summary?.percentage}%</p>
                                </div>
                            </div>
                        )}

                        <div className="overflow-x-auto border rounded-xl border-slate-200 dark:border-slate-800">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 dark:bg-slate-800 uppercase">
                                    <tr>
                                        <th className="p-2.5">Subject</th>
                                        <th className="p-2.5 text-center">CA</th>
                                        <th className="p-2.5 text-center">Exam</th>
                                        <th className="p-2.5 text-center">{previewReport.summary?.isThirdTerm ? "3rd Tot" : "Total"}</th>
                                        {previewReport.summary?.isThirdTerm && (
                                            <>
                                                <th className="p-2.5 text-center">1st</th>
                                                <th className="p-2.5 text-center">2nd</th>
                                                <th className="p-2.5 text-center">Cum.Avg</th>
                                            </>
                                        )}
                                        <th className="p-2.5 text-center">Grade</th>
                                        <th className="p-2.5">Remark</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {(previewReport.subjectScores || []).map((s: any) => (
                                        <tr key={s.subjectId}>
                                            <td className="p-2.5 font-bold">{s.subjectName}</td>
                                            <td className="p-2.5 text-center">{s.ca ?? "-"}</td>
                                            <td className="p-2.5 text-center">{s.exam ?? "-"}</td>
                                            <td className="p-2.5 text-center font-black">{s.total ?? "-"}</td>
                                            {previewReport.summary?.isThirdTerm && (
                                                <>
                                                    <td className="p-2.5 text-center">{s.firstTermTotal ?? "-"}</td>
                                                    <td className="p-2.5 text-center">{s.secondTermTotal ?? "-"}</td>
                                                    <td className="p-2.5 text-center font-black text-primary dark:text-primary-accent">
                                                        {s.cumulativeAverage ?? "-"}
                                                    </td>
                                                </>
                                            )}
                                            <td className="p-2.5 text-center font-black">
                                                {previewReport.summary?.isThirdTerm ? (s.cumulativeGrade ?? s.grade) : s.grade}
                                            </td>
                                            <td className="p-2.5">
                                                {previewReport.summary?.isThirdTerm ? (s.cumulativeRemark ?? s.remark) : s.remark}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Link Another Child Modal */}
            {showLinkModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                        <div className="flex justify-between items-center">
                            <h4 className="text-sm font-black">Link Another Child</h4>
                            <button type="button" onClick={() => setShowLinkModal(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-slate-500">
                            Enter your ward&apos;s official Admission Number to verify and link them to your Parent account.
                        </p>
                        <div className="flex gap-2">
                            <input
                                value={admInput}
                                onChange={(e) => setAdmInput(e.target.value)}
                                placeholder="e.g. SCH/2025/001"
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                            <button
                                type="button"
                                onClick={() => void handleLookupChild()}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Lookup
                            </button>
                        </div>
                        {lookupError && <p className="text-rose-600 font-semibold">{lookupError}</p>}
                        {lookupStudent && (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 p-3 space-y-2">
                                <p className="font-bold text-slate-900 dark:text-slate-100">
                                    {lookupStudent.firstName} {lookupStudent.lastName}
                                </p>
                                <p className="text-slate-600 dark:text-slate-300">
                                    {lookupStudent.admissionNumber} • {lookupStudent.className}{" "}
                                    {lookupStudent.armName || ""}
                                    {lookupStudent.campusName ? ` • ${lookupStudent.campusName}` : ""}
                                </p>
                                <button
                                    type="button"
                                    disabled={linking || lookupStudent.alreadyLinked}
                                    onClick={() => void handleLinkChild()}
                                    className="w-full py-2 rounded-xl bg-primary text-white font-bold disabled:opacity-50"
                                >
                                    {lookupStudent.alreadyLinked
                                        ? "Already Linked to a Parent"
                                        : linking
                                            ? "Linking..."
                                            : "Confirm & Link Child"}
                                </button>
                            </div>
                        )}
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
