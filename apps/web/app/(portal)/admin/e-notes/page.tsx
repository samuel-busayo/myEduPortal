import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ENoteUploader } from "./enote-uploader";
import { PortalHeroHeader } from "@/components/portal-hero-header";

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
            <PortalHeroHeader
                badge="Curriculum Resources"
                title="E-Notes & Study Materials"
                subtitle={
                    <>
                        Publish digital lesson notes, handouts, and study resources by class and subject for{" "}
                        <span className="font-bold text-primary">
                            {school?.name || "your school"}
                            {school?.campusName ? ` (${school.campusName})` : ""}
                        </span>
                        .
                    </>
                }
                metaPills={
                    <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                        Published Materials: {notesWithUploaderId.length}
                    </span>
                }
            />

            <ENoteUploader
                classes={classes}
                initialNotes={notesWithUploaderId}
                currentUserId={user.id}
                userRole={user.role}
            />
        </div>
    );
}
