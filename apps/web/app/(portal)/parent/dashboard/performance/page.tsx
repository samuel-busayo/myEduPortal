import { prisma as db } from "@/lib/db";
import { compileParentAssessmentAnalytics } from "@/lib/parent-workspace";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { BarChart3, User, Award } from "lucide-react";
import Link from "next/link";
import { ParentAssessmentAnalyticsClient } from "./assessment-analytics-client";

export default async function ParentPerformancePage({
    searchParams,
}: {
    searchParams: Promise<{ studentId?: string }>;
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "PARENT" && user.role !== "SUPERADMIN") redirect("/login");

    const [parent, school] = await Promise.all([
        db.parentProfile.findUnique({
            where: { userId: user.id },
            include: {
                students: {
                    where: { status: "ACTIVE" },
                    include: {
                        school: { select: { id: true, name: true, campusName: true } },
                        class: true,
                        classArm: true,
                    },
                },
            },
        }),
        user.schoolId
            ? db.school.findUnique({
                  where: { id: user.schoolId },
                  select: { themePrimary: true, name: true },
              })
            : Promise.resolve(null),
    ]);

    const schoolThemeColor = school?.themePrimary || "#0284c7";
    const students = parent?.students || [];
    if (students.length === 0) {
        return <div className="p-10 font-bold text-amber-600">No linked student profiles found.</div>;
    }

    const { studentId } = await searchParams;
    const activeStudentId = studentId || students[0]?.id;
    const activeStudent = students.find((s) => s.id === activeStudentId);

    if (!activeStudent) {
        return <div className="p-10 font-bold text-red-500">Student not found.</div>;
    }

    // Fetch termly scores + tests/exams/assignments analytics in parallel
    const [scores, assessmentAnalytics] = await Promise.all([
        db.score.findMany({
            where: { studentId: activeStudent.id },
            include: {
                subject: true,
                session: true,
                term: true,
            },
            orderBy: [{ session: { name: "desc" } }, { term: { name: "asc" } }],
        }),
        compileParentAssessmentAnalytics(activeStudent),
    ]);

    // Helper to calculate standard grade
    const getGrade = (total: number | null) => {
        if (total === null) return { label: "N/A", color: "text-slate-400" };
        if (total >= 75) return { label: "A (Excellent)", color: "text-emerald-600 bg-emerald-50 border-emerald-100" };
        if (total >= 65) return { label: "B (Good)", color: "text-blue-600 bg-blue-50 border-blue-100" };
        if (total >= 55) return { label: "C (Credit)", color: "text-amber-600 bg-amber-50 border-amber-100" };
        if (total >= 45) return { label: "D (Pass)", color: "text-orange-600 bg-orange-50 border-orange-100" };
        if (total >= 40) return { label: "E (Weak Pass)", color: "text-amber-700 bg-amber-50 border-amber-100" };
        return { label: "F (Fail)", color: "text-red-600 bg-rose-50 border-rose-100" };
    };

    // Group scores by academic term and session
    const termGroups: Record<string, typeof scores> = {};
    scores.forEach((score) => {
        const key = `${score.session.name} - ${score.term.name} Term`;
        if (!termGroups[key]) termGroups[key] = [];
        termGroups[key].push(score);
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            {/* Header Hero */}
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                        <BarChart3 className="h-3.5 w-3.5" /> Academic Performance
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">Academic Performance</h1>
                    <p className="text-slate-500 font-medium text-xs">Monitor continuous assessment (CA) and final examination marks for your ward.</p>
                </div>
            </div>

            {/* Child Selector Tabs */}
            {students.length > 1 && (
                <div className="flex gap-2 flex-wrap border-b pb-4">
                    {students.map((student) => {
                        const isActive = student.id === activeStudentId;
                        return (
                            <Button
                                key={student.id}
                                asChild
                                variant={isActive ? "default" : "outline"}
                                className="rounded-xl h-10 font-bold active:scale-95 text-xs"
                            >
                                <Link href={`/parent/dashboard/performance?studentId=${student.id}`}>
                                    <User className="w-3.5 h-3.5 mr-1" /> {student.firstName} {student.lastName}
                                    {(student as any).school?.campusName
                                        ? ` · ${(student as any).school.campusName}`
                                        : ""}
                                </Link>
                            </Button>
                        );
                    })}
                </div>
            )}

            {/* Tests, Exams & Assignments Analytics & Insights */}
            <ParentAssessmentAnalyticsClient
                studentFirstName={activeStudent.firstName}
                analytics={assessmentAnalytics}
            />

            {/* Results sections */}
            <div className="space-y-8">
                <h2 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" /> Grades Record for {activeStudent.firstName}
                </h2>

                {Object.keys(termGroups).length === 0 ? (
                    <div className="text-center py-16 text-slate-400 font-semibold bg-white border border-slate-100 rounded-3xl shadow-sm space-y-1">
                        <Award className="h-10 w-10 mx-auto opacity-30 text-slate-500 mb-2" />
                        <p>No academic results recorded yet for this student.</p>
                    </div>
                ) : (
                    Object.entries(termGroups).map(([termKey, termScores]) => (
                        <Card key={termKey} className="shadow-lg border-slate-100 overflow-hidden rounded-2xl bg-white text-slate-900">
                            <CardHeader className="border-b bg-slate-50/50 px-8 py-5">
                                <CardTitle className="text-md font-black text-slate-800 uppercase tracking-wider">
                                    {termKey}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0 bg-white">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/20 hover:bg-slate-50/20">
                                            <TableHead className="font-bold text-slate-600 pl-8">Subject</TableHead>
                                            <TableHead className="font-bold text-slate-600 text-center">CA Score (40)</TableHead>
                                            <TableHead className="font-bold text-slate-600 text-center">Exam Score (60)</TableHead>
                                            <TableHead className="font-bold text-slate-600 text-center">Total (100)</TableHead>
                                            <TableHead className="font-bold text-slate-600 pr-8 text-right">Grade</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {termScores.map((s) => {
                                            const grade = getGrade(s.totalScore);
                                            return (
                                                <TableRow key={s.id} className="hover:bg-slate-50/30">
                                                    <TableCell className="font-semibold text-slate-800 pl-8 py-3.5">
                                                        {s.subject.name}
                                                    </TableCell>
                                                    <TableCell className="text-center font-medium text-slate-600">{s.caScore ?? "-"}</TableCell>
                                                    <TableCell className="text-center font-medium text-slate-600">{s.examScore ?? "-"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-800">{s.totalScore ?? "-"}</TableCell>
                                                    <TableCell className="pr-8 text-right">
                                                        <span className={`inline-block text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5 border ${grade.color}`}>
                                                            {grade.label}
                                                        </span>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    ))
                )}
            </div>
        </div>
    );
}
