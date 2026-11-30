import { useCallback, useEffect, useState } from "react";
import {
    Building2,
    CheckCircle2,
    ExternalLink,
    LayoutDashboard,
    Loader2,
    Megaphone,
    Plus,
    Power,
    ShieldCheck,
    Users,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { openPortalHandoffUrl } from "../../lib/inAppBrowser";
import { portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import { AdminDashboard } from "../admin/AdminDashboard";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";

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
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [inspectCampus, setInspectCampus] = useState<{ id: string; name: string } | null>(
        null
    );

    // Campus Provision form
    const [campusForm, setCampusForm] = useState({
        campusName: "",
        adminName: "",
        adminEmail: "",
        adminPassword: "",
        roleTitle: "Campus Administrator",
    });

    // Executive Broadcast form
    const [noticeTitle, setNoticeTitle] = useState("");
    const [noticeBody, setNoticeBody] = useState("");

    const scope = `director:${session.user.id}`;

    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4000);
    };

    const loadBootstrap = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "bootstrap",
                ENDPOINTS.DIRECTOR_BOOTSTRAP(),
                { token: session.token },
                (fresh) => setData(fresh)
            );
            setData(res.data);
        } catch (err: any) {
            setError(err?.message || "Failed to load director workspace");
        } finally {
            setLoading(false);
        }
    }, [scope, session.token]);

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    if (inspectCampus) {
        return (
            <AdminDashboard
                session={session}
                isOnline={isOnline}
                campusOverride={inspectCampus}
                onExitCampusDrillDown={() => setInspectCampus(null)}
                onSchoolBrandingUpdated={onSchoolBrandingUpdated}
                onSwitchAccount={onSwitchAccount}
                onSignOut={onSignOut}
            />
        );
    }

    const handleCreateCampus = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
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
                roleTitle: "Campus Administrator",
            });
            showToast("New campus and administrator provisioned.");
            void loadBootstrap();
        } catch (err: any) {
            showToast(err?.message || "Campus provisioning failed.");
        }
    };

    const handleToggleCampusStatus = async (campusId: string) => {
        try {
            await portalFetch(ENDPOINTS.DIRECTOR_CAMPUSES(), {
                method: "PATCH",
                token: session.token,
                body: JSON.stringify({ action: "TOGGLE_CAMPUS_STATUS", campusId }),
            });
            showToast("Campus status updated.");
            void loadBootstrap();
        } catch (err: any) {
            showToast(err?.message || "Failed to update campus status.");
        }
    };

    const handleApproveAdmin = async (adminProfileId: string, approve: boolean) => {
        try {
            await portalFetch(ENDPOINTS.DIRECTOR_CAMPUSES(), {
                method: "PATCH",
                token: session.token,
                body: JSON.stringify({
                    action: approve ? "APPROVE_ADMIN" : "REJECT_ADMIN",
                    adminProfileId,
                }),
            });
            showToast(approve ? "Campus admin approved." : "Campus admin suspended.");
            void loadBootstrap();
        } catch (err: any) {
            showToast(err?.message || "Admin decision failed.");
        }
    };

    const handleSendExecutiveBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await portalFetch(ENDPOINTS.DIRECTOR_ANNOUNCEMENTS(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    title: noticeTitle.trim(),
                    content: noticeBody.trim(),
                }),
            });
            setNoticeTitle("");
            setNoticeBody("");
            showToast("Executive broadcast sent to campus administrators.");
            void loadBootstrap();
        } catch (err: any) {
            showToast(err?.message || "Failed to publish broadcast.");
        }
    };

    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Directorate", icon: <LayoutDashboard className="w-4 h-4" /> },
        {
            id: "campuses",
            label: "Campuses",
            icon: <Building2 className="w-4 h-4" />,
            badge: data?.summary?.campusesCount || 0,
        },
        {
            id: "admins",
            label: "Campus Admins",
            icon: <ShieldCheck className="w-4 h-4" />,
            badge: data?.summary?.pendingAdminApprovals || 0,
        },
        {
            id: "notices",
            label: "Executive Circulars",
            icon: <Megaphone className="w-4 h-4" />,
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
            {toastMsg && (
                <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {loading && !data ? (
                <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading Multi-Campus Directorate...</span>
                </div>
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {activeTab === "overview" && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Campuses Used</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {data?.summary?.campusesCount ?? 0} /{" "}
                                        {data?.summary?.maxCampuses ?? 3}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Group Students</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {data?.summary?.totalStudents ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Group Teachers</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {data?.summary?.totalTeachers ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Pending Admins</p>
                                    <p className="text-2xl font-bold mt-1 text-amber-600">
                                        {data?.summary?.pendingAdminApprovals ?? 0}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold">
                                    Campuses (Tap to Drill Down into Campus Admin Workspace)
                                </h3>
                                <button
                                    type="button"
                                    onClick={() =>
                                        void openPortalHandoffUrl({
                                            path: "/director",
                                            token: session.token,
                                            title: "Director Executive Web Suite",
                                        })
                                    }
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    Full Web Oversight
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {(data?.campuses || []).map((c: any) => (
                                    <div
                                        key={c.id}
                                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h4 className="text-base font-bold">
                                                    {c.campusName}
                                                </h4>
                                                <p className="text-xs text-slate-500">
                                                    {c.activeTerm || "No active term"} •{" "}
                                                    {c.activeSession || "-"}
                                                </p>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${c.status === "ACTIVE"
                                                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                                                    : "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300"
                                                    }`}
                                            >
                                                {c.status}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 text-xs">
                                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950">
                                                <p className="text-slate-500">Students</p>
                                                <p className="font-bold text-sm">
                                                    {c.stats?.activeStudents ?? 0}
                                                </p>
                                            </div>
                                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950">
                                                <p className="text-slate-500">Teachers</p>
                                                <p className="font-bold text-sm">
                                                    {c.stats?.teachers ?? 0}
                                                </p>
                                            </div>
                                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950">
                                                <p className="text-slate-500">Pending Scores</p>
                                                <p className="font-bold text-sm">
                                                    {c.stats?.pendingScoreApprovals ?? 0}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setInspectCampus({
                                                        id: c.id,
                                                        name: c.campusName,
                                                    })
                                                }
                                                className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                                            >
                                                Inspect Campus Workspace →
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleToggleCampusStatus(c.id)}
                                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                                                title="Toggle Active / Suspended"
                                            >
                                                <Power className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeTab === "campuses" && (
                        <form
                            onSubmit={handleCreateCampus}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs"
                        >
                            <h4 className="text-sm font-bold flex items-center gap-2">
                                <Plus className="w-4 h-4 text-indigo-500" />
                                Provision New Campus Under {data?.group?.name}
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input
                                    required
                                    value={campusForm.campusName}
                                    onChange={(e) =>
                                        setCampusForm({ ...campusForm, campusName: e.target.value })
                                    }
                                    placeholder="Campus Name (e.g. Secondary Section)"
                                    className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                                <input
                                    required
                                    value={campusForm.adminName}
                                    onChange={(e) =>
                                        setCampusForm({ ...campusForm, adminName: e.target.value })
                                    }
                                    placeholder="Campus Principal / Admin Name"
                                    className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                                <input
                                    required
                                    type="email"
                                    value={campusForm.adminEmail}
                                    onChange={(e) =>
                                        setCampusForm({ ...campusForm, adminEmail: e.target.value })
                                    }
                                    placeholder="Admin Login Email"
                                    className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                                <input
                                    required
                                    type="password"
                                    value={campusForm.adminPassword}
                                    onChange={(e) =>
                                        setCampusForm({
                                            ...campusForm,
                                            adminPassword: e.target.value,
                                        })
                                    }
                                    placeholder="Initial Strong Password"
                                    className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold"
                            >
                                Create Campus & Admin Account
                            </button>
                        </form>
                    )}

                    {activeTab === "admins" && (
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                    <tr>
                                        <th className="p-3">Administrator</th>
                                        <th className="p-3">Email</th>
                                        <th className="p-3">Campus</th>
                                        <th className="p-3">Approval</th>
                                        <th className="p-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {(data?.admins || []).map((a: any) => (
                                        <tr key={a.id}>
                                            <td className="p-3 font-bold flex items-center gap-2">
                                                <Users className="w-3.5 h-3.5 text-slate-400" />
                                                {a.name}
                                            </td>
                                            <td className="p-3">{a.email}</td>
                                            <td className="p-3">{a.campusName}</td>
                                            <td className="p-3 font-bold">
                                                {a.isApproved ? "Approved" : "Pending"}
                                            </td>
                                            <td className="p-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void handleApproveAdmin(a.id, !a.isApproved)
                                                    }
                                                    className={`px-3 py-1 rounded-lg font-semibold ${a.isApproved
                                                        ? "bg-amber-100 text-amber-800"
                                                        : "bg-emerald-600 text-white"
                                                        }`}
                                                >
                                                    {a.isApproved ? "Revoke" : "Approve"}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {activeTab === "notices" && (
                        <div className="space-y-4">
                            <form
                                onSubmit={handleSendExecutiveBroadcast}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs"
                            >
                                <h4 className="text-sm font-bold">
                                    Broadcast Circular to Campus Administrators
                                </h4>
                                <input
                                    required
                                    value={noticeTitle}
                                    onChange={(e) => setNoticeTitle(e.target.value)}
                                    placeholder="Circular Subject"
                                    className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                                <textarea
                                    required
                                    rows={3}
                                    value={noticeBody}
                                    onChange={(e) => setNoticeBody(e.target.value)}
                                    placeholder="Circular instructions..."
                                    className="w-full p-3 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold"
                                >
                                    Dispatch Circular
                                </button>
                            </form>

                            <div className="space-y-2">
                                {(data?.announcements || []).map((a: any) => (
                                    <div
                                        key={a.id}
                                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                                    >
                                        <p className="text-sm font-bold">{a.title}</p>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                                            {a.content}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </UnifiedShellLayout>
    );
}

