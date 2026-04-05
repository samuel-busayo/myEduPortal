import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, FileText } from "lucide-react";

export default function StudentDashboardPage() {
    return (
        <div className="space-y-8 max-w-4xl animate-in fade-in duration-500">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Welcome, Alex!</h1>
                <p className="text-slate-500 mt-1">View and download your academic report sheets.</p>
            </div>

            <Card className="shadow-sm">
                <CardHeader className="border-b bg-slate-50/50 rounded-t-lg">
                    <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-slate-500" />
                        <CardTitle className="text-lg">My Reports</CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50">
                                <TableHead className="font-semibold text-slate-600">Term</TableHead>
                                <TableHead className="font-semibold text-slate-600">Class</TableHead>
                                <TableHead className="font-semibold text-slate-600">Date Published</TableHead>
                                <TableHead className="text-right font-semibold text-slate-600">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                <TableCell className="font-medium text-slate-900 shadow-[inset_4px_0_0_0_#10b981]">
                                    1st Term (Current)
                                    <span className="ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                        New
                                    </span>
                                </TableCell>
                                <TableCell className="text-slate-600">SS2</TableCell>
                                <TableCell className="text-slate-500">Jan 2026</TableCell>
                                <TableCell className="text-right">
                                    <Button size="sm" className="bg-secondary text-secondary-foreground hover:bg-secondary/90 shadow-sm border border-secondary">
                                        <Download className="mr-2 h-4 w-4" /> Download Report
                                    </Button>
                                </TableCell>
                            </TableRow>
                            <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                <TableCell className="font-medium text-slate-900">3rd Term</TableCell>
                                <TableCell className="text-slate-600">SS1</TableCell>
                                <TableCell className="text-slate-500">July 2025</TableCell>
                                <TableCell className="text-right">
                                    <Button variant="outline" size="sm" className="shadow-sm">
                                        <Download className="mr-2 h-4 w-4" /> Download PDF
                                    </Button>
                                </TableCell>
                            </TableRow>
                            <TableRow className="even:bg-slate-50 hover:bg-slate-100 transition-colors">
                                <TableCell className="font-medium text-slate-900">2nd Term</TableCell>
                                <TableCell className="text-slate-600">SS1</TableCell>
                                <TableCell className="text-slate-500">April 2025</TableCell>
                                <TableCell className="text-right">
                                    <Button variant="outline" size="sm" className="shadow-sm">
                                        <Download className="mr-2 h-4 w-4" /> Download PDF
                                    </Button>
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
