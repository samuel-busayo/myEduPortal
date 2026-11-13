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
                arms: {
                    select: { id: true, name: true },
                    orderBy: { name: "asc" },
                },
                subjects: {
                    where: { status: "ACTIVE" },
                    select: { id: true, name: true, classArmId: true },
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
                        classArmId: true,
                        class: {
                            select: {
                                id: true,
                                name: true,
                                arms: {
                                    select: { id: true, name: true },
                                    orderBy: { name: "asc" },
                                },
                            },
                        },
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
            {/* Hero Page Header */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Curriculum Resources
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        E-Notes &amp; Study Materials
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Publish digital lesson notes, handouts, and study resources by class and subject for{" "}
                        <span className="font-bold text-primary">
                            {school?.name || "your school"}
                            {school?.campusName ? ` (${school.campusName})` : ""}
                        </span>
                        .
                    </p>
                </div>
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
