import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Receipt, ArrowLeft, Calendar, BookOpen, GraduationCap, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { BillEditor } from "./bill-editor";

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
        return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school.</div>;
    }

    const schoolId = user.schoolId;

    // Fetch the bill details, suggestions, target classes, and class arms
    const [bill, previouslyUsedItems, classes, classArms] = await Promise.all([
        db.schoolBill.findFirst({
            where: { id, schoolId },
            include: {
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                term: { select: { name: true } },
                session: { select: { name: true } },
                items: { select: { id: true, name: true, amount: true }, orderBy: { createdAt: "asc" } },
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
                                email: true
                            }
                        }
                    }
                }
            }
        }),
        db.billItem.findMany({
            where: { bill: { schoolId } },
            select: { name: true },
            distinct: ["name"]
        }),
        db.class.findMany({ where: { schoolId, status: "ACTIVE" }, orderBy: { name: "asc" } }),
        db.classArm.findMany({ where: { class: { schoolId } }, orderBy: { name: "asc" } })
    ]);

    if (!bill) {
        return (
            <div className="p-10 text-center space-y-4">
                <p className="text-xl font-bold text-rose-500">Bill Template Not Found</p>
                <Button asChild rounded-xl>
                    <Link href="/admin/bills"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Bills</Link>
                </Button>
            </div>
        );
    }

    const previousItemSuggestions = previouslyUsedItems.map(item => item.name);

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            {/* Header Section */}
            <div className="flex items-center gap-4 pb-4 border-b border-slate-200">
                <Button size="icon" variant="ghost" className="h-10 w-10 rounded-xl" asChild>
                    <Link href="/admin/bills">
                        <ArrowLeft className="h-5 w-5 text-slate-600" />
                    </Link>
                </Button>
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
                        <Receipt className="h-8 w-8 text-primary" /> Bill Details
                    </h1>
                    <p className="text-slate-500 mt-1 font-medium italic">Edit line items, publish billing lists, or print as PDF invoices.</p>
                </div>
            </div>

            {/* Quick Summary Grid */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card className="shadow-sm border-slate-100 p-5 flex items-center gap-4">
                    <div className="p-3 bg-blue-50 rounded-2xl text-blue-600 shrink-0">
                        <GraduationCap className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Class Target</p>
                        <p className="text-sm font-bold text-slate-900 mt-1">
                            {bill.class.name} {bill.classArm ? ` - ${bill.classArm.name}` : ""}
                        </p>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 p-5 flex items-center gap-4">
                    <div className="p-3 bg-purple-50 rounded-2xl text-purple-600 shrink-0">
                        <Calendar className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Session</p>
                        <p className="text-sm font-bold text-slate-900 mt-1">{bill.session.name}</p>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 p-5 flex items-center gap-4">
                    <div className="p-3 bg-emerald-50 rounded-2xl text-emerald-600 shrink-0">
                        <BookOpen className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Term</p>
                        <p className="text-sm font-bold text-slate-900 mt-1">{bill.term.name}</p>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 p-5 flex items-center gap-4">
                    <div className="p-3 bg-amber-50 rounded-2xl text-amber-600 shrink-0">
                        <ShieldCheck className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Status</p>
                        <p className="text-sm font-bold text-slate-900 mt-1 uppercase tracking-wider">{bill.status}</p>
                    </div>
                </Card>
            </div>

            {/* Bill Editor / Detail Manager */}
            <div className="grid gap-8 lg:grid-cols-3">
                <div className="lg:col-span-3">
                    <BillEditor 
                        bill={bill} 
                        previousItemSuggestions={previousItemSuggestions}
                        classes={classes}
                        classArms={classArms}
                    />
                </div>
            </div>
        </div>
    );
}
