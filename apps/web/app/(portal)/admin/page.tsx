import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, GraduationCap, FileText, Plus, BookOpen, Clock, ChevronRight, TrendingUp, UserCheck } from "lucide-react";
import Link from "next/link";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function AdminDashboardPage() {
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

    // Fetch real stats
    const [studentCount, teacherCount, classCount, parentCount, latestStudents, activeSessionData, pendingReportsCount, dbUser] = await Promise.all([
        db.studentProfile.count({ where: { user: { schoolId } } }),
        db.teacherProfile.count({ where: { user: { schoolId } } }),
        db.class.count({ where: { schoolId } }),
        db.parentProfile.count({ where: { schoolId } }),
        db.studentProfile.findMany({
            where: { user: { schoolId } },
            take: 4,
            orderBy: { id: 'desc' },
            include: {
                user: { select: { name: true, email: true } },
                class: { select: { name: true } }
            }
        }),
        (db as any).academicSession.findFirst({
            where: { schoolId, isActive: true },
            include: { terms: { where: { isActive: true } } }
        }),
        db.scoreSubmission.count({
            where: {
                schoolId,
                status: "PENDING"
            }
        }),
        db.user.findUnique({
            where: { id: user.id },
            select: { adminProfile: { select: { roleTitle: true } } }
        })
    ]);

    const activeSession = activeSessionData ? activeSessionData.name : "Not Set";
    const activeTerm = activeSessionData?.terms?.[0] ? activeSessionData.terms[0].name : "Not Set";
    
    // Fallback to "Admin" if no specific role is designated
    const roleTitle = dbUser?.adminProfile?.roleTitle || "Admin";

    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            {/* Hero Section */}
            <div className="relative overflow-hidden rounded-2xl bg-white border-2 border-primary shadow-sm text-slate-900 p-6 md:p-8">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                            Welcome Back, {roleTitle}!
                        </h1>
                        <p className="text-slate-600 mt-2 text-lg font-medium max-w-xl">
                            Here is what's happening in your school today.
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-4">
                            <div className="px-2.5 py-1 md:px-3 rounded-full bg-primary/10 text-primary text-[10px] md:text-xs font-bold uppercase tracking-widest border border-primary/20 flex items-center shadow-sm truncate max-w-[200px]">
                                Session: {activeSession}
                            </div>
                            <div className="px-2.5 py-1 md:px-3 rounded-full bg-emerald-50 text-emerald-700 text-[10px] md:text-xs font-bold uppercase tracking-widest border border-emerald-200 flex items-center shadow-sm truncate max-w-[200px]">
                                Term: {activeTerm}
                            </div>
                            <div className="px-2.5 py-1 md:px-3 rounded-full bg-blue-50 text-blue-700 text-[10px] md:text-xs font-bold uppercase tracking-widest border border-blue-200 flex items-center shadow-sm shrink-0">
                                Students: {studentCount}
                            </div>
                            <div className="px-2.5 py-1 md:px-3 rounded-full bg-purple-50 text-purple-700 text-[10px] md:text-xs font-bold uppercase tracking-widest border border-purple-200 flex items-center shadow-sm shrink-0">
                                Classes: {classCount}
                            </div>
                            <div className="px-2.5 py-1 md:px-3 rounded-full bg-sky-50 text-sky-700 text-[10px] md:text-xs font-bold uppercase tracking-widest border border-sky-200 flex items-center shadow-sm shrink-0">
                                Parents: {parentCount}
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button className="shadow-md border-none font-semibold transition-all hover:-translate-y-0.5 px-6" asChild>
                            <Link href="/admin/students"><Plus className="mr-2 h-4 w-4" /> Add Student</Link>
                        </Button>
                        <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50 transition-all shadow-sm" asChild>
                            <Link href="/admin/teachers"><Plus className="mr-2 h-4 w-4" /> Add Teacher</Link>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Stats Overview */}
            <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between space-y-0 pb-3 gap-2">
                            <CardTitle className="text-[11px] sm:text-xs md:text-sm font-semibold text-slate-500 uppercase tracking-wider leading-tight">Total Students</CardTitle>
                            <div className="p-2 bg-blue-50 group-hover:bg-blue-100 transition-colors text-blue-600 rounded-lg shrink-0">
                                <GraduationCap className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-bold text-slate-900 tracking-tight truncate min-w-0">{studentCount.toLocaleString()}</div>
                        <div className="flex items-center mt-2 sm:mt-3 text-[11px] sm:text-xs md:text-sm font-medium text-slate-500 truncate min-w-0">
                            Active enrollments
                        </div>
                    </CardContent>
                </Card>
                
                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between space-y-0 pb-3 gap-2">
                            <CardTitle className="text-[11px] sm:text-xs md:text-sm font-semibold text-slate-500 uppercase tracking-wider leading-tight">Total Teachers</CardTitle>
                            <div className="p-2 bg-emerald-50 group-hover:bg-emerald-100 transition-colors text-emerald-600 rounded-lg shrink-0">
                                <Users className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-bold text-slate-900 tracking-tight truncate min-w-0">{teacherCount.toLocaleString()}</div>
                        <div className="flex items-center mt-2 sm:mt-3 text-[11px] sm:text-xs md:text-sm font-medium text-slate-500 truncate min-w-0">
                            Academic faculty
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between space-y-0 pb-3 gap-2">
                            <CardTitle className="text-[11px] sm:text-xs md:text-sm font-semibold text-slate-500 uppercase tracking-wider leading-tight">Total Classes</CardTitle>
                            <div className="p-2 bg-purple-50 group-hover:bg-purple-100 transition-colors text-purple-600 rounded-lg shrink-0">
                                <BookOpen className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-bold text-slate-900 tracking-tight truncate min-w-0">{classCount.toLocaleString()}</div>
                        <div className="flex items-center mt-2 sm:mt-3 text-[11px] sm:text-xs md:text-sm font-medium text-slate-500 truncate min-w-0">
                            Active class groups
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between space-y-0 pb-3 gap-2">
                            <CardTitle className="text-[11px] sm:text-xs md:text-sm font-semibold text-slate-500 uppercase tracking-wider leading-tight">Total Parents</CardTitle>
                            <div className="p-2 bg-sky-50 group-hover:bg-sky-100 transition-colors text-sky-600 rounded-lg shrink-0">
                                <UserCheck className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-bold text-slate-900 tracking-tight truncate min-w-0">{parentCount.toLocaleString()}</div>
                        <div className="flex items-center mt-2 sm:mt-3 text-[11px] sm:text-xs md:text-sm font-medium text-slate-500 truncate min-w-0">
                            Registered guardians
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                    <CardContent className="p-4 sm:p-5">
                        <div className="flex items-center justify-between space-y-0 pb-3 gap-2">
                            <CardTitle className="text-[11px] sm:text-xs md:text-sm font-semibold text-slate-500 uppercase tracking-wider leading-tight">Score Approvals</CardTitle>
                            <div className="p-2 bg-amber-50 group-hover:bg-amber-100 transition-colors text-amber-600 rounded-lg shrink-0">
                                <FileText className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-bold text-slate-900 tracking-tight truncate min-w-0">{pendingReportsCount}</div>
                        <div className="flex items-center mt-2 sm:mt-3 text-[11px] sm:text-xs md:text-sm font-medium text-amber-600 truncate min-w-0">
                            Pending approval
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Tables Section */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
                <Card className="col-span-4 shadow-sm border-slate-200 overflow-hidden">
                    <CardHeader className="border-b bg-white rounded-t-xl px-5 py-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-slate-100 rounded-md">
                                    <Clock className="h-5 w-5 text-slate-600" />
                                </div>
                                <div>
                                    <CardTitle className="text-lg font-bold text-slate-900">Recent Activity</CardTitle>
                                    <CardDescription>Latest actions taken by staff.</CardDescription>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" className="text-primary font-medium" asChild>
                                <Link href="/admin/students">View All</Link>
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-100">
                                    <TableHead className="font-semibold text-slate-500 py-3 px-4 uppercase text-xs tracking-wider">Action</TableHead>
                                    <TableHead className="font-semibold text-slate-500 py-3 px-4 uppercase text-xs tracking-wider">User</TableHead>
                                    <TableHead className="font-semibold text-slate-500 py-3 px-4 uppercase text-xs tracking-wider text-right">Date</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {latestStudents.length > 0 ? latestStudents.map((profile: any, i: number) => (
                                    <TableRow key={i} className="hover:bg-slate-50 transition-colors border-b border-slate-100">
                                        <TableCell className="font-medium text-slate-900 px-4 py-3">Student Enrolled</TableCell>
                                        <TableCell className="text-slate-600 px-4 py-3">{profile.user.name}</TableCell>
                                        <TableCell className="text-muted-foreground text-right px-4 py-3 text-sm">Recently</TableCell>
                                    </TableRow>
                                )) : (
                                    <TableRow>
                                        <TableCell colSpan={3} className="text-center py-6 text-slate-500">No recent activity detected.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                <Card className="col-span-3 shadow-sm border-slate-200 overflow-hidden">
                    <CardHeader className="border-b bg-white rounded-t-xl px-5 py-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-slate-100 rounded-md">
                                    <Users className="h-5 w-5 text-slate-600" />
                                </div>
                                <div>
                                    <CardTitle className="text-lg font-bold text-slate-900">Student Directory</CardTitle>
                                    <CardDescription>Active student registry.</CardDescription>
                                </div>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0 flex flex-col h-full">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-100">
                                    <TableHead className="font-semibold text-slate-500 py-3 px-4 uppercase text-xs tracking-wider">Name</TableHead>
                                    <TableHead className="font-semibold text-slate-500 py-3 px-4 uppercase text-xs tracking-wider">Class</TableHead>
                                    <TableHead className="font-semibold text-slate-500 py-3 px-4 uppercase text-xs tracking-wider text-right">Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {latestStudents.length > 0 ? latestStudents.map((profile: any, i: number) => (
                                    <TableRow key={i} className="hover:bg-slate-50 transition-colors border-b border-slate-100 cursor-pointer group">
                                        <TableCell className="font-semibold text-slate-900 px-4 py-3 group-hover:text-primary transition-colors">{profile.user.name}</TableCell>
                                        <TableCell className="text-slate-600 font-medium px-4 py-3">{profile.class.name}</TableCell>
                                        <TableCell className="text-right px-4 py-3">
                                            <div className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border-emerald-200">
                                                {profile.status}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                )) : (
                                    <TableRow>
                                        <TableCell colSpan={3} className="text-center py-6 text-slate-500">No students enrolled.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        <div className="p-4 bg-slate-50 mt-auto border-t text-center">
                            <Button variant="ghost" className="text-primary font-semibold hover:bg-primary/10" asChild>
                                <Link href="/admin/students">View all {studentCount} students <ChevronRight className="h-4 w-4 ml-1" /></Link>
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

