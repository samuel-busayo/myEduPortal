"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    PersonnelAccessModal,
    type PersonnelAccessTarget,
} from "@/components/personnel/PersonnelAccessModal";

export function TeacherRowActions({
    teacherProfileId,
    teacherUserId,
    teacherName,
    teacherEmail,
    accessStatus,
    revokedReason,
    suspendedUntil,
}: {
    teacherProfileId: string;
    teacherUserId: string;
    teacherName: string;
    teacherEmail: string;
    accessStatus?: string | null;
    revokedReason?: string | null;
    suspendedUntil?: string | null;
}) {
    const [accessTarget, setAccessTarget] = useState<PersonnelAccessTarget | null>(null);
    const isRevoked =
        accessStatus === "TERMINATED" || accessStatus === "SUSPENDED";

    return (
        <div className="flex items-center justify-end gap-2">
            {!isRevoked && (
                <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="h-8 px-3 text-xs font-semibold text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900 rounded-lg"
                >
                    <Link href={`/admin/teachers/${teacherProfileId}/assignments`}>
                        Assignments
                    </Link>
                </Button>
            )}

            <Button
                variant={isRevoked ? "outline" : "ghost"}
                size="sm"
                onClick={() =>
                    setAccessTarget({
                        userId: teacherUserId,
                        name: teacherName,
                        email: teacherEmail,
                        role: "TEACHER",
                        accessStatus,
                        revokedReason,
                        suspendedUntil,
                    })
                }
                className={
                    isRevoked
                        ? "h-8 px-2.5 text-xs font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50 rounded-lg gap-1"
                        : "h-8 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-lg gap-1"
                }
            >
                <ShieldAlert className="h-3.5 w-3.5" />
                {isRevoked ? "Reinstate / Info" : "Access / Terminate"}
            </Button>

            <PersonnelAccessModal
                target={accessTarget}
                onClose={() => setAccessTarget(null)}
            />
        </div>
    );
}
