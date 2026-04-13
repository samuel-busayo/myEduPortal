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

    // Fetch active session and term
    const activeSession = await db.academicSession.findFirst({
        where: { schoolId, isActive: true }
    });
    
    const activeTerm = await db.academicTerm.findFirst({
        where: { schoolId, sessionId: activeSession?.id, isActive: true }
    });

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
            />
        </div>
    );
}
