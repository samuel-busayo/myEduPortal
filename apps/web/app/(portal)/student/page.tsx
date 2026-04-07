import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, FileText, GraduationCap, Award, Calendar, BookOpen } from "lucide-react";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function StudentDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const userSnapshot = session.user as any;
    
    if (userSnapshot.role !== "STUDENT") {
        redirect("/login");
    }

    // Fetch Student Profile
    const studentProfile = await db.studentProfile.findUnique({
        where: { userId: userSnapshot.id },
        include: {
            user: { select: { name: true } },
            class: { select: { name: true } },
            _count: { select: { scores: true } }
        }
    });

    if (!studentProfile) {
        return <div className="p-10 font-bold text-rose-500">Error: Student profile not found.</div>;
    }

    // Fetch Subject counts for the school
    const subjectCount = await db.subject.count({
        where: { schoolId: userSnapshot.schoolId }
    });

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            {/* Header & ID Card */}
            <div className="grid lg:grid-cols-3 gap-6">
                {/* ID Card Widget */}
                <div className="lg:col-span-1 relative bg-primary rounded-3xl overflow-hidden shadow-xl text-white">
                    <div className="absolute top-0 right-0 p-6 pointer-events-none">
                        <div className="h-24 w-24 bg-white/10 rounded-full blur-2xl" />
                    </div>
                    <div className="relative z-10 p-6 h-full flex flex-col justify-between">
                        <div>
                            <div className="flex justify-between items-start mb-5">
                                <div className="h-14 w-14 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20">
                                    <span className="text-xl font-black">
                                        {studentProfile.user.name.substring(0, 2).toUpperCase()}
                                    </span>
                                </div>
                                <div className="bg-secondary text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-sm">
                                    {studentProfile.status}
                                </div>
                            </div>
                            <h2 className="text-2xl font-extrabold tracking-tight mb-2">
                                {studentProfile.user.name.split(' ')[0]} <br /> {studentProfile.user.name.split(' ').slice(1).join(' ')}
                            </h2>
                            <p className="text-white/80 font-medium text-sm">Admission: #{studentProfile.admissionNumber}</p>
                        </div>
                        
                        <div className="mt-8 grid grid-cols-2 gap-4">
                            <div className="bg-white/10 backdrop-blur rounded-xl p-3 border border-white/10">
                                <p className="text-xs text-white/70 uppercase font-semibold mb-1">Class</p>
                                <p className="font-bold text-lg">{studentProfile.class.name}</p>
                            </div>
                            <div className="bg-white/10 backdrop-blur rounded-xl p-3 border border-white/10">
                                <p className="text-xs text-white/70 uppercase font-semibold mb-1">Session</p>
                                <p className="font-bold text-lg">2026/2027</p>
                            </div>
                        </div>
                    </div>
                    
                    {/* Decorative bottom pattern */}
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-secondary via-amber-400 to-secondary" />
                </div>

                {/* Academic Summary */}
                <div className="lg:col-span-2 grid sm:grid-cols-2 gap-6">
                    <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 rounded-3xl group">
                        <CardContent className="p-6 flex flex-col h-full justify-between">
                            <div className="flex items-start justify-between">
                                <div className="space-y-1">
                                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Current Term</p>
                                    <h3 className="text-2xl font-black text-slate-900">1st Term</h3>
                                </div>
                                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl group-hover:scale-110 transition-transform duration-300">
                                    <Calendar className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="mt-5 pt-5 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-sm font-semibold text-slate-600">Status</span>
                                <span className="text-[11px] uppercase tracking-wide font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">Active</span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 rounded-3xl group">
                        <CardContent className="p-6 flex flex-col h-full justify-between">
                            <div className="flex items-start justify-between">
                                <div className="space-y-1">
                                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Registered Subjects</p>
                                    <h3 className="text-2xl font-black text-slate-900">{subjectCount}</h3>
                                </div>
                                <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl group-hover:scale-110 transition-transform duration-300">
                                    <BookOpen className="h-5 w-5" />
                                </div>
                            </div>
                            <div className="mt-5 pt-5 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-sm font-semibold text-slate-600">Performance</span>
                                <span className="text-sm font-bold text-slate-800">{studentProfile._count.scores} Scores recorded</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Reports Card */}
            <Card className="shadow-sm border-slate-200 overflow-hidden rounded-2xl">
                <CardHeader className="border-b bg-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-2.5 bg-secondary/10 rounded-xl">
                            <Award className="h-5 w-5 text-secondary" />
                        </div>
                        <div>
                            <CardTitle className="text-lg font-bold text-slate-900">Academic Reports</CardTitle>
                            <CardDescription className="font-medium mt-1 text-slate-500">History of your term performance sheets.</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-100">
                                <TableHead className="font-bold text-slate-600 py-3 px-6 uppercase text-[11px] tracking-wider">Term / Session</TableHead>
                                <TableHead className="font-bold text-slate-600 py-3 px-4 uppercase text-[11px] tracking-wider">Class</TableHead>
                                <TableHead className="font-bold text-slate-600 py-3 px-4 uppercase text-[11px] tracking-wider">Date Published</TableHead>
                                <TableHead className="text-right font-bold text-slate-600 py-3 px-6 uppercase text-[11px] tracking-wider">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow className="bg-white hover:bg-slate-50 transition-colors border-b border-slate-100 group relative">
                                <TableCell className="font-bold text-slate-900 px-6 py-4" colSpan={4}>
                                    <div className="flex items-center justify-center py-6 text-slate-500 italic"> No reports published yet.</div>
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
