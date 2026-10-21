import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { CreateExamForm } from "./create-exam-form";
import { Monitor, BookOpenCheck } from "lucide-react";

export default async function CreateExamPage({
    searchParams
}: {
    searchParams: Promise<{ type?: string }>;
}) {
    const { type } = await searchParams;
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN" && user.role !== "TEACHER") redirect("/login");

    const classes = await (prisma as any).class.findMany({
        where: { schoolId: user.schoolId, status: "ACTIVE" },
        include: {
            arms: { orderBy: { name: "asc" } },
            subjects: { orderBy: { name: "asc" } },
        },
        orderBy: { name: "asc" },
    });

    const isAssignment = type?.toUpperCase() === "ASSIGNMENT";

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10 w-full">
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                    {isAssignment ? <BookOpenCheck className="h-3.5 w-3.5 text-emerald-600" /> : <Monitor className="h-3.5 w-3.5" />}
                    {isAssignment ? "Assignment Hub" : "Assessment Hub"}
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                    {isAssignment ? "Create New Assignment" : "Create New Assessment"}
                </h1>
                <p className="text-slate-400 font-medium italic text-xs">
                    {isAssignment 
                        ? "Configure assignment details and submission settings. You can add tasks and rubrics after saving."
                        : "Configure the exam details. You can add questions after saving."}
                </p>
            </div>
            <CreateExamForm classes={classes} role={user.role} defaultType={type} />
        </div>
    );
}
