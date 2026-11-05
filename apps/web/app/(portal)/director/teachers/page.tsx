import { getDirectorTeachersDirectory } from "@/app/actions/director-oversight";
import { TeachersDirectoryClient } from "./teachers-directory-client";
import { AlertCircle } from "lucide-react";

export const metadata = {
    title: "Teachers & Class Teachers | Director Portal",
    description: "Complete profiles, class assignments, login emails, and passwords for all teachers and class teachers across campuses.",
};

export const dynamic = "force-dynamic";

export default async function DirectorTeachersPage() {
    const res = await getDirectorTeachersDirectory();

    if (!res.success) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                        <h2 className="text-base font-bold">Unable to Load Faculty Directory</h2>
                        <p className="text-sm mt-1">{res.error}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <TeachersDirectoryClient
            institutionName={res.institutionName || "Institution"}
            campuses={res.campuses || []}
            teachers={res.teachers || []}
            kpis={
                res.kpis || {
                    totalTeachers: 0,
                    classTeachersCount: 0,
                    subjectTeachersCount: 0,
                    unassignedCount: 0,
                    totalCampuses: 0,
                }
            }
        />
    );
}

