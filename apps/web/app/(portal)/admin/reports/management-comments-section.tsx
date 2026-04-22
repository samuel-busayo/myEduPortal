"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { 
    Plus, 
    Trash2, 
    MessageSquareQuote,
    UploadCloud,
    Loader2,
    Image as ImageIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { 
    getCommentCategories, 
    createCommentCategory, 
    toggleCommentCategory, 
    deleteCommentCategory,
    createCommentTemplate,
    toggleCommentTemplate,
    deleteCommentTemplate,
    uploadSignature,
    removeSignature
} from "@/app/actions/admin-comments";

export function ManagementCommentsSection() {
    const [categories, setCategories] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Dialogs Open State
    const [isAddCatOpen, setIsAddCatOpen] = useState(false);
    const [isAddTempOpen, setIsAddTempOpen] = useState(false);
    
    // Form Inputs
    const [newCatName, setNewCatName] = useState("");
    const [newCommenterName, setNewCommenterName] = useState("");
    const [newTempContent, setNewTempContent] = useState("");
    const [selectedCatIdForTemp, setSelectedCatIdForTemp] = useState("");
    
    // Delete Confirmation State
    const [deleteAction, setDeleteAction] = useState<{ type: 'CATEGORY' | 'TEMPLATE' | 'SIGNATURE', id: string } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [isUploading, setIsUploading] = useState<string | null>(null); // categoryId

    const fetchCategories = async () => {
        setIsLoading(true);
        const res = await getCommentCategories();
        if (res.success) {
            setCategories(res.categories);
        } else {
            toast.error(res.error || "Failed to load categories");
        }
        setIsLoading(false);
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleCreateCategory = async () => {
        if (!newCatName.trim()) return toast.error("Category name is required");
        if (!newCommenterName.trim()) return toast.error("Commenter name is required");
        const res = await createCommentCategory(newCatName.trim(), newCommenterName.trim());
        if (res.success) {
            toast.success("Category created");
            setNewCatName("");
            setNewCommenterName("");
            setIsAddCatOpen(false);
            fetchCategories();
        } else {
            toast.error(res.error);
        }
    };

    const handleToggleCategory = async (id: string, current: boolean) => {
        const res = await toggleCommentCategory(id, !current);
        if (res.success) {
            setCategories(prev => prev.map(c => c.id === id ? { ...c, isActive: !current } : c));
        } else {
            toast.error(res.error);
        }
    };

    const executeDelete = async () => {
        if (!deleteAction) return;
        setIsDeleting(true);
        try {
            if (deleteAction.type === 'CATEGORY') {
                const res = await deleteCommentCategory(deleteAction.id);
                if (res.success) {
                    setCategories(prev => prev.filter(c => c.id !== deleteAction.id));
                    toast.success("Category deleted");
                } else toast.error(res.error);
            } else if (deleteAction.type === 'TEMPLATE') {
                const res = await deleteCommentTemplate(deleteAction.id);
                if (res.success) {
                    fetchCategories();
                    toast.success("Template deleted");
                } else toast.error(res.error);
            } else if (deleteAction.type === 'SIGNATURE') {
                const res = await removeSignature(deleteAction.id);
                if (res.success) {
                    fetchCategories();
                    toast.success("Signature removed");
                } else toast.error(res.error);
            }
        } catch (e: any) {
            toast.error("Failed to delete item");
        } finally {
            setIsDeleting(false);
            setDeleteAction(null);
        }
    };

    const handleCreateTemplate = async () => {
        if (!newTempContent.trim()) return toast.error("Comment content is required");
        
        const wordCount = newTempContent.trim().split(/\s+/).length;
        if (wordCount > 20) {
            return toast.error("Comment cannot exceed 20 words");
        }

        const res = await createCommentTemplate(selectedCatIdForTemp, newTempContent.trim());
        if (res.success) {
            toast.success("Template added");
            setNewTempContent("");
            setIsAddTempOpen(false);
            fetchCategories();
        } else {
            toast.error(res.error);
        }
    };

    const handleToggleTemplate = async (templateId: string, categoryId: string, current: boolean) => {
        const res = await toggleCommentTemplate(templateId, categoryId, !current);
        if (res.success) {
            fetchCategories(); // refetch because it deactivated others
        } else {
            toast.error(res.error);
        }
    };

    const handleFileUpload = async (categoryId: string, e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return;
        const file = e.target.files[0];
        
        if (file.type !== "image/png") return toast.error("Must be a PNG image");
        if (file.size > 2 * 1024 * 1024) return toast.error("File exceeds 2MB limit");

        setIsUploading(categoryId);
        const res = await uploadSignature(categoryId, file);
        if (res.success) {
            toast.success("Signature uploaded successfully");
            fetchCategories();
        } else {
            toast.error(res.error);
        }
        setIsUploading(null);
    };

    const wordsRemaining = Math.max(0, 20 - newTempContent.trim().split(/\s+/).filter((w: string) => w.length > 0).length);

    return (
        <div className="space-y-6 pt-10 border-t border-slate-100">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h2 className="text-2xl font-black tracking-tighter flex items-center gap-3 text-slate-900">
                        <div className="p-2 bg-primary/10 rounded-xl">
                            <MessageSquareQuote className="h-6 w-6 text-primary" />
                        </div>
                        Management Comments
                    </h2>
                    <p className="text-slate-500 font-semibold text-sm mt-1 ml-14">Configure standardized remarks and automated signatures.</p>
                </div>
                <Button 
                    className="font-black uppercase tracking-widest text-xs h-10 px-6 rounded-xl shadow-lg bg-primary hover:opacity-90 transition-all font-black text-white"
                    onClick={() => setIsAddCatOpen(true)}
                >
                    <Plus className="h-4 w-4 mr-2" /> Add Category
                </Button>
            </div>

            {isLoading ? (
                <div className="h-32 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
                </div>
            ) : categories.length === 0 ? (
                <div className="border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                    <h3 className="font-black text-slate-400 text-lg uppercase tracking-widest mb-1">No Categories</h3>
                    <p className="text-slate-400 font-medium text-sm">Create a category like "Principal's Comment" to get started.</p>
                </div>
            ) : (
                <div className="grid md:grid-cols-2 gap-6">
                    {categories.map(cat => (
                        <Card key={cat.id} className={`border-2 rounded-3xl overflow-hidden shadow-sm transition-all ${cat.isActive ? "border-primary/20 bg-primary/5" : "border-slate-100 bg-white"}`}>
                            <CardHeader className="p-5 border-b bg-slate-50/50 flex flex-row items-center justify-between pb-4">
                                <div>
                                    <div className="flex flex-col gap-1 mb-1">
                                        <div className="flex items-center gap-3">
                                            <CardTitle className="text-lg font-black tracking-tight">{cat.name}</CardTitle>
                                            <Badge className={`uppercase text-[9px] tracking-widest rounded-md px-2 ${cat.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"}`}>
                                                {cat.isActive ? "Active on Sheet" : "Inactive"}
                                            </Badge>
                                        </div>
                                        {cat.commenterName && (
                                            <span className="text-xs font-bold text-slate-500 tracking-tight">Signatory: {cat.commenterName}</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant={cat.isActive ? "default" : "outline"} size="sm" onClick={() => handleToggleCategory(cat.id, cat.isActive)} className={`h-8 font-black uppercase tracking-widest text-[10px] ${cat.isActive ? "bg-primary hover:opacity-90" : ""}`}>
                                        {cat.isActive ? "Turn Off" : "Enable"}
                                    </Button>
                                    <Button variant="ghost" size="icon" onClick={() => setDeleteAction({ type: 'CATEGORY', id: cat.id })} className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors">
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="p-5 space-y-6">
                                {/* Digital Signature Section */}
                                <div>
                                    <h5 className="text-[10px] uppercase font-black tracking-[0.2em] text-slate-400 mb-3">Digital Signature</h5>
                                    {cat.signatureUrl ? (
                                        <div className="flex items-center justify-between bg-slate-50 border rounded-xl p-3">
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-20 bg-white border border-slate-200 rounded-lg flex items-center justify-center p-1 bg-cover bg-center" style={{ backgroundImage: `url(${cat.signatureUrl})` }} />
                                                <span className="text-xs font-bold text-slate-600">Attached (PNG)</span>
                                            </div>
                                            <Button variant="ghost" size="sm" onClick={() => setDeleteAction({ type: 'SIGNATURE', id: cat.id })} className="text-red-500 h-7 text-[10px] uppercase font-black hover:bg-red-50 hover:text-red-600">Remove</Button>
                                        </div>
                                    ) : (
                                        <div className="relative">
                                            <input 
                                                type="file" 
                                                accept="image/png" 
                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
                                                onChange={(e) => handleFileUpload(cat.id, e)}
                                                disabled={isUploading === cat.id}
                                            />
                                            <div className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors rounded-xl p-4 text-slate-400 font-bold text-xs uppercase tracking-widest">
                                                {isUploading === cat.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                                                {isUploading === cat.id ? "Uploading..." : "Upload PNG Signature"}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Templates Section */}
                                <div>
                                    <div className="flex items-center justify-between mb-3">
                                        <h5 className="text-[10px] uppercase font-black tracking-[0.2em] text-slate-400">Fixed Templates</h5>
                                        <Button 
                                            variant="ghost" 
                                            size="sm" 
                                            className="h-6 text-[10px] uppercase tracking-widest font-black text-primary hover:opacity-80 hover:bg-primary/5 px-2"
                                            onClick={() => { setSelectedCatIdForTemp(cat.id); setIsAddTempOpen(true); }}
                                        >
                                            <Plus className="h-3 w-3 mr-1" /> Add
                                        </Button>
                                    </div>
                                    
                                    <div className="space-y-2">
                                        {cat.templates.length === 0 ? (
                                            <div className="text-center p-4 bg-slate-50 rounded-xl text-[10px] uppercase font-bold tracking-widest text-slate-400">
                                                No Templates
                                            </div>
                                        ) : (
                                            cat.templates.map((temp: any) => (
                                                <div key={temp.id} className={`flex items-start gap-3 p-3 rounded-xl border ${temp.isActive ? "border-primary/20 bg-primary/5" : "border-slate-100 bg-slate-50"} transition-colors`}>
                                                    <div className="pt-0.5">
                                                        <input 
                                                            type="radio" 
                                                            checked={temp.isActive} 
                                                            onChange={() => handleToggleTemplate(temp.id, cat.id, temp.isActive)}
                                                            className="w-4 h-4 cursor-pointer"
                                                            style={{ accentColor: 'var(--primary)' }}
                                                        />
                                                    </div>
                                                    <p className={`flex-1 text-sm font-medium ${temp.isActive ? "text-slate-900" : "text-slate-500"}`}>
                                                        "{temp.content}"
                                                    </p>
                                                    <Button variant="ghost" size="icon" onClick={() => setDeleteAction({ type: 'TEMPLATE', id: temp.id })} className="h-6 w-6 text-slate-400 hover:text-red-500 hover:bg-red-50">
                                                        <Trash2 className="h-3 w-3" />
                                                    </Button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* Dialogs */}
            <Dialog open={isAddCatOpen} onOpenChange={setIsAddCatOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>New Comment Category</DialogTitle>
                        <DialogDescription>Create a new block like "Principal's Comment".</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                        <div>
                            <Input 
                                placeholder="Category Name (e.g. Principal's Comment)" 
                                value={newCatName} 
                                onChange={(e) => setNewCatName(e.target.value)}
                            />
                        </div>
                        <div>
                            <Input 
                                placeholder="Name of Commenter (e.g. Mrs. Jane Doe)" 
                                value={newCommenterName} 
                                onChange={(e) => setNewCommenterName(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleCreateCategory()}
                            />
                            <p className="text-[10px] text-slate-500 mt-1.5 ml-1 font-semibold leading-tight">
                                Note: This exact name will be printed on the Student's Report Sheet.
                            </p>
                        </div>
                        <Button className="w-full mt-2 bg-primary hover:opacity-90 font-black rounded-xl" onClick={handleCreateCategory}>Create Category</Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isAddTempOpen} onOpenChange={setIsAddTempOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add Template</DialogTitle>
                        <DialogDescription>Add a new templated remark. Maximum 20 words.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                        <Textarea 
                            placeholder="An excellent result. Keep it up!" 
                            value={newTempContent} 
                            onChange={(e) => setNewTempContent(e.target.value)}
                            className="resize-none h-24"
                        />
                        <div className="flex justify-between items-center text-xs font-bold text-slate-400">
                            <span>Words remaining:</span>
                            <span className={wordsRemaining === 0 ? "text-red-500" : "text-emerald-500"}>{wordsRemaining}</span>
                        </div>
                        <Button className="w-full bg-primary hover:opacity-90 font-black rounded-xl" onClick={handleCreateTemplate} disabled={wordsRemaining < 0}>Add Template</Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={!!deleteAction} onOpenChange={(open) => !open && !isDeleting && setDeleteAction(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="text-red-600">Are you sure?</DialogTitle>
                        <DialogDescription className="pt-2">
                            {deleteAction?.type === 'CATEGORY' && "This will permanently delete this category block and ALL its linked templates. This action cannot be undone."}
                            {deleteAction?.type === 'TEMPLATE' && "This will permanently delete this specific comment template. This action cannot be undone."}
                            {deleteAction?.type === 'SIGNATURE' && "This will remove the attached digital signature from this category. This action cannot be undone."}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex items-center gap-3 justify-end pt-4">
                        <Button 
                            variant="outline" 
                            onClick={() => setDeleteAction(null)} 
                            disabled={isDeleting}
                        >
                            Cancel
                        </Button>
                        <Button 
                            variant="destructive" 
                            onClick={executeDelete} 
                            disabled={isDeleting}
                        >
                            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
                            Delete
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
