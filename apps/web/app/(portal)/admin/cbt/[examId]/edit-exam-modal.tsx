"use client";

import { useState, useTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { updateExam } from "@/app/actions/cbt";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

interface EditExamModalProps {
    isOpen: boolean;
    onClose: () => void;
    exam: any;
}

export function EditExamModal({ isOpen, onClose, exam }: EditExamModalProps) {
    const [isPending, startTransition] = useTransition();
    const [formData, setFormData] = useState({
        title: "",
        duration: 0,
        passMark: 50,
        startAt: "",
        endAt: "",
        instructions: ""
    });

    useEffect(() => {
        if (exam) {
            setFormData({
                title: exam.title || "",
                duration: exam.duration || 0,
                passMark: exam.passMark ?? 50,
                startAt: new Date(exam.startAt).toISOString().slice(0, 16),
                endAt: new Date(exam.endAt).toISOString().slice(0, 16),
                instructions: exam.instructions || "",
            });
        }
    }, [exam]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const result = await updateExam(exam.id, {
                title: formData.title,
                duration: Number(formData.duration),
                passMark: Number(formData.passMark),
                startAt: new Date(formData.startAt).toISOString(),
                endAt: new Date(formData.endAt).toISOString(),
                instructions: formData.instructions
            });
            if (result.success) {
                toast.success("Exam details updated.");
                if (exam.status === "PUBLISHED") {
                    toast.warning("Exam automatically moved back to Draft due to edits.");
                }
                onClose();
            } else {
                toast.error(result.error || "Failed to update exam.");
            }
        });
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[500px]">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>Edit Exam Details</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4 mt-2">
                        <div className="space-y-1.5">
                            <Label>Exam Title</Label>
                            <Input value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} required />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label>Duration (Minutes)</Label>
                                <Input type="number" value={formData.duration} onChange={e => setFormData({...formData, duration: Number(e.target.value)})} min={1} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Pass Mark (%)</Label>
                                <Input type="number" value={formData.passMark} onChange={e => setFormData({...formData, passMark: Number(e.target.value)})} min={0} max={100} required />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label>Start Timing</Label>
                                <Input type="datetime-local" value={formData.startAt} step={60} onChange={e => setFormData({...formData, startAt: e.target.value})} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label>End Timing</Label>
                                <Input type="datetime-local" value={formData.endAt} step={60} onChange={e => setFormData({...formData, endAt: e.target.value})} required />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Instructions (Optional)</Label>
                            <Textarea value={formData.instructions} onChange={e => setFormData({...formData, instructions: e.target.value})} className="h-20" />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
                        <Button type="submit" disabled={isPending}>Save Changes</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
