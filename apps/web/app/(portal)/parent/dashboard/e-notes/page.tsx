import { prisma as db } from "@/lib/db";
import { buildStudentENoteArmWhere } from "@/lib/enotes-targeting";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpenText, Download, User } from "lucide-react";
import Link from "next/link";

export default async function ParentENotesPage({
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
                    include: { class: true, classArm: true, school: { select: { id: true, name: true, campusName: true } } }
                }
            }
        }),
        user.schoolId ? db.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null)
    ]);

    const schoolThemeColor = school?.themePrimary || "#0284c7";
    const students = parent?.students || [];
    if (students.length === 0) {
        return <div className="p-10 font-bold text-amber-600">No linked student profiles found.</div>;
    }

    const { studentId } = await searchParams;
    // Auto-select first student if none selected
    const activeStudentId = studentId || students[0]?.id;
    const activeStudent = students.find((s) => s.id === activeStudentId);

    if (!activeStudent) {
        return <div className="p-10 font-bold text-red-500">Student not found.</div>;
    }

    // Fetch E-Notes matching child's campus, class and class arm (or targeting all arms)
    const eNotes = await db.eNote.findMany({
        where: {
            schoolId: activeStudent.schoolId,
            subject: {
                classId: activeStudent.classId,
                status: "ACTIVE",
                ...(activeStudent.classArmId
                    ? {
                        OR: [
                            { classArmId: activeStudent.classArmId },
                            { classArmId: null },
                        ],
                      }
                    : {}),
            },
            ...buildStudentENoteArmWhere(activeStudent.classArmId),
        },
        include: {
            subject: true,
            uploader: { select: { name: true } }
        },
        orderBy: { createdAt: "desc" }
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
                        <BookOpenText className="h-3.5 w-3.5" /> Course Materials
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">E-Notes</h1>
                    <p className="text-slate-500 font-medium text-xs">Browse and download educational notes uploaded for your children's classes.</p>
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
                                <Link href={`/parent/dashboard/e-notes?studentId=${student.id}`}>
                                    <User className="w-3.5 h-3.5 mr-1" /> {student.firstName} {student.lastName}
                                </Link>
                            </Button>
                        );
                    })}
                </div>
            )}

            {/* Document directory */}
            <div className="space-y-6">
                <h2 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2">
                    <BookOpenText className="h-5 w-5 text-primary" /> Active E-Notes for {activeStudent.firstName} ({activeStudent.class.name}{activeStudent.classArm ? ` ${activeStudent.classArm.name}` : ""})
                </h2>

                {eNotes.length === 0 ? (
                    <div className="text-center py-16 text-slate-400 font-semibold bg-white border border-slate-100 rounded-3xl shadow-sm space-y-1">
                        <BookOpenText className="h-10 w-10 mx-auto opacity-30 text-slate-500 mb-2" />
                        <p>No E-Notes have been uploaded yet for this class.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {eNotes.map((note) => {
                            const fileSizeMb = (note.fileSize / (1024 * 1024)).toFixed(2);
                            return (
                                <Card key={note.id} className="shadow-lg border-slate-100 rounded-2xl bg-white overflow-hidden text-slate-900 flex flex-col justify-between hover:border-primary/20 transition-all">
                                    <CardHeader className="bg-slate-50/30 p-6 border-b">
                                        <div className="flex items-start justify-between gap-4">
                                            <div>
                                                <h3 className="text-md font-black text-slate-900 leading-tight">{note.title}</h3>
                                                <span className="inline-block text-[9px] font-bold text-primary bg-primary/10 border border-primary/20 rounded-full px-2 py-0.5 mt-2 uppercase tracking-wider">
                                                    {note.subject.name}
                                                </span>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-4">
                                        {note.description && (
                                            <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                                                {note.description}
                                            </p>
                                        )}
                                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-widest pt-2">
                                            <div>
                                                <span>Uploaded By</span>
                                                <p className="text-slate-800 font-black mt-0.5">{note.uploader.name}</p>
                                            </div>
                                            <div className="text-right">
                                                <span>Size</span>
                                                <p className="text-slate-800 font-black mt-0.5">{fileSizeMb} MB</p>
                                            </div>
                                        </div>
                                        <Button asChild className="w-full h-10 bg-primary text-white hover:bg-primary/95 font-bold rounded-xl active:scale-95 shadow-md text-xs">
                                            <a href={`/api/enotes/${note.id}/download`}>
                                                <Download className="h-4 w-4 mr-2" /> Download Document
                                            </a>
                                        </Button>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
