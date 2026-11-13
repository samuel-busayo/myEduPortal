import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ExamDetailClient } from "./exam-detail-client";
import { Monitor } from "lucide-react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export default async function ExamDetailPage({ params }: { params: Promise<{ examId: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const { examId } = await params;
    const whereClause: any = { id: examId };
    if (user.role !== "SUPERADMIN") {
        whereClause.schoolId = user.schoolId;
    }

    const exam = await (prisma as any).exam.findFirst({
        where: whereClause,
        include: {
            school: {
                select: {
                    name: true,
                    campusName: true,
                    logoUrl: true,
                    email: true,
                    themePrimary: true,
                    themeSecondary: true,
                    reportSettings: {
                        select: {
                            reportSchoolName: true,
                            address: true,
                            slogan: true,
                            telephone: true,
                            email: true,
                        },
                    },
                },
            },
            subject: { select: { name: true } },
            class: { select: { name: true, arms: { select: { id: true, name: true } } } },
            classArm: { select: { name: true } },
            questions: {
                include: { options: { orderBy: { label: "asc" } } },
                orderBy: { orderIndex: "asc" },
            },
            _count: { select: { submissions: true } },
        },
    });

    if (!exam) {
        console.error(`[CBT Manage] Exam ${examId} not found for school ${user.schoolId}`);
        const debugExam = await (prisma as any).exam.findUnique({ where: { id: examId } });
        console.error(`[CBT Manage] Exam exists globally? ${!!debugExam} | global school: ${debugExam?.schoolId}`);
        notFound();
    }

    const classes = await (prisma as any).class.findMany({
        where: user.role !== "SUPERADMIN" ? { schoolId: user.schoolId } : undefined,
        include: { arms: true },
        orderBy: { name: "asc" }
    });

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Breadcrumb */}
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                <Monitor className="h-3 w-3 text-primary" />
                <Link href="/admin/cbt" className="text-primary hover:underline">Assessment Hub</Link>
                <ChevronRight className="h-3 w-3" />
                <span className="text-slate-600 truncate max-w-[200px]">{exam.title}</span>
            </div>

            <ExamDetailClient exam={exam} role={user.role} classes={classes} />
        </div>
    );
}
