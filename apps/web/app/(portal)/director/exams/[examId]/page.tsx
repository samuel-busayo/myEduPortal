import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getDirectorExamDetail } from "@/app/actions/director-oversight";
import { ExamInspectorClient } from "./exam-inspector-client";

export const dynamic = "force-dynamic";

interface PageProps {
    params: Promise<{ examId: string }>;
    searchParams: Promise<{ tab?: string }>;
}

export default async function DirectorExamDetailPage({ params, searchParams }: PageProps) {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const role = (session.user as any).role;
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") redirect("/login");

    const { examId } = await params;
    const sp = await searchParams;
    const initialTab = sp.tab === "analytics" ? "analytics" : "questions";

    const res = await getDirectorExamDetail(examId);

    if (!res.success || !res.exam || !res.stats) {
        return (
            <div className="space-y-4">
                <Link
                    href="/director/exams"
                    className="inline-flex items-center gap-2 text-xs font-bold text-indigo-600 hover:underline"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to Institutional Exams
                </Link>
                <div className="p-10 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 font-bold">
                    {res.error || "Exam not found."}
                </div>
            </div>
        );
    }

    return (
        <ExamInspectorClient
            exam={res.exam}
            questions={res.questions || []}
            submissions={res.submissions || []}
            stats={res.stats}
            initialTab={initialTab}
        />
    );
}

