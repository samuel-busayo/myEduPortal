import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDirectorENotesOversight } from "@/app/actions/director-oversight";
import { ENotesOversightClient } from "./enotes-oversight-client";

export const dynamic = "force-dynamic";

export default async function DirectorENotesPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const role = (session.user as any).role;
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") redirect("/login");

    const res = await getDirectorENotesOversight();

    if (!res.success) {
        return (
            <div className="p-10 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 font-bold">
                Failed to load E-Notes Oversight: {res.error}
            </div>
        );
    }

    return (
        <ENotesOversightClient
            institutionName={res.institutionName || "Institution"}
            campuses={res.campuses || []}
            notes={res.notes || []}
        />
    );
}

