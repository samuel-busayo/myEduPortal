import { useCallback } from "react";
import type { PortalSessionState } from "../../lib/auth";
import { portalFetch } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { AdminAcademicSetupSection } from "./academics/AdminAcademicSetupSection";
import { AdminGradingLogicSection } from "./academics/AdminGradingLogicSection";
import { AdminReportSheetsSection } from "./academics/AdminReportSheetsSection";
import { AdminSubmissionsSection } from "./academics/AdminSubmissionsSection";
import { AdminManagementCommentsSection } from "./AdminManagementCommentsSection";

interface AdminAcademicsWorkspaceProps {
    section: "academics" | "submissions" | "report_sheets" | "reports_grading" | "comments";
    session: PortalSessionState;
    data: any;
    campusId?: string;
    onReloadBootstrap: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onNavigateSection?: (tabId: string) => void;
    onToast: (msg: string) => void;
}

export function AdminAcademicsWorkspace({
    section,
    session,
    data,
    campusId,
    onReloadBootstrap,
    onOpenDocument,
    onNavigateSection,
    onToast,
}: AdminAcademicsWorkspaceProps) {
    const postAdmin = useCallback(
        (payload: Record<string, any>) =>
            portalFetch<any>(PORTAL_ENDPOINTS.ADMIN_ACTIONS({ campusId }), {
                method: "POST",
                token: session.token,
                campusId,
                body: JSON.stringify({ campusId, ...payload }),
            }),
        [campusId, session.token]
    );

    if (section === "academics") {
        return (
            <AdminAcademicSetupSection
                data={data}
                schoolDisplayName={
                    data?.school?.name || session.school?.schoolName || "Your School"
                }
                postAdmin={postAdmin}
                onReloadBootstrap={onReloadBootstrap}
                onToast={onToast}
            />
        );
    }

    if (section === "submissions") {
        return (
            <AdminSubmissionsSection
                session={session}
                data={data}
                campusId={campusId}
                postAdmin={postAdmin}
                onNavigateSection={onNavigateSection}
                onToast={onToast}
            />
        );
    }

    if (section === "report_sheets") {
        return (
            <AdminReportSheetsSection
                session={session}
                data={data}
                campusId={campusId}
                postAdmin={postAdmin}
                onOpenDocument={onOpenDocument}
                onNavigateSection={onNavigateSection}
                onToast={onToast}
            />
        );
    }

    if (section === "reports_grading") {
        return (
            <AdminGradingLogicSection
                session={session}
                data={data}
                campusId={campusId}
                postAdmin={postAdmin}
                onReloadBootstrap={onReloadBootstrap}
                onNavigateSection={onNavigateSection}
                onToast={onToast}
            />
        );
    }

    return (
        <AdminManagementCommentsSection
            session={session}
            campusId={campusId}
            principalCommentsEnabled={data?.reportSettings?.principalComments !== false}
            onToast={onToast}
        />
    );
}
