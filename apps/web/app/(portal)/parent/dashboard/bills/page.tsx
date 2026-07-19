import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Receipt, Calendar, BookOpen, GraduationCap, AlertCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ExportBillPdf } from "@/app/(portal)/admin/bills/[id]/export-bill-pdf";

export default async function ParentBillsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;

    if (user.role !== "PARENT") {
        redirect("/login");
    }

    // 1. Fetch parent profile along with their linked children
    const parentProfile = await db.parentProfile.findUnique({
        where: { userId: user.id },
        include: {
            students: {
                include: {
                    class: { select: { name: true } },
                    classArm: { select: { name: true } }
                }
            }
        }
    });

    if (!parentProfile) {
        return (
            <div className="p-10 text-center font-bold text-rose-500">
                Error: Parent profile context could not be resolved.
            </div>
        );
    }

    const students = parentProfile.students;

    // 2. Fetch published bills for each child's class configuration
    // We map over each student to get their corresponding class bills
    const studentBillsMap = await Promise.all(
        students.map(async (student) => {
            const bills = await db.schoolBill.findMany({
                where: {
                    schoolId: student.schoolId,
                    classId: student.classId,
                    OR: [
                        { classArmId: student.classArmId }, // Specific Arm Bill
                        { classArmId: null }               // General Class Bill
                    ],
                    status: "PUBLISHED"
                },
                include: {
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    term: { select: { name: true } },
                    session: { select: { name: true } },
                    items: { select: { name: true, amount: true }, orderBy: { createdAt: "asc" } },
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
                },
                orderBy: { createdAt: "desc" }
            });
            return { student, bills };
        })
    );

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            {/* Header */}
            <div className="pb-6 border-b border-slate-200">
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
                    <Receipt className="h-8 w-8 text-primary" /> School Fee Invoices
                </h1>
                <p className="text-slate-500 mt-2 font-medium italic">View fee statements and itemizations for your ward(s) and download invoice schedules.</p>
            </div>

            {students.length === 0 ? (
                <Card className="rounded-3xl border-slate-100 shadow-sm p-8 text-center text-slate-500 italic max-w-2xl mx-auto mt-6">
                    <div className="flex flex-col items-center justify-center space-y-3">
                        <AlertCircle className="h-10 w-10 text-slate-300 animate-bounce" />
                        <div>
                            <p className="font-bold text-slate-700">No Wards Linked</p>
                            <p className="text-xs text-slate-400 font-medium mt-1">Please link your children on the main dashboard to view their billing sheets.</p>
                        </div>
                    </div>
                </Card>
            ) : (
                <div className="space-y-10">
                    {studentBillsMap.map(({ student, bills }) => {
                        return (
                            <div key={student.id} className="space-y-6">
                                {/* Student Info Header Banner */}
                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-primary/10 text-primary rounded-xl">
                                            <GraduationCap className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-black text-slate-900">
                                                {student.firstName} {student.lastName}
                                            </h3>
                                            <p className="text-xs text-slate-500 font-medium">
                                                Admission Number: <span className="font-mono font-bold text-slate-700">{student.admissionNumber}</span> | Class: <span className="font-bold">{student.class.name} {student.classArm ? `(${student.classArm.name})` : ""}</span>
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-xs font-bold uppercase tracking-wider bg-slate-200 text-slate-700 px-3 py-1 rounded-full w-fit">
                                        {bills.length} Bill(s) Published
                                    </div>
                                </div>

                                {/* List of bills for this student */}
                                {bills.length > 0 ? (
                                    <div className="grid gap-6">
                                        {bills.map((bill) => {
                                            const totalAmount = bill.items.reduce((sum, item) => sum + item.amount, 0);

                                            return (
                                                <Card key={bill.id} className="rounded-3xl border-slate-200 shadow-sm overflow-hidden text-slate-900">
                                                    <CardHeader className="bg-white border-b px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                        <div>
                                                            <CardTitle className="text-base font-extrabold flex items-center gap-2">
                                                                <Receipt className="h-4.5 w-4.5 text-primary" /> {bill.title}
                                                            </CardTitle>
                                                            <div className="flex items-center gap-3 text-xs font-medium text-slate-500 mt-1">
                                                                <span className="flex items-center gap-1">
                                                                    <Calendar className="h-3 w-3" /> {bill.session.name}
                                                                </span>
                                                                <span className="flex items-center gap-1">
                                                                    <BookOpen className="h-3 w-3" /> {bill.term.name}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <ExportBillPdf bill={bill} />
                                                    </CardHeader>
                                                    <CardContent className="p-0">
                                                        <div className="px-6 py-4 bg-slate-50/50 border-b text-xs text-slate-500 leading-relaxed font-semibold">
                                                            {bill.description || "Invoice breakdown for this academic term."}
                                                        </div>
                                                        <Table>
                                                            <TableHeader>
                                                                <TableRow className="bg-white border-b border-slate-100">
                                                                    <TableHead className="font-semibold text-slate-500 py-3 px-6 text-xs uppercase tracking-wider w-12">#</TableHead>
                                                                    <TableHead className="font-semibold text-slate-500 py-3 px-6 text-xs uppercase tracking-wider">Fee Description</TableHead>
                                                                    <TableHead className="font-semibold text-slate-500 py-3 px-6 text-xs uppercase tracking-wider text-right">Amount</TableHead>
                                                                </TableRow>
                                                            </TableHeader>
                                                            <TableBody>
                                                                {bill.items.map((item, index) => (
                                                                    <TableRow key={index} className="hover:bg-slate-50/20 border-b border-slate-100/50">
                                                                        <TableCell className="text-slate-400 font-bold px-6 py-3.5 text-xs text-center">{index + 1}</TableCell>
                                                                        <TableCell className="font-bold text-slate-800 px-6 py-3.5 text-sm uppercase">{item.name}</TableCell>
                                                                        <TableCell className="font-extrabold text-slate-900 px-6 py-3.5 text-sm text-right">₦{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</TableCell>
                                                                    </TableRow>
                                                                ))}
                                                                {/* Summary Total Row */}
                                                                <TableRow className="bg-slate-50/80 font-bold hover:bg-slate-50/80">
                                                                    <TableCell colSpan={2} className="px-6 py-4 text-sm font-black uppercase text-slate-500 tracking-wider">Total Amount Due</TableCell>
                                                                    <TableCell className="px-6 py-4 text-base font-black text-right text-primary">₦{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</TableCell>
                                                                </TableRow>
                                                            </TableBody>
                                                        </Table>
                                                    </CardContent>
                                                </Card>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="p-8 border border-dashed rounded-2xl text-center text-xs text-slate-400 font-medium italic">
                                        No bills published for {student.firstName}'s class configuration at this time.
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
