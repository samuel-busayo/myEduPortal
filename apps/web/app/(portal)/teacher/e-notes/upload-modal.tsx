"use client";

import { useState } from "react";
import { Plus, Loader2, Upload, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { uploadENote } from "@/app/actions/e-notes";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function UploadENoteModal({ subjects, classes }: { subjects: any[], classes: any[] }) {
    const [open, setOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const router = useRouter();

    const [classId, setClassId] = useState("");
    const [armId, setArmId] = useState("all");
    const [subjectId, setSubjectId] = useState("");

    // Filter subjects based on selected class
    // We handle both teacher assignments (nested class) and admin view (flat classId)
    const filteredSubjects = subjects.filter(s => {
        const sClassId = s.classId || s.class?.id;
        return sClassId === classId;
    });
    
    // Get arms for the selected class
    const selectedClass = classes.find(c => c.id === classId);
    const classArms = selectedClass?.arms || [];

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files);
            const totalSize = [...selectedFiles, ...newFiles].reduce((acc, f) => acc + f.size, 0);
            
            if (totalSize > 50 * 1024 * 1024) {
                toast.error("Total file size exceeds 50MB limit");
                return;
            }
            
            setSelectedFiles(prev => [...prev, ...newFiles]);
        }
    };

    const removeFile = (index: number) => {
        setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (selectedFiles.length === 0) {
            toast.error("Please select at least one file");
            return;
        }

        setIsLoading(true);
        const formData = new FormData(e.currentTarget);
        
        // Append all files
        selectedFiles.forEach(file => {
            formData.append("files", file);
        });

        try {
            const result = await uploadENote(formData);
            if (result.success) {
                toast.success(`Successfully uploaded ${result.count} material(s)`);
                setOpen(false);
                setSelectedFiles([]);
                setClassId("");
                setArmId("all");
                setSubjectId("");
                router.refresh();
            } else {
                toast.error(result.error || "Failed to upload materials");
            }
        } catch (error) {
            console.error(error);
            toast.error("An unexpected error occurred");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="gap-2 shadow-lg shadow-primary/20">
                    <Plus className="h-4 w-4" /> Upload E-Note
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>Upload Learning Material</DialogTitle>
                        <DialogDescription>
                            Add documents, slides, or notes for your students. (Max 50MB)
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="title">Title</Label>
                            <Input id="title" name="title" placeholder="e.g., Introduction to Algebra" required />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="description">Description (Optional)</Label>
                            <Textarea id="description" name="description" placeholder="Brief summary of the content..." className="resize-none" />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>Target Class</Label>
                                <Select value={classId} onValueChange={setClassId} name="classId" required>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Class" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {classes.map(c => (
                                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-2">
                                <Label>Arm (Optional)</Label>
                                <Select value={armId} onValueChange={setArmId} name="classArmId">
                                    <SelectTrigger>
                                        <SelectValue placeholder="All Arms" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Arms</SelectItem>
                                        {classArms.map((a: any) => (
                                            <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label>Subject</Label>
                            <Select value={subjectId} onValueChange={setSubjectId} name="subjectId" required disabled={!classId}>
                                <SelectTrigger>
                                    <SelectValue placeholder={classId ? "Select Subject" : "Select Class First"} />
                                </SelectTrigger>
                                <SelectContent>
                                    {filteredSubjects.map(s => (
                                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid gap-2">
                            <Label>Files</Label>
                            <div className="border-2 border-dashed rounded-lg p-6 text-center space-y-2 hover:bg-muted/50 transition-colors relative group border-muted-foreground/20 hover:border-primary/50">
                                <Input 
                                    type="file" 
                                    multiple 
                                    className="absolute inset-0 opacity-0 cursor-pointer" 
                                    onChange={handleFileChange}
                                    disabled={isLoading}
                                />
                                <Upload className="h-10 w-10 mx-auto text-muted-foreground group-hover:text-primary transition-colors" />
                                <div className="text-sm font-semibold">Click or drag to select files</div>
                                <div className="text-xs text-muted-foreground font-medium">Any format allowed (Max 50MB total)</div>
                            </div>
                            
                            {selectedFiles.length > 0 && (
                                <div className="mt-2 space-y-2 max-h-[160px] overflow-y-auto pr-2 scrollbar-thin">
                                    {selectedFiles.map((file, i) => (
                                        <div key={i} className="flex items-center justify-between p-2 bg-muted/50 rounded-md text-sm border border-border/50">
                                            <div className="flex items-center gap-2 truncate">
                                                <FileText className="h-4 w-4 shrink-0 text-primary" />
                                                <span className="truncate font-medium">{file.name}</span>
                                                <span className="text-[10px] text-muted-foreground">({(file.size / 1024).toFixed(0)}KB)</span>
                                            </div>
                                            <Button 
                                                type="button" 
                                                variant="ghost" 
                                                size="icon" 
                                                className="h-6 w-6 text-muted-foreground hover:text-destructive" 
                                                onClick={() => removeFile(i)}
                                                disabled={isLoading}
                                            >
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit" className="w-full font-bold py-6" disabled={isLoading || selectedFiles.length === 0}>
                            {isLoading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Processing Upload...
                                </>
                            ) : (
                                "Confirm & Upload Materials"
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
