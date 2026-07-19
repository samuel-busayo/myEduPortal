import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShieldCheck, Plus } from "lucide-react";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CreateAdminForm } from "./create-admin-form";

export default async function AdministratorsPage() {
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

    const schoolId = user.schoolId;

    const admins = await db.user.findMany({
        where: {
            schoolId,
            role: "ADMIN"
        },
        include: {
            adminProfile: true
        },
        orderBy: {
            createdAt: 'asc'
        }
    });

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
                        <ShieldCheck className="h-8 w-8 text-primary" /> Administrators
                    </h1>
                    <p className="text-slate-500 mt-2 font-medium italic">Manage school administrative personnel and roles.</p>
                </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-3">
                {/* Add Admin Form */}
                <div className="lg:col-span-1">
                    <Card className="shadow-sm border-slate-200 sticky top-6">
                        <CardHeader className="bg-slate-50 border-b px-6 py-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Plus className="h-5 w-5 text-primary" /> Add Administrator
                            </CardTitle>
                            <CardDescription>Grant administrative access.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6">
                            <CreateAdminForm />
                        </CardContent>
                    </Card>
                </div>

                {/* Admins List */}
                <div className="lg:col-span-2">
                    <Card className="shadow-sm border-slate-200">
                        <CardHeader className="bg-white border-b px-6 py-5">
                            <CardTitle className="text-xl font-bold">Current Administrators</CardTitle>
                            <CardDescription>All users with administrative access to this portal.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-slate-50 border-b border-slate-100">
                                        <TableHead className="font-semibold text-slate-500 py-3 px-6 uppercase text-xs tracking-wider">Name</TableHead>
                                        <TableHead className="font-semibold text-slate-500 py-3 px-6 uppercase text-xs tracking-wider">Email</TableHead>
                                        <TableHead className="font-semibold text-slate-500 py-3 px-6 uppercase text-xs tracking-wider">Role Title</TableHead>
                                        <TableHead className="font-semibold text-slate-500 py-3 px-6 uppercase text-xs tracking-wider text-right">Added</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {admins.length > 0 ? admins.map((admin) => (
                                        <TableRow key={admin.id} className="hover:bg-slate-50 transition-colors border-b border-slate-100">
                                            <TableCell className="font-bold text-slate-900 px-6 py-4">
                                                {admin.name}
                                                {admin.id === user.id && <span className="ml-2 text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full uppercase tracking-widest">You</span>}
                                            </TableCell>
                                            <TableCell className="text-slate-600 font-medium px-6 py-4">{admin.email}</TableCell>
                                            <TableCell className="px-6 py-4">
                                                <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider border border-slate-200">
                                                    {admin.adminProfile?.roleTitle || "Admin"}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right px-6 py-4 text-sm text-slate-500">
                                                {new Date(admin.createdAt).toLocaleDateString()}
                                            </TableCell>
                                        </TableRow>
                                    )) : (
                                        <TableRow>
                                            <TableCell colSpan={4} className="text-center py-10 text-slate-500">No administrators found.</TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
