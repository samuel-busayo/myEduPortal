import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, GraduationCap, FileText, Plus, BookOpen, Clock, ChevronRight } from "lucide-react";
import Link from "next/link";

export default function AdminDashboardPage() {
    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Admin Dashboard</h1>
                    <p className="text-slate-500 mt-1">Quick overview and management of your school.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button className="bg-secondary text-secondary-foreground hover:bg-secondary/90 shadow-sm" asChild>
                        <Link href="/admin/students/new"><Plus className="mr-2 h-4 w-4" /> Add Student</Link>
                    </Button>
                    <Button variant="outline" className="shadow-sm">
                        <Plus className="mr-2 h-4 w-4" /> Add Teacher
                    </Button>
                    <Button variant="outline" className="shadow-sm">
                        <FileText className="mr-2 h-4 w-4" /> Generate Report
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <Card className="shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">Total Students</CardTitle>
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                            <GraduationCap className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-slate-900">1,245</div>
                        <p className="text-xs text-emerald-600 font-medium mt-1">+12% from last term</p>
                    </CardContent>
                </Card>
                <Card className="shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">Total Teachers</CardTitle>
                        <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                            <Users className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-slate-900">84</div>
                        <p className="text-xs text-emerald-600 font-medium mt-1">+2 new this month</p>
                    </CardContent>
                </Card>
                <Card className="shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">Total Classes</CardTitle>
                        <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                            <BookOpen className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-slate-900">32</div>
                        <p className="text-xs text-slate-500 font-medium mt-1">Across 6 grades</p>
                    </CardContent>
                </Card>
                <Card className="shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">Reports Generated</CardTitle>
                        <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                            <FileText className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-slate-900">3,640</div>
                        <p className="text-xs text-slate-500 font-medium mt-1">Term 1 processed</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
                <Card className="col-span-4 shadow-sm">
                    <CardHeader className="border-b bg-slate-50/50 rounded-t-lg">
                        <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-slate-500" />
                            <CardTitle className="text-lg">Recent Activity</CardTitle>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 hover:bg-slate-50">
                                    <TableHead className="font-semibold text-slate-600">Action</TableHead>
                                    <TableHead className="font-semibold text-slate-600">User</TableHead>
                                    <TableHead className="font-semibold text-slate-600 text-right">Date</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                    <TableCell className="font-medium text-slate-900">Scores uploaded</TableCell>
                                    <TableCell className="text-slate-600">Mr John</TableCell>
                                    <TableCell className="text-muted-foreground text-right">Today, 10:42 AM</TableCell>
                                </TableRow>
                                <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                    <TableCell className="font-medium text-slate-900">Report generated</TableCell>
                                    <TableCell className="text-slate-600">Mrs Jane (SS2)</TableCell>
                                    <TableCell className="text-muted-foreground text-right">Yesterday</TableCell>
                                </TableRow>
                                <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                    <TableCell className="font-medium text-slate-900">Teacher onboarded</TableCell>
                                    <TableCell className="text-slate-600">Admin</TableCell>
                                    <TableCell className="text-muted-foreground text-right">Oct 12</TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t text-center">
                            <Button variant="link" className="text-primary h-auto p-0">View all activity <ChevronRight className="h-4 w-4 ml-1" /></Button>
                        </div>
                    </CardContent>
                </Card>

                <Card className="col-span-3 shadow-sm">
                    <CardHeader className="border-b bg-slate-50/50 rounded-t-lg">
                        <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-slate-500" />
                            <CardTitle className="text-lg">Student Directory</CardTitle>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 hover:bg-slate-50">
                                    <TableHead className="font-semibold text-slate-600">Name</TableHead>
                                    <TableHead className="font-semibold text-slate-600">Class</TableHead>
                                    <TableHead className="font-semibold text-slate-600 text-right">Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer group">
                                    <TableCell className="font-medium text-slate-900 group-hover:text-primary transition-colors">John Doe</TableCell>
                                    <TableCell className="text-slate-600">SS2</TableCell>
                                    <TableCell className="text-right">
                                        <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-200">
                                            Active
                                        </div>
                                    </TableCell>
                                </TableRow>
                                <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer group">
                                    <TableCell className="font-medium text-slate-900 group-hover:text-primary transition-colors">Sarah Williams</TableCell>
                                    <TableCell className="text-slate-600">JSS1</TableCell>
                                    <TableCell className="text-right">
                                        <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-200">
                                            Active
                                        </div>
                                    </TableCell>
                                </TableRow>
                                <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer group">
                                    <TableCell className="font-medium text-slate-900 group-hover:text-primary transition-colors">Michael Chang</TableCell>
                                    <TableCell className="text-slate-600">SS3</TableCell>
                                    <TableCell className="text-right">
                                        <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-slate-100 text-slate-600 border-slate-200">
                                            Inactive
                                        </div>
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t text-center">
                            <Button variant="link" className="text-primary h-auto p-0">View all 1,245 students <ChevronRight className="h-4 w-4 ml-1" /></Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
