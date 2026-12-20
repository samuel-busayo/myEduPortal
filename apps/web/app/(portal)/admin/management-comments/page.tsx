import Link from "next/link";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import { ManagementCommentsSection } from "./management-comments-section";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import { hydrateCommentCategoriesSignatures } from "@/lib/private-asset-urls";

export default async function ManagementCommentsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }

    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }

    if (!user.schoolId) {
        return (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-sm font-semibold text-rose-700">
                Administrator account is not bound to an active school database.
            </div>
        );
    }

    const schoolId = String(user.schoolId);

    const [categories, reportSettings] = await Promise.all([
        db.commentCategory.findMany({
            where: { schoolId },
            include: {
                templates: {
                    orderBy: [
                        { minPercentage: "desc" },
                        { maxPercentage: "desc" },
                        { createdAt: "asc" },
                    ],
                },
            },
            orderBy: { createdAt: "asc" },
        }),
        db.reportSettings.findUnique({
            where: { schoolId },
            select: { principalComments: true },
        }),
    ]);

    const activeBlocks = categories.filter((c) => c.isActive).length;
    const allTemplates = categories.flatMap((c) => c.templates);
    const activeTemplates = allTemplates.filter((t) => t.isActive).length;
    const distinctBands = new Set(
        allTemplates.map((t) =>
            t.minPercentage !== null && t.maxPercentage !== null
                ? `${t.minPercentage}-${t.maxPercentage}`
                : "fallback"
        )
    ).size;
    const principalCommentsEnabled = reportSettings?.principalComments !== false;

    const hydratedCategories = await hydrateCommentCategoriesSignatures(categories, schoolId);

    return (
        <div className="min-h-screen bg-slate-50/70">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Hero Header */}
                <PortalHeroHeader
                    badge="Grades & Reports"
                    extraBadges={
                        <span
                            className={
                                principalCommentsEnabled
                                    ? "px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200"
                            }
                        >
                            {principalCommentsEnabled
                                ? "Enabled on Report Sheets"
                                : "Hidden in Report Info"}
                        </span>
                    }
                    title="Management Comments & Signatories"
                    subtitle="Configure Principal, Head Teacher, or Director remarks grouped by student percentage ranges with automatic per-student randomization."
                    metaPills={
                        <>
                            <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                                Signatory Blocks: {categories.length}
                            </span>
                            <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                                Active Remarks: {activeTemplates}
                            </span>
                        </>
                    }
                    actions={
                        <>
                            <Link
                                href="/admin/reports"
                                className="inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs px-4 h-10 rounded-xl transition-colors"
                            >
                                Grading Logic &amp; Info →
                            </Link>
                            <Link
                                href="/admin/report-sheets"
                                className="inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-white font-bold text-xs px-4 h-10 rounded-xl shadow-sm transition-colors"
                            >
                                Open Student Report Sheets →
                            </Link>
                        </>
                    }
                />

                {/* 4-Card Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Signatory Blocks
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                            {categories.length}
                        </p>
                        <p className="text-xs font-semibold text-primary mt-1">
                            {activeBlocks} active on printed report sheets
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                            Active Pool Remarks
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-2 tabular-nums">
                            {activeTemplates}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 mt-1">
                            Out of {allTemplates.length} saved comment templates
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4 sm:p-5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                            Configured Score Bands
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-2 tabular-nums">
                            {distinctBands}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 mt-1">
                            Percentage bands &amp; fallback rules
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                            Report Display Mode
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
                            {principalCommentsEnabled ? "Shown" : "Hidden"}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 mt-1">
                            Controlled in Report Sheet Info settings
                        </p>
                    </div>
                </div>

                <ManagementCommentsSection
                    initialCategories={hydratedCategories}
                    principalCommentsEnabled={principalCommentsEnabled}
                />
            </div>
        </div>
    );
}

