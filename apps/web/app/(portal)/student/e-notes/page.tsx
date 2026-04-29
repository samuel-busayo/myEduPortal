import { getStudentENotes } from "@/app/actions/e-notes";
import { BookMarked, Download, FileText, Search, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export default async function StudentENotesPage() {
    const eNotes = await getStudentENotes();

    return (
        <div className="p-6 space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black flex items-center gap-3 text-slate-800">
                        <div className="p-2 bg-primary rounded-xl">
                            <BookMarked className="h-7 w-7 text-white" />
                        </div>
                        E-Learning Materials
                    </h1>
                    <p className="text-slate-500 mt-2 font-medium">
                        Access and download study notes shared by your teachers.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="relative w-full md:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input placeholder="Search materials..." className="pl-10 h-11 bg-white border-slate-200" />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {eNotes.length > 0 ? (
                    eNotes.map((note: any) => (
                        <Card key={note.id} className="group overflow-hidden border-slate-200 shadow-sm hover:shadow-xl hover:border-primary/30 transition-all duration-300 rounded-[2rem]">
                            <CardHeader className="pb-4 relative">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="h-12 w-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors duration-300">
                                        <FileText className="h-6 w-6" />
                                    </div>
                                    <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border-emerald-100 font-bold px-3 py-1">
                                        {note.subject?.name}
                                    </Badge>
                                </div>
                                <CardTitle className="text-xl font-extrabold text-slate-800 leading-tight group-hover:text-primary transition-colors line-clamp-2">
                                    {note.title}
                                </CardTitle>
                                <CardDescription className="line-clamp-2 mt-2 text-slate-500 font-medium text-sm">
                                    {note.description || "Comprehensive learning material for this topic."}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-0">
                                <div className="bg-slate-50 rounded-2xl p-4 space-y-3 mb-6">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-slate-400 font-bold uppercase tracking-wider">Teacher</span>
                                        <span className="font-bold text-slate-700">
                                            {note.teacher ? `Mr/Ms. ${note.teacher.firstName} ${note.teacher.lastName}` : "School Admin"}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs border-t border-slate-200 pt-3">
                                        <span className="text-slate-400 font-bold uppercase tracking-wider">File Details</span>
                                        <span className="font-bold text-slate-700">
                                            {(note.fileSize / 1024 / 1024).toFixed(2)} MB • {note.fileType.split('/').pop()?.toUpperCase()}
                                        </span>
                                    </div>
                                </div>
                                
                                <Button asChild className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all">
                                    <a href={note.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                                        <Download className="h-4 w-4" /> Download Material
                                    </a>
                                </Button>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <div className="col-span-full py-32 text-center space-y-6 bg-slate-50 rounded-[3rem] border-4 border-dashed border-slate-200">
                        <div className="bg-white w-24 h-24 rounded-[2rem] shadow-xl flex items-center justify-center mx-auto ring-8 ring-slate-100">
                            <BookMarked className="h-12 w-12 text-slate-200" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-black text-2xl text-slate-800">No Materials Shared Yet</h3>
                            <p className="text-slate-400 max-w-sm mx-auto font-medium">
                                Your teachers haven't uploaded any notes for your subjects yet. They'll appear here once they do.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
