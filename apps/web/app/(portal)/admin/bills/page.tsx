import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Receipt, Plus, Eye, Calendar, BookOpen, Clock, FileText } from "lucide-react";
import Link from "next/link";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CreateBillDialog } from "./create-bill-dialog";

interface AdminBillsPageProps {
    searchParams: Promise<{ status?: string }>;
}

export default async function AdminBillsPage({ searchParams }: AdminBillsPageProps) {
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
    const resolvedParams = await searchParams;
    const activeTab = resolvedParams.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";

    // Fetch active session and term to use as defaults in creation dialog
    const [sessions, terms, classes, classArms, bills] = await Promise.all([
        db.academicSession.findMany({ where: { schoolId }, orderBy: { name: "desc" } }),
        db.academicTerm.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
        db.class.findMany({ where: { schoolId, status: "ACTIVE" }, orderBy: { name: "asc" } }),
        db.classArm.findMany({ where: { class: { schoolId } }, orderBy: { name: "asc" } }),
        db.schoolBill.findMany({
            where: { schoolId },
            include: {
                class: { select: { name: true } },
                classArm: { select: { name: true } },
                term: { select: { name: true } },
                session: { select: { name: true } },
                items: { select: { amount: true } }
            },
            orderBy: { createdAt: "desc" }
        })
    ]);

    // Split bills by status
    const draftBills = bills.filter(b => b.status === "DRAFT");
    const publishedBills = bills.filter(b => b.status === "PUBLISHED");
    const displayedBills = activeTab === "PUBLISHED" ? publishedBills : draftBills;

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
                        <Receipt className="h-8 w-8 text-primary animate-pulse" /> School Bills &amp; Fees
                    </h1>
                    <p className="text-slate-500 mt-2 font-medium italic">Configure, publish and manage fee breakdown templates for different classes.</p>
                </div>
                <CreateBillDialog
                    sessions={sessions}
                    terms={terms}
                    classes={classes}
                    classArms={classArms}
                />
            </div>

            {/* Tabs Selector */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-px">
                <Link
                    href="/admin/bills?status=DRAFT"
                    className={`pb-4 px-6 font-black uppercase tracking-widest text-[11px] border-b-2 transition-all flex items-center gap-2 ${
                        activeTab === "DRAFT"
                            ? "border-primary text-primary"
                            : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                >
                    Draft Templates
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        activeTab === "DRAFT" ? "bg-primary/10 text-primary" : "bg-slate-100 text-slate-500"
                    }`}>
                        {draftBills.length}
                    </span>
                </Link>
                <Link
                    href="/admin/bills?status=PUBLISHED"
                    className={`pb-4 px-6 font-black uppercase tracking-widest text-[11px] border-b-2 transition-all flex items-center gap-2 ${
                        activeTab === "PUBLISHED"
                            ? "border-primary text-primary"
                            : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                >
                    Published Invoices
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        activeTab === "PUBLISHED" ? "bg-primary/10 text-primary" : "bg-slate-100 text-slate-500"
                    }`}>
                        {publishedBills.length}
                    </span>
                </Link>
            </div>

            {/* Bills List Card */}
            <Card className="rounded-3xl border-slate-100 shadow-sm overflow-hidden text-slate-900">
                <CardHeader className="bg-white border-b px-8 py-6">
                    <CardTitle className="text-xl font-black">
                        {activeTab === "DRAFT" ? "Draft Fee Schedules" : "Published Fee Schedules"}
                    </CardTitle>
                    <CardDescription className="font-semibold text-slate-500 italic">
                        {activeTab === "DRAFT" 
                            ? "Configure, add fee items, and prepare templates before publishing." 
                            : "Published schedules are active and viewable by parents."}
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 border-b border-slate-100">
                                <TableHead className="font-semibold text-slate-500 py-4 px-8 uppercase text-xs tracking-wider">Bill Title</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-xs tracking-wider">Target Class</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-xs tracking-wider">Session &amp; Term</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-xs tracking-wider">Total Amount</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-xs tracking-wider">Status</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-8 uppercase text-xs tracking-wider text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {displayedBills.length > 0 ? (
                                displayedBills.map((bill) => {
                                    const totalAmount = bill.items.reduce((sum, item) => sum + item.amount, 0);

                                    return (
                                        <TableRow key={bill.id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-100">
                                            <TableCell className="font-bold text-slate-900 px-8 py-5">
                                                <div className="flex flex-col">
                                                    <span className="text-sm">{bill.title}</span>
                                                    {bill.description && (
                                                        <span className="text-xs text-slate-400 font-normal truncate max-w-xs">{bill.description}</span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-slate-700 font-medium px-6 py-5">
                                                <span className="bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider">
                                                    {bill.class.name} {bill.classArm ? ` - ${bill.classArm.name}` : ""}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-slate-600 font-medium px-6 py-5">
                                                <div className="flex flex-col text-xs text-slate-500 gap-1">
                                                    <span className="flex items-center gap-1 font-semibold text-slate-700">
                                                        <Calendar className="h-3 w-3 text-slate-400" /> {bill.session.name}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <BookOpen className="h-3 w-3 text-slate-400" /> {bill.term.name}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="font-extrabold text-slate-900 px-6 py-5">
                                                ₦{totalAmount.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="px-6 py-5">
                                                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                                                    bill.status === "PUBLISHED"
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : "bg-amber-50 text-amber-700 border-amber-200"
                                                }`}>
                                                    {bill.status}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right px-8 py-5">
                                                <Button size="sm" variant="outline" className="h-9 px-4 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 transition-all font-bold gap-1.5" asChild>
                                                    <Link href={`/admin/bills/${bill.id}`}>
                                                        <Eye className="h-4 w-4" /> Manage
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center py-12 px-8 text-slate-500 italic">
                                        <div className="flex flex-col items-center justify-center space-y-3">
                                            <Receipt className="h-10 w-10 text-slate-300" />
                                            <div>
                                                <p className="font-bold text-slate-700">
                                                    No {activeTab === "DRAFT" ? "Drafts" : "Published Bills"} Found
                                                </p>
                                                <p className="text-xs text-slate-400 font-medium">
                                                    {activeTab === "DRAFT" 
                                                        ? 'Click "Create Bill Template" to configure a draft fee schedule.' 
                                                        : 'Publish your draft templates to view them here.'}
                                                </p>
                                            </div>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
