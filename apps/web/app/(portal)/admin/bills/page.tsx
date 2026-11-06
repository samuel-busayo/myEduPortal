import Link from "next/link";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CreateBillDialog } from "./create-bill-dialog";
import { PublishAllButton } from "./publish-all-button";
import { BillsTableClient, BillListItem } from "./bills-table-client";
import { cn } from "@/lib/utils";

interface AdminBillsPageProps {
    searchParams: Promise<{ status?: string }>;
}

export default async function AdminBillsPage({
    searchParams,
}: AdminBillsPageProps) {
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
                Administrator account is not bound to an active school record.
            </div>
        );
    }

    const schoolId = user.schoolId;
    const resolvedParams = await searchParams;
    const activeTab =
        resolvedParams.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";

    const [sessions, terms, classes, classArms, bills] = await Promise.all([
        db.academicSession.findMany({
            where: { schoolId },
            orderBy: { startDate: "desc" },
        }),
        db.academicTerm.findMany({
            where: { schoolId },
            orderBy: { startDate: "asc" },
        }),
        db.class.findMany({
            where: { schoolId, status: "ACTIVE" },
            orderBy: { name: "asc" },
        }),
        db.classArm.findMany({
            where: { class: { schoolId } },
            orderBy: { name: "asc" },
        }),
        db.schoolBill.findMany({
            where: { schoolId },
            include: {
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                term: { select: { id: true, name: true } },
                session: { select: { id: true, name: true } },
                items: { select: { amount: true } },
            },
            orderBy: { createdAt: "desc" },
        }),
    ]);

    const activeSession = sessions.find((s) => s.isActive) ?? sessions[0];
    const activeTerm = terms.find((t) => t.isActive) ?? terms[0];

    const mappedBills: BillListItem[] = bills.map((b) => ({
        id: b.id,
        title: b.title,
        description: b.description,
        status: b.status,
        classId: b.classId,
        className: b.class.name,
        classArmName: b.classArm?.name ?? null,
        sessionId: b.sessionId,
        sessionName: b.session.name,
        termId: b.termId,
        termName: b.term.name,
        itemsCount: b.items.length,
        totalAmount: b.items.reduce((sum, item) => sum + item.amount, 0),
    }));

    const draftBills = mappedBills.filter((b) => b.status === "DRAFT");
    const readyDraftsCount = draftBills.filter((b) => b.itemsCount > 0).length;
    const emptyDraftsCount = draftBills.length - readyDraftsCount;

    const publishedBills = mappedBills.filter((b) => b.status === "PUBLISHED");
    const displayedBills =
        activeTab === "PUBLISHED" ? publishedBills : draftBills;

    const coveredClassIds = new Set(publishedBills.map((b) => b.classId));
    const avgPublishedFee =
        publishedBills.length > 0
            ? Math.round(
                publishedBills.reduce((s, b) => s + b.totalAmount, 0) /
                publishedBills.length
            )
            : 0;

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner Header */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Bursary &amp; Fee Schedules
                        </span>
                        {activeSession && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                {activeSession.name}
                            </span>
                        )}
                        {activeTerm && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {activeTerm.name}
                            </span>
                        )}
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        School Bills &amp; Fee Schedules
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Create class-specific fee schedules, itemize tuition and levies, duplicate breakdowns across classes, and publish official PDF invoices to parent portals.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {activeTab === "DRAFT" && (
                        <PublishAllButton draftsCount={readyDraftsCount} />
                    )}
                    <CreateBillDialog
                        sessions={sessions}
                        terms={terms}
                        classes={classes}
                        classArms={classArms}
                    />
                </div>
            </div>

            {/* 4-Card Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                            Draft Templates
                        </p>
                        {emptyDraftsCount > 0 && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                {emptyDraftsCount} Empty
                            </span>
                        )}
                    </div>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                        {draftBills.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        {readyDraftsCount} itemized &amp; ready to publish
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Published Invoices
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-2 tabular-nums">
                        {publishedBills.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        Live on Parent Portal dashboards
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                        Classes Covered
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                        {coveredClassIds.size}
                        <span className="text-sm sm:text-base font-bold text-slate-600">
                            {" "}
                            / {classes.length}
                        </span>
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        Active classes with published bills
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-sky-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                        Average Published Bill
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">
                        ₦{avgPublishedFee.toLocaleString()}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 mt-1">
                        Mean schedule value across published classes
                    </p>
                </div>
            </div>

            {/* Segmented Sub-Sections Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex items-center p-1 rounded-xl bg-primary/[0.06] border border-primary/15 self-start gap-1">
                    <Link
                        href="/admin/bills?status=DRAFT"
                        className={cn(
                            "px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all inline-flex items-center gap-2",
                            activeTab === "DRAFT"
                                ? "bg-primary text-white shadow-sm"
                                : "text-slate-700 hover:text-primary hover:bg-white/80"
                        )}
                    >
                        Draft Templates
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            {draftBills.length}
                        </span>
                    </Link>
                    <Link
                        href="/admin/bills?status=PUBLISHED"
                        className={cn(
                            "px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all inline-flex items-center gap-2",
                            activeTab === "PUBLISHED"
                                ? "bg-primary text-white shadow-sm"
                                : "text-slate-700 hover:text-primary hover:bg-white/80"
                        )}
                    >
                        Published Invoices
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {publishedBills.length}
                        </span>
                    </Link>
                </div>
            </div>

            <BillsTableClient
                bills={displayedBills}
                activeTab={activeTab}
                classes={classes}
                classArms={classArms}
                sessions={sessions}
            />
        </div>
    );
}
