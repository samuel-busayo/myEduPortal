import { Suspense } from "react";
import { getTeacherENotes } from "@/app/actions/e-notes";
import { BookMarked, Plus, FileIcon, Trash2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UploadENoteModal } from "./upload-modal";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { DeleteENoteButton } from "./delete-button";

export default async function TeacherENotesPage() {
    const eNotes = await getTeacherENotes();
    
    // Fetch subjects and classes for the upload modal
    const session = await getServerSession(authOptions);
    const user = session?.user as any;
    
    let subjects: any[] = [];
    let classes: any[] = [];

    if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
        subjects = await prisma.subject.findMany({
            where: { class: { schoolId: user.schoolId } },
            include: { class: true, classArm: true }
        });
        classes = await prisma.class.findMany({
            where: { schoolId: user.schoolId },
            include: { arms: true }
        });
    } else {
        const assignments = await prisma.teacherSubject.findMany({
            where: { teacher: { userId: user.id } },
            include: {
                subject: true,
                class: { include: { arms: true } },
                classArm: true
            }
        });
        
        subjects = assignments.map(a => ({
            ...a.subject,
            class: a.class,
            classArm: a.classArm
        }));

        // Unique classes from assignments
        const classMap = new Map();
        assignments.forEach(a => {
            if (!classMap.has(a.classId)) {
                classMap.set(a.classId, a.class);
            }
        });
        classes = Array.from(classMap.values());
    }

    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold flex items-center gap-2">
                        <BookMarked className="h-6 w-6 text-primary" />
                        Learning Materials (E-Notes)
                    </h1>
                    <p className="text-muted-foreground mt-1">
                        Upload and manage study materials for your students.
                    </p>
                </div>
                <UploadENoteModal subjects={subjects} classes={classes} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {eNotes.length > 0 ? (
                    eNotes.map((note: any) => (
                        <Card key={note.id} className="overflow-hidden border-border/50 hover:border-primary/50 transition-colors">
                            <CardHeader className="pb-3">
                                <div className="flex items-start justify-between">
                                    <div className="p-2 bg-primary/10 rounded-lg">
                                        <FileIcon className="h-5 w-5 text-primary" />
                                    </div>
                                    <DeleteENoteButton id={note.id} />
                                </div>
                                <CardTitle className="text-lg mt-2 line-clamp-1">{note.title}</CardTitle>
                                <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                                    {note.description || "No description provided."}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Subject:</span>
                                        <span className="font-medium text-primary">{note.subject?.name}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Class:</span>
                                        <span className="font-medium">
                                            {note.class?.name} {note.classArm?.name ? `(${note.classArm.name})` : "(All Arms)"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Size:</span>
                                        <span className="font-medium">
                                            {(note.fileSize / 1024 / 1024).toFixed(2)} MB
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Date:</span>
                                        <span className="font-medium">
                                            {new Date(note.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                                <Button asChild className="w-full mt-4" variant="outline">
                                    <a href={note.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                                        <Download className="h-4 w-4" /> Download File
                                    </a>
                                </Button>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <div className="col-span-full py-20 text-center space-y-4 bg-muted/30 rounded-xl border-2 border-dashed">
                        <div className="bg-muted w-16 h-16 rounded-full flex items-center justify-center mx-auto">
                            <BookMarked className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="font-bold text-xl">No E-Notes Found</h3>
                            <p className="text-muted-foreground max-w-xs mx-auto">
                                You haven't uploaded any learning materials yet. Click the button above to get started.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
