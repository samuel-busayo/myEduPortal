import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BillEditor } from "./bill-editor";
import { cn } from "@/lib/utils";

interface BillDetailPageProps {
    params: Promise<{ id: string }>;
}

export default async function BillDetailPage({ params }: BillDetailPageProps) {
    const { id } = await params;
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

    const [bill, previouslyUsedItems, classes, classArms] = await Promise.all([
        db.schoolBill.findFirst({
            where: { id, schoolId },
            include: {
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                term: { select: { name: true } },
                session: { select: { name: true } },
                items: {
                    select: { id: true, name: true, amount: true },
                    orderBy: { createdAt: "asc" },
                },
                school: {
                    select: {
                        name: true,
                        themePrimary: true,
                        themeSecondary: true,
                        logoUrl: true,
                        email: true,
                        reportSettings: {
                            select: {
                                address: true,
                                telephone: true,
                                email: true,
                            },
                        },
                    },
                },
            },
        }),
        db.billItem.findMany({
            where: { bill: { schoolId } },
            select: { name: true },
            distinct: ["name"],
        }),
        db.class.findMany({
            where: { schoolId, status: "ACTIVE" },
            orderBy: { name: "asc" },
        }),
        db.classArm.findMany({
            where: { class: { schoolId } },
            orderBy: { name: "asc" },
        }),
    ]);

    if (!bill) {
        return (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
                <div>
                    <h2 className="text-base font-bold text-slate-900">
                        Bill Schedule Not Found
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                        The requested fee schedule may have been deleted or belongs to another institution.
                    </p>
                </div>
                <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-lg border-slate-200 text-xs font-semibold"
                >
                    <Link href="/admin/bills">← Return to School Bills</Link>
                </Button>
            </div>
        );
    }

    const previousItemSuggestions = previouslyUsedItems.map(
        (item) => item.name
    );
    const initialTotal = bill.items.reduce((s, item) => s + item.amount, 0);
    const isPublished = bill.status === "PUBLISHED";

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner Header */}
            <div className="rounded-3xl bg-white shadow-sm p-6 md:p-8 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-primary/15">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                            href={`/admin/bills?status=${bill.status}`}
                            className="inline-flex items-center h-9 px-3.5 rounded-xl border border-primary/25 hover:border-primary/50 bg-white hover:bg-primary/5 text-xs sm:text-sm font-bold text-primary transition-colors"
                        >
                            ← Back to {isPublished ? "Published Invoices" : "Draft Templates"}
                        </Link>
                        <span className="text-slate-300 text-xs">/</span>
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Fee Schedule Itemization
                        </span>
                    </div>

                    <span
                        className={cn(
                            "inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider border",
                            isPublished
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                        )}
                    >
                        {bill.status}
                    </span>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="space-y-1.5">
                        <h1 className="text-2xl md:text-3xl lg:text-4xl font-black tracking-tight text-slate-900">
                            {bill.title}
                        </h1>
                        <p className="text-sm md:text-base text-slate-700 font-medium leading-relaxed max-w-2xl">
                            Configure itemized tuition and levy charges, duplicate this breakdown to other classes, or export the official PDF invoice.
                        </p>
                    </div>
                </div>
            </div>

            {/* 4-Card Context Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary">
                        Target Cohort
                    </p>
                    <p className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                        {bill.class.name}
                        {bill.classArm ? ` — ${bill.classArm.name}` : " (All Arms)"}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-indigo-700">
                        Academic Session
                    </p>
                    <p className="text-xl sm:text-2xl font-black text-indigo-950 mt-2">
                        {bill.session.name}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-sky-600 shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-sky-700">
                        Academic Term
                    </p>
                    <p className="text-xl sm:text-2xl font-black text-sky-950 mt-2">
                        {bill.term.name}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-700">
                        Saved Schedule Total
                    </p>
                    <p className="text-xl sm:text-2xl font-black text-emerald-950 mt-2 tabular-nums">
                        ₦{initialTotal.toLocaleString()} ({bill.items.length} items)
                    </p>
                </div>
            </div>

            <BillEditor
                bill={bill}
                previousItemSuggestions={previousItemSuggestions}
                classes={classes}
                classArms={classArms}
            />
        </div>
    );
}
