import { useCallback, useEffect, useState } from "react";
import {
    Award,
    CheckCheck,
    CreditCard,
    ExternalLink,
    FileText,
    Loader2,
    Mail,
    Users,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { openPortalHandoffUrl } from "../../lib/inAppBrowser";
import { portalFetch, portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";

interface ParentDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function ParentDashboard({
    session,
    isOnline,
    onSwitchAccount,
    onSignOut,
}: ParentDashboardProps) {
    const [activeTab, setActiveTab] = useState("children");
    const [data, setData] = useState<any>(null);
    const [selectedChildId, setSelectedChildId] = useState<string>("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );

    const scope = `parent:${session.user.id}`;

    const loadBootstrap = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "bootstrap",
                ENDPOINTS.PARENT_BOOTSTRAP(),
                { token: session.token },
                (fresh) => setData(fresh)
            );
            setData(res.data);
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

    const children: any[] = data?.children || [];
    const activeChild = children.find((c) => c.id === selectedChildId) || children[0] || null;
    const messages: any[] = data?.messages || [];

    const handleMarkRead = async (messageId?: string) => {
        try {
            await portalFetch(ENDPOINTS.PARENT_MESSAGES_READ(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify(messageId ? { messageId } : { markAll: true }),
            });
            setData((prev: any) =>
                prev
                    ? {
                        ...prev,
                        unreadCount: messageId ? Math.max(0, (prev.unreadCount || 1) - 1) : 0,
                        messages: (prev.messages || []).map((m: any) =>
                            !messageId || m.id === messageId ? { ...m, isRead: true } : m
                        ),
                    }
                    : prev
            );
        } catch {
            // Non-blocking offline
        }
    };

    const handleOpenChildReportPdf = (child: any, report: any) => {
        const termId = report.termId || report.term?.id;
        const sessionId = report.sessionId || report.session?.id;
        const label = `${report.term?.name || "Term"} - ${report.session?.name || "Session"}`;

        setViewerFetchFn(() => async () => {
            const compiledRes = await portalFetchWithVault<any>(
                scope,
                `child-report:${child.id}:${sessionId}:${termId}`,
                ENDPOINTS.STUDENT_REPORT_DETAILS(child.id, termId, sessionId),
                { token: session.token }
            );
            return portalFetchBlob(ENDPOINTS.EXPORT_REPORT_PDF(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    report: compiledRes.data,
                    filename: `${child.firstName}_${child.lastName}_${label}_Report.pdf`,
                }),
            });
        });
        setViewerDoc({
            title: `${child.firstName} ${child.lastName} — Report Card`,
            subtitle: `${label} • ${child.admissionNumber}`,
            filename: `${child.firstName}_${child.lastName}_Report.pdf`,
            mimeType: "application/pdf",
        });
    };

    const navItems: ShellNavItem[] = [
        {
            id: "children",
            label: "Wards",
            icon: <Users className="w-4 h-4" />,
            badge: children.length,
        },
        {
            id: "reports",
            label: "Report Cards",
            icon: <Award className="w-4 h-4" />,
        },
        {
            id: "bills",
            label: "School Bills",
            icon: <CreditCard className="w-4 h-4" />,
        },
        {
            id: "messages",
            label: "Messages",
            icon: <Mail className="w-4 h-4" />,
            badge: data?.unreadCount || 0,
        },
    ];

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {loading && !data ? (
                <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading Parent Portal...</span>
                </div>
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {/* Child Selector */}
                    {children.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {children.map((c) => {
                                const selected = activeChild?.id === c.id;
                                return (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => setSelectedChildId(c.id)}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${selected
                                                ? "bg-indigo-600 text-white border-indigo-600"
                                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                                            }`}
                                    >
                                        {c.firstName} {c.lastName} • {c.class?.name}{" "}
                                        {c.classArm?.name || ""}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {activeTab === "children" && activeChild && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
                                <p className="text-xs text-slate-500">Selected Ward</p>
                                <p className="text-lg font-bold">
                                    {activeChild.firstName} {activeChild.lastName}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {activeChild.admissionNumber} • {activeChild.class?.name}{" "}
                                    {activeChild.classArm?.name || ""}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
                                <p className="text-xs text-slate-500">Published Reports</p>
                                <p className="text-2xl font-bold">
                                    {activeChild.reportStatuses?.length ?? 0}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
                                <p className="text-xs text-slate-500">Active School Bills</p>
                                <p className="text-2xl font-bold">
                                    {activeChild.bills?.length ?? 0}
                                </p>
                            </div>
                        </div>
                    )}

                    {activeTab === "reports" && activeChild && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(activeChild.reportStatuses || []).map((r: any) => (
                                <div
                                    key={r.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
                                >
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-emerald-600">
                                            Published Result
                                        </span>
                                        <h4 className="text-sm font-bold">
                                            {r.term?.name} • {r.session?.name}
                                        </h4>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleOpenChildReportPdf(activeChild, r)}
                                        className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                    >
                                        <FileText className="w-3.5 h-3.5" />
                                        View / Save PDF
                                    </button>
                                </div>
                            ))}
                            {(!activeChild.reportStatuses ||
                                activeChild.reportStatuses.length === 0) && (
                                    <p className="text-xs text-slate-400 py-8">
                                        No published reports available yet for {activeChild.firstName}.
                                    </p>
                                )}
                        </div>
                    )}

                    {activeTab === "bills" && activeChild && (
                        <div className="space-y-4">
                            {(activeChild.bills || []).map((bill: any) => (
                                <div
                                    key={bill.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h4 className="text-base font-bold">{bill.title}</h4>
                                            <p className="text-xs text-slate-500">
                                                {bill.class?.name} {bill.classArm?.name || ""} •{" "}
                                                {bill.term?.name} • {bill.session?.name}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[11px] text-slate-500">Total Bill</p>
                                            <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                                                ₦{Number(bill.totalAmount || 0).toLocaleString()}
                                            </p>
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

                            <button
                                type="button"
                                onClick={() =>
                                    void openPortalHandoffUrl({
                                        path: "/parent/dashboard/bills",
                                        token: session.token,
                                        title: "Parent Bills Web View",
                                    })
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                Open Full Web Billing View
                            </button>
                        </div>
                    )}

                    {activeTab === "messages" && (
                        <div className="space-y-3">
                            {messages.some((m) => !m.isRead) && (
                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => void handleMarkRead()}
                                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                                    >
                                        <CheckCheck className="w-3.5 h-3.5" />
                                        Mark All Read
                                    </button>
                                </div>
                            )}

                            {messages.map((m) => (
                                <div
                                    key={m.id}
                                    onClick={() => {
                                        if (!m.isRead) void handleMarkRead(m.id);
                                    }}
                                    className={`rounded-2xl border p-4 space-y-1.5 cursor-pointer transition ${m.isRead
                                            ? "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                                            : "border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/30"
                                        }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <h4 className="text-sm font-bold flex items-center gap-2">
                                            {!m.isRead && (
                                                <span className="w-2 h-2 rounded-full bg-indigo-600" />
                                            )}
                                            {m.title}
                                        </h4>
                                        <span className="text-[11px] text-slate-400">
                                            {new Date(m.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                                        {m.body}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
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

