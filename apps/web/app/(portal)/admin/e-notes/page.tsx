import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ENoteUploader } from "./enote-uploader";

export const dynamic = "force-dynamic";

export default async function AdminENotesPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (!["ADMIN", "SUPERADMIN"].includes(user.role)) redirect("/login");

    const [school, classes, notes] = await Promise.all([
        user.schoolId
            ? prisma.school.findUnique({
                  where: { id: user.schoolId },
                  select: { name: true, campusName: true, themePrimary: true },
              })
            : Promise.resolve(null),
        (prisma as any).class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            include: {
                subjects: {
                    where: { status: "ACTIVE" },
                    select: { id: true, name: true },
                    orderBy: { name: "asc" },
                },
            },
            orderBy: { name: "asc" },
        }),
        (prisma as any).eNote.findMany({
            where: { schoolId: user.schoolId },
            include: {
                subject: {
                    select: {
                        id: true,
                        name: true,
                        class: { select: { id: true, name: true } },
                    },
                },
                uploader: { select: { name: true } },
            },
            orderBy: { createdAt: "desc" },
        }),
    ]);

    const notesWithUploaderId = notes.map((n: any) => ({
        ...n,
        createdAt:
            n.createdAt instanceof Date ? n.createdAt.toISOString() : String(n.createdAt),
        uploaderId: n.uploaderId,
    }));

    return (
        <div className="space-y-6 pb-12">
            {/* Clean Page Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Academics
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                    E-Notes &amp; Study Materials
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                    Publish digital lesson notes, handouts, and study resources by class and subject for{" "}
                    <span className="font-semibold text-slate-700">
                        {school?.name || "your school"}
                        {school?.campusName ? ` (${school.campusName})` : ""}
                    </span>
                    .
                </p>
            </div>

            <ENoteUploader
                classes={classes}
                initialNotes={notesWithUploaderId}
                currentUserId={user.id}
                userRole={user.role}
            />
        </div>
    );
}
