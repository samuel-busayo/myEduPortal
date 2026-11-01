import { getPendingCoAdmins } from "@/app/actions/director";
import { ApprovalsClient } from "./approvals-client";
import { AlertCircle } from "lucide-react";

export const metadata = {
    title: "Co-Admin Approvals | Director Portal",
    description: "Authorize and approve administrator accounts appointed by campus administrators."
};

export const dynamic = "force-dynamic";

export default async function DirectorApprovalsPage() {
    const res = await getPendingCoAdmins();

    if (!res.success || !res.admins) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <h2 className="text-lg font-bold flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 text-rose-600" />
                        Approvals Error
                    </h2>
                    <p className="mt-2 text-sm text-rose-700">
                        {res.error || "Unable to load pending authorizations."}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <ApprovalsClient admins={res.admins} />
    );
}

