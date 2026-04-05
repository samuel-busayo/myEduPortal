import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, UploadCloud, FileText, Save, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function TeacherDashboardPage() {
    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Teacher Dashboard</h1>
                    <p className="text-slate-500 mt-1">Manage classes and input scores effortlessly.</p>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <Card className="shadow-sm border-blue-100 bg-blue-50/50">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-semibold text-blue-800">Class Assigned</CardTitle>
                        <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                            <Users className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-900">SS2 Science</div>
                        <p className="text-xs text-slate-500 font-medium mt-1">Total: 32 Students Enrolled</p>
                    </CardContent>
                </Card>
                
                <div className="flex flex-col sm:flex-row gap-3 py-2 items-end justify-start sm:justify-end">
                    <Button variant="outline" className="shadow-sm w-full sm:w-auto">
                        <UploadCloud className="mr-2 h-4 w-4" /> Bulk Upload CA
                    </Button>
                    <Button variant="outline" className="shadow-sm w-full sm:w-auto">
                        <UploadCloud className="mr-2 h-4 w-4" /> Bulk Upload Exam
                    </Button>
                    <Button className="w-full sm:w-auto bg-secondary text-secondary-foreground hover:bg-secondary/90 shadow-sm border border-secondary">
                        <FileText className="mr-2 h-4 w-4" /> Generate Class Report
                    </Button>
                </div>
            </div>

            <Card className="shadow-sm">
                <CardHeader className="border-b bg-slate-50/50 rounded-t-lg flex flex-row items-center justify-between py-4">
                    <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                            SSline Score Input <span className="text-xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded ml-2">Physics</span>
                        </CardTitle>
                        <CardDescription className="mt-1">Input scores directly into the cells. Saves are automatic.</CardDescription>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50">
                                <TableHead className="font-semibold text-slate-600">Student Name</TableHead>
                                <TableHead className="font-semibold text-slate-600 w-32">CA Score</TableHead>
                                <TableHead className="font-semibold text-slate-600 w-32">Exam Score</TableHead>
                                <TableHead className="font-semibold text-slate-600">Status</TableHead>
                                <TableHead className="text-right font-semibold text-slate-600 w-24">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                <TableCell className="font-medium text-slate-900">Jane Doe</TableCell>
                                <TableCell>
                                    <Input defaultValue="15" className="h-8 border-slate-300 focus-visible:ring-primary focus-visible:border-primary px-2 text-center" />
                                </TableCell>
                                <TableCell>
                                    <Input defaultValue="60" className="h-8 border-slate-300 focus-visible:ring-primary focus-visible:border-primary px-2 text-center" />
                                </TableCell>
                                <TableCell>
                                    <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-200">
                                        <CheckCircle2 className="h-3 w-3 mr-1" />
                                        Complete
                                    </div>
                                </TableCell>
                                <TableCell className="text-right">
                                    <Button size="sm" variant="ghost" className="h-8 text-primary hover:text-primary hover:bg-primary/10">Save</Button>
                                </TableCell>
                            </TableRow>
                            
                            <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                <TableCell className="font-medium text-slate-900">Mark Johnson</TableCell>
                                <TableCell>
                                    <Input defaultValue="20" className="h-8 border-slate-300 focus-visible:ring-primary focus-visible:border-primary px-2 text-center" />
                                </TableCell>
                                <TableCell>
                                    <Input defaultValue="" placeholder="--" className="h-8 border-slate-300 focus-visible:ring-primary focus-visible:border-primary px-2 text-center" />
                                </TableCell>
                                <TableCell>
                                    <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-amber-50 text-amber-700 border-amber-200">
                                        Pending Exam
                                    </div>
                                </TableCell>
                                <TableCell className="text-right">
                                    <Button size="sm" variant="ghost" className="h-8 text-primary hover:text-primary hover:bg-primary/10">Save</Button>
                                </TableCell>
                            </TableRow>

                            <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                <TableCell className="font-medium text-slate-900">Sarah Williams</TableCell>
                                <TableCell>
                                    <Input defaultValue="" placeholder="--" className="h-8 border-slate-300 focus-visible:ring-primary focus-visible:border-primary px-2 text-center" />
                                </TableCell>
                                <TableCell>
                                    <Input defaultValue="" placeholder="--" className="h-8 border-slate-300 focus-visible:ring-primary focus-visible:border-primary px-2 text-center" />
                                </TableCell>
                                <TableCell>
                                    <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-slate-100 text-slate-600 border-slate-200">
                                        Blank
                                    </div>
                                </TableCell>
                                <TableCell className="text-right">
                                    <Button size="sm" variant="ghost" className="h-8 text-primary hover:text-primary hover:bg-primary/10">Save</Button>
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
