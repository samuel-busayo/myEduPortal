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
            where: { schoolId, isActive: true },
        }),
        db.academicTerm.findFirst({
            where: { schoolId, isActive: true },
        }),
        db.school.findUnique({
            where: { id: schoolId },
            select: { themePrimary: true, name: true },
        }),
    ]);

    if (!activeSession || !activeTerm) {
        return (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center space-y-2 max-w-2xl mx-auto mt-8">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-amber-50 text-amber-800 border border-amber-200">
                    Configuration Required
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight pt-1">
                    No Active Academic Session or Term
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 font-medium">
                    No active academic session or term was found for your school. Please contact a school administrator to activate the term.
                </p>
            </div>
        );
    }

    return (
        <TeacherReportsClient
            schoolId={schoolId}
            activeTermId={activeTerm.id}
            activeSessionId={activeSession.id}
            schoolThemeColor={school?.themePrimary || "#0284c7"}
        />
    );
}
