import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, UploadCloud, FileText, CheckCircle2, ChevronDown, ListFilter, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function TeacherDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;
    
    if (user.role !== "TEACHER") {
        redirect("/login");
    }

    // Fetch Teacher Profile and their Classes
    const teacherProfile = await db.teacherProfile.findUnique({
        where: { userId: user.id },
        include: {
            classes: {
                include: {
                    _count: { select: { students: true } },
                    students: {
                        include: {
                            user: { select: { name: true } }
                        }
                    }
                }
            }
        }
    });

    if (!teacherProfile) {
        return <div className="p-10 font-bold text-rose-500">Error: Teacher profile not found.</div>;
    }

    const activeClass = teacherProfile.classes[0]; // Take the first class for the dashboard highlight

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            {/* Header & Quick Actions */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Teacher Workspace</h1>
                    <p className="text-slate-500 mt-2 font-medium">Input scores and generate reports for <span className="text-primary font-bold">{user.name}</span></p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" className="shadow-sm border-slate-200 hover:bg-slate-50 font-medium">
                        <UploadCloud className="mr-2 h-4 w-4 text-primary" /> Upload CA
                    </Button>
                    <Button variant="outline" className="shadow-sm border-slate-200 hover:bg-slate-50 font-medium">
                        <UploadCloud className="mr-2 h-4 w-4 text-primary" /> Upload Exam
                    </Button>
                    <Button className="bg-primary text-white hover:bg-primary/95 shadow-md font-medium transition-all hover:-translate-y-0.5">
                        <FileText className="mr-2 h-4 w-4" /> Process Term Report
                    </Button>
                </div>
            </div>

            {/* Active Class Highlight */}
            {activeClass ? (
                <div className="bg-secondary rounded-2xl p-5 md:p-6 shadow-lg relative overflow-hidden text-white">
                    <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                        <div className="flex items-center gap-4">
                            <div className="h-12 w-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner">
                                <Users className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <p className="text-white/80 font-semibold uppercase tracking-wider text-xs mb-1">Active Class Assignment</p>
                                <h2 className="text-3xl font-black tracking-tight drop-shadow-sm">{activeClass.name}</h2>
                            </div>
                        </div>
                        
                        <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-3 flex flex-col items-center justify-center min-w-[120px] shadow-sm">
                            <div className="text-2xl font-bold">{activeClass._count.students}</div>
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-white/80 mt-1">Total Students</div>
                        </div>
                    </div>

                    {/* Subtle Decorative Elements */}
                    <div className="absolute right-0 top-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />
                    <div className="absolute left-1/2 bottom-0 w-48 h-48 bg-black/10 rounded-full blur-2xl translate-y-1/2 pointer-events-none" />
                </div>
            ) : (
                <div className="bg-slate-100 rounded-2xl p-10 text-center border-2 border-dashed border-slate-300">
                    <p className="text-slate-500 font-bold">No classes currently assigned to you. Please contact the administrator.</p>
                </div>
            )}

            {/* Score Input Matrix */}
            <Card className="shadow-sm border-slate-200 overflow-hidden rounded-2xl">
                <CardHeader className="border-b bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-3">
                            Score Input Matrix
                            <span className="text-xs font-bold bg-primary/10 text-primary px-2.5 py-1 rounded-md uppercase tracking-wide">
                                All Students
                            </span>
                        </CardTitle>
                        <CardDescription className="font-medium mt-1 text-slate-500">
                            Updates automatically save when you move to the next field.
                        </CardDescription>
                    </div>
                    
                    <Button variant="outline" size="sm" className="h-9 font-medium text-slate-600">
                        <ListFilter className="w-4 h-4 mr-2" /> Filter & Sort
                    </Button>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-100">
                                <TableHead className="font-bold text-slate-600 py-3 px-4 uppercase text-[11px] tracking-wider">Student Name</TableHead>
                                <TableHead className="font-bold text-slate-600 py-3 px-4 uppercase text-[11px] tracking-wider w-32 text-center">CA Score / 40</TableHead>
                                <TableHead className="font-bold text-slate-600 py-3 px-4 uppercase text-[11px] tracking-wider w-32 text-center">Exam Score / 60</TableHead>
                                <TableHead className="font-bold text-slate-600 py-3 px-4 uppercase text-[11px] tracking-wider text-center">Status</TableHead>
                                <TableHead className="text-right font-bold text-slate-600 py-3 px-4 uppercase text-[11px] tracking-wider w-24">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {activeClass && activeClass.students.length > 0 ? (
                                activeClass.students.map((student: any, idx: number) => (
                                    <TableRow key={idx} className="hover:bg-slate-50 transition-colors border-b border-slate-100 group">
                                        <TableCell className="font-semibold text-slate-900 px-4 py-3.5 group-hover:text-primary transition-colors">
                                            {student.user.name}
                                        </TableCell>
                                        <TableCell className="px-4 py-2">
                                            <div className="relative flex items-center justify-center">
                                                <Input 
                                                    placeholder="--" 
                                                    className="h-9 w-16 border-slate-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-primary px-1 text-center font-bold text-slate-800 bg-white shadow-sm transition-all text-sm rounded-lg" 
                                                />
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-2">
                                            <div className="relative flex items-center justify-center">
                                                <Input 
                                                    placeholder="--" 
                                                    className="h-9 w-16 border-slate-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-primary px-1 text-center font-bold text-slate-800 bg-white shadow-sm transition-all text-sm rounded-lg" 
                                                />
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center px-4 py-3.5">
                                            <div className={`inline-flex items-center justify-center rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border-slate-200`}>
                                                {student.status}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right px-4 py-3.5">
                                            <Button size="sm" variant="ghost" className="h-8 font-bold text-slate-400 opacity-0 group-hover:opacity-100 group-hover:text-primary hover:bg-primary/10 transition-all text-xs">
                                                Save
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center py-10 text-slate-500 font-medium italic">
                                        {activeClass ? "No students in this class yet." : "No active class to display students."}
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
