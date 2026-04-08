import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Printer, ChevronRight, BarChart } from "lucide-react";

export default async function ReportsManagementPage() {
    // 1. Authenticate and enforce Tenant Isolation
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;
    
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }
    
    if (!user.schoolId) {
        return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;
    }

    // 2. Fetch classes for this school to display report generation statuses
    const classes = await db.class.findMany({
        where: { schoolId: user.schoolId },
        include: {
            _count: {
                select: { students: true }
            }
        },
        orderBy: { name: 'asc' }
    });

    // 3. Fetch active session and term
    const activeSession = await (db as any).academicSession.findFirst({
        where: { schoolId: user.schoolId, isActive: true },
        include: { terms: { where: { isActive: true } } }
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Academic Reports</h1>
                    <p className="text-slate-500 mt-1">Generate, review, and publish termly report cards for all classes.</p>
                </div>
                <Button className="shadow-md font-bold">
                    <Printer className="mr-2 h-4 w-4" /> Batch Print
                </Button>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <Card className="shadow-sm border-slate-200 rounded-2xl overflow-hidden">
                        <CardHeader className="bg-white border-b px-6 py-5">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                                    <FileText className="h-5 w-5" />
                                </div>
                                <div>
                                    <CardTitle className="text-lg font-bold text-slate-900">Class Report Status</CardTitle>
                                    <CardDescription>Select a class to review individual student broadsheets.</CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            {classes.length === 0 ? (
                                <div className="p-10 text-center text-slate-500">No classes configured yet.</div>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {classes.map((cls: any) => (
                                        <div key={cls.id} className="p-5 hover:bg-slate-50 transition-colors flex items-center justify-between group cursor-pointer">
                                            <div className="flex items-center gap-4">
                                                <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 text-sm">
                                                    {cls.name.substring(0, 2).toUpperCase()}
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-slate-900 group-hover:text-primary transition-colors">{cls.name}</h3>
                                                    <p className="text-sm font-medium text-slate-500">{cls._count.students} Students Enrolled</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 border border-amber-100">
                                                    Pending
                                                </span>
                                                <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-primary transition-colors" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-1">
                    <Card className="shadow-sm border-slate-200 rounded-2xl sticky top-8">
                        <CardHeader className="bg-slate-50/50 border-b px-6 py-5">
                            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                <BarChart className="h-5 w-5 text-primary" /> Term Overview
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 space-y-6">
                            <div>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Active Session</p>
                                <p className="font-black text-slate-900 text-xl">{activeSession ? activeSession.name : "Not Set"}</p>
                            </div>
                            <div>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Current Term</p>
                                <p className="font-black text-slate-900 text-xl">{activeSession?.terms?.[0] ? activeSession.terms[0].name : "Not Set"}</p>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                                <div>
                                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Total Classes</p>
                                    <p className="font-black text-slate-900 text-xl">{classes.length}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Total Enrolled</p>
                                    <p className="font-black text-emerald-600 text-xl">{classes.reduce((sum: number, c: any) => sum + c._count.students, 0)}</p>
                                </div>
                            </div>
                            
                            <div className="pt-4 border-t border-slate-100 space-y-3">
                                <Button className="w-full font-bold bg-slate-900 text-white" disabled>
                                    Publish All Reports
                                </Button>
                                <p className="text-xs text-center text-slate-500 font-medium">Scores must be locked by teachers before publishing.</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
