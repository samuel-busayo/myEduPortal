import { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import { redirect } from "next/navigation";
import TeacherReportsClient from "./teacher-reports-client";

export const metadata: Metadata = {
    title: "Class Reports Management | Teacher Portal",
    description: "Overview of class performance and report submission status.",
};

export default async function TeacherReportsPage() {
    const session = await getServerSession(authOptions);

    if (!session || !session.user || (session.user as any).role !== "TEACHER") {
        redirect("/login");
    }

    const schoolId = (session.user as any).schoolId;

    // Fetch active session, active term, and school in parallel
    const [activeSession, activeTerm, school] = await Promise.all([
        db.academicSession.findFirst({
            where: { schoolId, isActive: true }
        }),
        db.academicTerm.findFirst({
            where: { schoolId, isActive: true }
        }),
        db.school.findUnique({
            where: { id: schoolId },
            select: { themePrimary: true, name: true }
        })
    ]);

    if (!activeSession || !activeTerm) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
                <h1 className="text-2xl font-black text-slate-900 uppercase italic">Configuration Required</h1>
                <p className="text-slate-500">No active academic session or term found. Please contact an administrator.</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50/50">
            <TeacherReportsClient
                schoolId={schoolId}
                activeTermId={activeTerm.id}
                activeSessionId={activeSession.id}
                schoolThemeColor={school?.themePrimary || "#0284c7"}
            />
        </div>
    );
}
