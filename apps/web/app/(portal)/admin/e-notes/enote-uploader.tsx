"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { Check, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { resolveNoteArmNames, ArmOption } from "@/lib/enotes-targeting";
import { uploadFileViaPresignedSlot } from "@/lib/client-upload";
import { sanitizeUploadErrorForClient } from "@/lib/storage-error-utils";

interface ENoteFile {
    file: File;
    title: string;
    description: string;
}

interface ENote {
    id: string;
    title: string;
    description: string | null;
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
    uploaderId: string;
    targetArmIds?: string[];
    createdAt: string;
    uploader: { name: string };
    subject: {
        id: string;
        name: string;
        classArmId?: string | null;
        class: { id: string; name: string; arms?: ArmOption[] };
    };
}

interface Subject {
    id: string;
    name: string;
    classArmId?: string | null;
    allowedArmIds?: string[] | null;
}

interface Class {
    id: string;
    name: string;
    arms?: ArmOption[];
    subjects: Subject[];
}

interface ENoteUploaderProps {
    classes: Class[];
    initialNotes: ENote[];
    currentUserId: string;
    userRole: string;
}

const MAX_BYTES = 50 * 1024 * 1024;

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function getFileTypeLabel(mimeType: string, fileName: string): { label: string; badgeClass: string } {
    const ext = fileName.split(".").pop()?.toUpperCase() || "";
    if (mimeType.includes("pdf") || ext === "PDF") {
        return { label: "PDF", badgeClass: "bg-rose-50 text-rose-700 border-rose-200" };
    }
    if (mimeType.includes("word") || mimeType.includes("document") || ext === "DOC" || ext === "DOCX") {
        return { label: ext || "DOC", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" };
    }
    if (
        mimeType.includes("spreadsheet") ||
        mimeType.includes("excel") ||
        ext === "XLS" ||
        ext === "XLSX" ||
        ext === "CSV"
    ) {
        return { label: ext || "XLS", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    }
    if (
        mimeType.includes("presentation") ||
        mimeType.includes("powerpoint") ||
        ext === "PPT" ||
        ext === "PPTX"
    ) {
        return { label: ext || "PPT", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" };
    }
    if (mimeType.includes("image")) {
        return { label: ext || "IMG", badgeClass: "bg-purple-50 text-purple-700 border-purple-200" };
    }
    return {
        label: ext && ext.length <= 5 ? ext : "FILE",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    };
}

export function ENoteUploader({
    classes,
    initialNotes,
    currentUserId,
    userRole,
}: ENoteUploaderProps) {
    const [notes, setNotes] = useState<ENote[]>(initialNotes);
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedSubjectId, setSelectedSubjectId] = useState("");
    const [targetArmIds, setTargetArmIds] = useState<string[]>([]);

    const [searchQuery, setSearchQuery] = useState("");
    const [filterClassId, setFilterClassId] = useState("");
    const [filterArmId, setFilterArmId] = useState("");
    const [filterSubjectId, setFilterSubjectId] = useState("");

    const [pendingFiles, setPendingFiles] = useState<ENoteFile[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [noteToDelete, setNoteToDelete] = useState<ENote | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const classArms = useMemo(() => selectedClass?.arms || [], [selectedClass]);

    // Filter subjects by selected arms (supports arm-specific subjects and teacher arm scopes)
    const subjects = useMemo(() => {
        if (!selectedClass) return [];
        return selectedClass.subjects.filter((s) => {
            if (targetArmIds.length === 0) return true;
            if (s.classArmId) return targetArmIds.includes(s.classArmId);
            if (Array.isArray(s.allowedArmIds)) {
                return s.allowedArmIds.some((id) => targetArmIds.includes(id));
            }
            return true;
        });
    }, [selectedClass, targetArmIds]);

    const selectedSubject = selectedClass?.subjects.find((s) => s.id === selectedSubjectId);

    // Determine which arms are selectable for the current class/subject & user role
    const selectableArms = useMemo(() => {
        if (!selectedClass) return [];
        if (selectedSubject?.classArmId) {
            return classArms.filter((a) => a.id === selectedSubject.classArmId);
        }
        if (selectedSubject && Array.isArray(selectedSubject.allowedArmIds)) {
            return classArms.filter((a) => selectedSubject.allowedArmIds!.includes(a.id));
        }
        if (userRole === "TEACHER") {
            const hasFullClassSubject = selectedClass.subjects.some(
                (s) => !s.classArmId && !Array.isArray(s.allowedArmIds)
            );
            if (!hasFullClassSubject) {
                const unionArmIds = new Set<string>();
                for (const s of selectedClass.subjects) {
                    if (s.classArmId) unionArmIds.add(s.classArmId);
                    if (Array.isArray(s.allowedArmIds)) {
                        s.allowedArmIds.forEach((id) => unionArmIds.add(id));
                    }
                }
                return classArms.filter((a) => unionArmIds.has(a.id));
            }
        }
        return classArms;
    }, [selectedClass, selectedSubject, classArms, userRole]);

    const canTargetWholeClass = useMemo(() => {
        if (!selectedClass) return true;
        if (selectedSubject?.classArmId) return false;
        if (selectedSubject && Array.isArray(selectedSubject.allowedArmIds)) return false;
        if (userRole === "TEACHER") {
            return selectedClass.subjects.some(
                (s) => !s.classArmId && !Array.isArray(s.allowedArmIds)
            );
        }
        return true;
    }, [selectedClass, selectedSubject, userRole]);

    const handleClassChange = (classId: string) => {
        setSelectedClassId(classId);
        setSelectedSubjectId("");
        setTargetArmIds([]);
    };

    const handleSubjectChange = (subjectId: string) => {
        setSelectedSubjectId(subjectId);
        if (!selectedClass || !subjectId) {
            setTargetArmIds([]);
            return;
        }
        const subj = selectedClass.subjects.find((s) => s.id === subjectId);
        if (!subj) return;

        if (subj.classArmId) {
            setTargetArmIds([subj.classArmId]);
            return;
        }
        if (Array.isArray(subj.allowedArmIds)) {
            const validExisting = targetArmIds.filter((id) => subj.allowedArmIds!.includes(id));
            setTargetArmIds(validExisting.length > 0 ? validExisting : subj.allowedArmIds);
        }
    };

    const toggleArm = (armId: string) => {
        setTargetArmIds((prev) => {
            const next = prev.includes(armId)
                ? prev.filter((id) => id !== armId)
                : [...prev, armId];

            if (selectedSubjectId && selectedClass && next.length > 0) {
                const subj = selectedClass.subjects.find((s) => s.id === selectedSubjectId);
                if (subj) {
                    const stillValid =
                        (!subj.classArmId || next.includes(subj.classArmId)) &&
                        (!Array.isArray(subj.allowedArmIds) ||
                            subj.allowedArmIds.some((id) => next.includes(id)));
                    if (!stillValid) setSelectedSubjectId("");
                }
            }
            return next;
        });
    };

    const selectAllArms = () => {
        if (canTargetWholeClass) {
            setTargetArmIds([]);
        } else {
            setTargetArmIds(selectableArms.map((a) => a.id));
        }
    };

    const filterClass = classes.find((c) => c.id === filterClassId);
    const filterArms = filterClass?.arms || [];
    const filterSubjects = filterClass?.subjects || [];

    // Summary stats
    const stats = useMemo(() => {
        const totalResources = notes.length;
        const classesCovered = new Set(notes.map((n) => n.subject?.class?.id).filter(Boolean)).size;
        const subjectsCovered = new Set(notes.map((n) => n.subject?.id).filter(Boolean)).size;
        const totalSize = notes.reduce((sum, n) => sum + (n.fileSize || 0), 0);
        return { totalResources, classesCovered, subjectsCovered, totalSize };
    }, [notes]);

    const filteredNotes = useMemo(() => {
        return notes.filter((n) => {
            if (filterClassId && n.subject.class.id !== filterClassId) return false;
            if (filterSubjectId && n.subject.id !== filterSubjectId) return false;
            if (
                filterArmId &&
                Array.isArray(n.targetArmIds) &&
                n.targetArmIds.length > 0 &&
                !n.targetArmIds.includes(filterArmId)
            ) {
                return false;
            }
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const inTitle = (n.title || "").toLowerCase().includes(q);
                const inDesc = (n.description || "").toLowerCase().includes(q);
                const inFile = (n.fileName || "").toLowerCase().includes(q);
                const inSubject = (n.subject?.name || "").toLowerCase().includes(q);
                const inUploader = (n.uploader?.name || "").toLowerCase().includes(q);
                if (!inTitle && !inDesc && !inFile && !inSubject && !inUploader) return false;
            }
            return true;
        });
    }, [notes, filterClassId, filterArmId, filterSubjectId, searchQuery]);

    const groupedNotes = useMemo(() => {
        const map: Record<
            string,
            {
                className: string;
                subjects: Record<string, { subjectName: string; notes: ENote[] }>;
            }
        > = {};
        filteredNotes.forEach((n) => {
            const cid = n.subject.class.id;
            const sid = n.subject.id;
            if (!map[cid]) map[cid] = { className: n.subject.class.name, subjects: {} };
            if (!map[cid].subjects[sid]) {
                map[cid].subjects[sid] = { subjectName: n.subject.name, notes: [] };
            }
            map[cid].subjects[sid].notes.push(n);
        });
        return map;
    }, [filteredNotes]);

    const addFiles = useCallback(
        (incoming: FileList | File[]) => {
            const arr = Array.from(incoming);
            const existing = pendingFiles.reduce((s, f) => s + f.file.size, 0);
            const newTotal = existing + arr.reduce((s, f) => s + f.size, 0);
            if (newTotal > MAX_BYTES) {
                setError("Adding these files would exceed the 50 MB batch limit.");
                return;
            }
            const mapped: ENoteFile[] = arr.map((f) => ({
                file: f,
                title: f.name.replace(/\.[^.]+$/, ""),
                description: "",
            }));
            setPendingFiles((prev) => [...prev, ...mapped]);
            setError(null);
        },
        [pendingFiles]
    );

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    };

    const removeFile = (idx: number) => {
        setPendingFiles((prev) => prev.filter((_, i) => i !== idx));
    };

    const updateField = (idx: number, field: "title" | "description", value: string) => {
        setPendingFiles((prev) =>
            prev.map((f, i) => (i === idx ? { ...f, [field]: value } : f))
        );
    };

    const armSelectionMissing =
        Boolean(selectedClassId) &&
        selectableArms.length > 0 &&
        !canTargetWholeClass &&
        targetArmIds.length === 0;

    const allArmsSelected = canTargetWholeClass
        ? targetArmIds.length === 0
        : selectableArms.length > 0 &&
        selectableArms.every((a) => targetArmIds.includes(a.id));

    const handleUpload = async () => {
        if (!selectedSubjectId || !pendingFiles.length || armSelectionMissing) return;
        setIsUploading(true);
        setError(null);

        const largestPendingSize = pendingFiles.reduce((m, pf) => Math.max(m, pf.file.size), 0);

        try {
            const presignedRes = await fetch("/api/enotes/presigned", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    subjectId: selectedSubjectId,
                    targetArmIds,
                    supportsBlobFailover: true,
                    files: pendingFiles.map((pf) => ({
                        name: pf.file.name,
                        size: pf.file.size,
                    })),
                }),
            });

            const presignedData = await presignedRes.json();
            if (!presignedRes.ok) {
                throw new Error(
                    sanitizeUploadErrorForClient({
                        error: presignedData.error,
                        fileSizeBytes: largestPendingSize,
                        context: "enote",
                        statusCode: presignedRes.status,
                    })
                );
            }

            const urls = presignedData.urls;
            const uploadedNotesData = [];

            for (let i = 0; i < pendingFiles.length; i++) {
                const pf = pendingFiles[i];
                const urlInfo = urls[i];
                if (!pf || !urlInfo) continue;

                const finalStoragePath = await uploadFileViaPresignedSlot({
                    provider: presignedData.provider,
                    slot: urlInfo,
                    file: pf.file,
                    context: "enote",
                    route: "/api/enotes/presigned",
                });

                uploadedNotesData.push({
                    storagePath: finalStoragePath,
                    fileName: pf.file.name,
                    fileSize: pf.file.size,
                    mimeType: pf.file.type || "application/octet-stream",
                    title: pf.title.trim() || pf.file.name.replace(/\.[^.]+$/, ""),
                    description: pf.description.trim(),
                });
            }

            const createRes = await fetch("/api/enotes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    subjectId: selectedSubjectId,
                    targetArmIds,
                    notes: uploadedNotesData,
                }),
            });

            const createData = await createRes.json();
            if (!createRes.ok) {
                throw new Error(createData.error || "Failed to save e-note records");
            }

            const listRes = await fetch("/api/enotes");
            const listData = await listRes.json();
            setNotes(listData.notes || []);
            setPendingFiles([]);
            setSuccessMsg(
                `${createData.notes.length} resource${createData.notes.length > 1 ? "s" : ""
                } published successfully.`
            );
            setTimeout(() => setSuccessMsg(null), 4000);
        } catch (err: unknown) {
            setError(
                sanitizeUploadErrorForClient({
                    error: err,
                    fileSizeBytes: largestPendingSize,
                    context: "enote",
                    preserveSafeValidation: true,
                })
            );
        } finally {
            setIsUploading(false);
        }
    };

    const confirmDelete = async () => {
        if (!noteToDelete) return;
        const noteId = noteToDelete.id;
        setDeletingId(noteId);
        setNoteToDelete(null);

        const res = await fetch(`/api/enotes/${noteId}`, { method: "DELETE" });
        if (res.ok) {
            setNotes((prev) => prev.filter((n) => n.id !== noteId));
        } else {
            const d = await res.json();
            setError(d.error || "Delete failed");
        }
        setDeletingId(null);
    };

    const totalPendingSize = pendingFiles.reduce((s, f) => s + f.file.size, 0);
    const pendingPercent = Math.min(100, Math.round((totalPendingSize / MAX_BYTES) * 100));

    return (
        <div className="space-y-6">
            {/* 4-Card Repository Overview Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Published Resources</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {stats.totalResources}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Classes Covered</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {stats.classesCovered}{" "}
                        <span className="text-sm font-medium text-slate-400">
                            / {classes.length}
                        </span>
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Subjects with Notes</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {stats.subjectsCovered}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Repository Size</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {formatBytes(stats.totalSize)}
                    </p>
                </div>
            </div>

            {/* Main Grid: Upload Panel + Published Repository */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Upload Form */}
                <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">
                                Upload Study Resources
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Up to 50 MB total per upload batch.
                            </p>
                        </div>
                    </div>

                    <div className="p-6 space-y-4">
                        {/* Class & Subject Selectors */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-slate-700 block">
                                    Target Class <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={selectedClassId}
                                    onChange={(e) => handleClassChange(e.target.value)}
                                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                >
                                    <option value="">Select class...</option>
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-slate-700 block">
                                    Subject <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={selectedSubjectId}
                                    onChange={(e) => handleSubjectChange(e.target.value)}
                                    disabled={!selectedClassId}
                                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <option value="">Select subject...</option>
                                    {subjects.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Interactive Class Arm Multi-Selector */}
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                    <Users className="h-3.5 w-3.5 text-slate-600" />
                                    <span className="text-xs font-bold text-slate-800">
                                        Target Class Arms
                                    </span>
                                </div>
                                {selectedClass && selectableArms.length > 0 && (
                                    <span
                                        className={cn(
                                            "text-[11px] font-semibold px-2 py-0.5 rounded border",
                                            armSelectionMissing
                                                ? "bg-rose-50 border-rose-200 text-rose-700"
                                                : "bg-white border-slate-200 text-slate-700"
                                        )}
                                    >
                                        {armSelectionMissing
                                            ? "Select at least 1 arm"
                                            : allArmsSelected
                                                ? `${canTargetWholeClass ? "All Arms" : "All Assigned Arms"} (${selectableArms.length})`
                                                : `${targetArmIds.length} of ${selectableArms.length} Arm${selectableArms.length === 1 ? "" : "s"} Selected`}
                                    </span>
                                )}
                            </div>

                            {!selectedClass ? (
                                <p className="text-[11px] text-slate-500">
                                    Select a target class above to choose specific arms or publish to all arms at once.
                                </p>
                            ) : selectableArms.length === 0 ? (
                                <p className="text-[11px] text-slate-600">
                                    {selectedClass.name} has no sub-arms configured — all students in{" "}
                                    <span className="font-semibold">{selectedClass.name}</span> will receive this resource.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={selectAllArms}
                                            className={cn(
                                                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                                                allArmsSelected
                                                    ? "bg-primary text-white border-primary shadow-2xs"
                                                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                            )}
                                        >
                                            <Check
                                                className={cn(
                                                    "h-3.5 w-3.5",
                                                    allArmsSelected ? "opacity-100" : "opacity-30"
                                                )}
                                            />
                                            {canTargetWholeClass ? "All Arms" : "All Assigned Arms"}
                                        </button>

                                        {selectableArms.map((arm) => {
                                            const active = targetArmIds.includes(arm.id);
                                            return (
                                                <button
                                                    key={arm.id}
                                                    type="button"
                                                    onClick={() => toggleArm(arm.id)}
                                                    className={cn(
                                                        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                                                        active
                                                            ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                                                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                                    )}
                                                >
                                                    <Check
                                                        className={cn(
                                                            "h-3.5 w-3.5",
                                                            active ? "opacity-100" : "opacity-25"
                                                        )}
                                                    />
                                                    {selectedClass.name} {arm.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <p className="text-[11px] text-slate-500">
                                        Click individual arms to select multiple, or choose{" "}
                                        <span className="font-semibold text-slate-700">
                                            {canTargetWholeClass ? "All Arms" : "All Assigned Arms"}
                                        </span>{" "}
                                        to target all at once.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Drop Zone */}
                        <div
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDragging(true);
                            }}
                            onDragLeave={() => setIsDragging(false)}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={cn(
                                "border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors",
                                isDragging
                                    ? "border-primary bg-primary/5"
                                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                            )}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                className="hidden"
                                onChange={(e) => e.target.files && addFiles(e.target.files)}
                            />
                            <p className="text-sm font-semibold text-slate-800">
                                Drop files here or click to browse
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                                PDF, Word, PowerPoint, Excel, images, or archives (max 50 MB)
                            </p>
                        </div>

                        {/* Queued Files */}
                        {pendingFiles.length > 0 && (
                            <div className="space-y-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-700">
                                            {pendingFiles.length} file
                                            {pendingFiles.length > 1 ? "s" : ""} staged (
                                            {formatBytes(totalPendingSize)} / 50 MB)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setPendingFiles([])}
                                            className="font-semibold text-rose-600 hover:text-rose-700"
                                        >
                                            Clear all
                                        </button>
                                    </div>
                                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={cn(
                                                "h-full rounded-full transition-all",
                                                totalPendingSize > MAX_BYTES
                                                    ? "bg-rose-600"
                                                    : "bg-slate-900"
                                            )}
                                            style={{ width: `${pendingPercent}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                                    {pendingFiles.map((pf, idx) => {
                                        const ft = getFileTypeLabel(pf.file.type, pf.file.name);
                                        return (
                                            <div
                                                key={idx}
                                                className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span
                                                            className={cn(
                                                                "px-2 py-0.5 rounded border text-[10px] font-bold shrink-0",
                                                                ft.badgeClass
                                                            )}
                                                        >
                                                            {ft.label}
                                                        </span>
                                                        <p className="text-xs text-slate-600 font-medium truncate">
                                                            {pf.file.name} ({formatBytes(pf.file.size)})
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeFile(idx)}
                                                        className="text-xs font-semibold text-slate-400 hover:text-rose-600 shrink-0"
                                                    >
                                                        Remove
                                                    </button>
                                                </div>

                                                <Input
                                                    type="text"
                                                    value={pf.title}
                                                    onChange={(e) =>
                                                        updateField(idx, "title", e.target.value)
                                                    }
                                                    placeholder="Resource title (e.g. Week 3 Algebra Handout)"
                                                    className="h-9 rounded-lg border-slate-200 bg-white text-xs font-semibold text-slate-800"
                                                />

                                                <textarea
                                                    value={pf.description}
                                                    onChange={(e) =>
                                                        updateField(idx, "description", e.target.value)
                                                    }
                                                    placeholder="Optional summary or study instructions..."
                                                    rows={2}
                                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs font-semibold">
                                {error}
                            </div>
                        )}

                        {successMsg && (
                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold">
                                {successMsg}
                            </div>
                        )}

                        <Button
                            onClick={handleUpload}
                            disabled={
                                !selectedSubjectId ||
                                armSelectionMissing ||
                                pendingFiles.length === 0 ||
                                isUploading ||
                                totalPendingSize > MAX_BYTES
                            }
                            className="w-full h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold text-sm disabled:opacity-50"
                        >
                            {isUploading ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin mr-2" /> Uploading...
                                </>
                            ) : pendingFiles.length > 0 ? (
                                `Publish ${pendingFiles.length} Resource${pendingFiles.length > 1 ? "s" : ""
                                }`
                            ) : (
                                "Publish Resources"
                            )}
                        </Button>
                    </div>
                </div>

                {/* Right Column: Published Notes Repository */}
                <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Published E-Notes Repository
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Showing {filteredNotes.length} of {notes.length} uploaded resource
                                    {notes.length === 1 ? "" : "s"}
                                </p>
                            </div>
                        </div>

                        {/* Search + Class + Subject Filters */}
                        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by title, filename, subject, or uploader..."
                                className="h-9 w-full sm:flex-1 sm:min-w-[180px] rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-medium"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={filterClassId}
                                    onChange={(e) => {
                                        setFilterClassId(e.target.value);
                                        setFilterArmId("");
                                        setFilterSubjectId("");
                                    }}
                                    className="h-9 flex-1 sm:flex-initial rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                                >
                                    <option value="">All Classes</option>
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                                {filterArms.length > 0 && (
                                    <select
                                        value={filterArmId}
                                        onChange={(e) => setFilterArmId(e.target.value)}
                                        className="h-9 flex-1 sm:flex-initial rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                                    >
                                        <option value="">All Arms</option>
                                        {filterArms.map((arm) => (
                                            <option key={arm.id} value={arm.id}>
                                                {arm.name}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <select
                                    value={filterSubjectId}
                                    onChange={(e) => setFilterSubjectId(e.target.value)}
                                    disabled={!filterClassId}
                                    className="h-9 flex-1 sm:flex-initial rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 disabled:opacity-50"
                                >
                                    <option value="">All Subjects</option>
                                    {filterSubjects.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                                {(searchQuery || filterClassId || filterArmId || filterSubjectId) && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchQuery("");
                                            setFilterClassId("");
                                            setFilterArmId("");
                                            setFilterSubjectId("");
                                        }}
                                        className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-2 shrink-0"
                                    >
                                        Reset
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="divide-y divide-slate-200">
                        {Object.keys(groupedNotes).length === 0 ? (
                            <div className="py-16 px-6 text-center">
                                <p className="text-sm font-semibold text-slate-700">
                                    {notes.length === 0
                                        ? "No e-notes published yet"
                                        : "No e-notes match your filters"}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                    {notes.length === 0
                                        ? "Select a class and subject on the left to upload your first study resource."
                                        : "Try resetting your search query or class/subject filters."}
                                </p>
                            </div>
                        ) : (
                            Object.entries(groupedNotes).map(([classId, classGroup]) => (
                                <div key={classId}>
                                    <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                                        <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                            {classGroup.className}
                                        </span>
                                    </div>
                                    {Object.entries(classGroup.subjects).map(
                                        ([subjectId, subjectGroup]) => (
                                            <div
                                                key={subjectId}
                                                className="divide-y divide-slate-100 border-b border-slate-100 last:border-b-0"
                                            >
                                                <div className="px-6 py-2 bg-white flex items-center justify-between">
                                                    <span className="text-xs font-bold text-slate-800">
                                                        {subjectGroup.subjectName}
                                                    </span>
                                                    <span className="text-[11px] font-medium text-slate-500">
                                                        {subjectGroup.notes.length} resource
                                                        {subjectGroup.notes.length === 1 ? "" : "s"}
                                                    </span>
                                                </div>

                                                {subjectGroup.notes.map((note) => {
                                                    const isDeleting = deletingId === note.id;
                                                    const canDelete =
                                                        userRole === "ADMIN" ||
                                                        userRole === "SUPERADMIN" ||
                                                        note.uploaderId === currentUserId;
                                                    const ft = getFileTypeLabel(
                                                        note.mimeType,
                                                        note.fileName
                                                    );
                                                    const classArmsForNote =
                                                        note.subject.class.arms ||
                                                        classes.find((c) => c.id === note.subject.class.id)?.arms ||
                                                        [];
                                                    const armNames = resolveNoteArmNames(
                                                        note.targetArmIds,
                                                        classArmsForNote
                                                    );
                                                    const heading = note.title || note.description || note.fileName;
                                                    const subText =
                                                        note.description && note.title
                                                            ? note.description
                                                            : null;

                                                    return (
                                                        <div
                                                            key={note.id}
                                                            className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                                                        >
                                                            <div className="flex items-start gap-3 min-w-0">
                                                                <span
                                                                    className={cn(
                                                                        "px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 mt-0.5",
                                                                        ft.badgeClass
                                                                    )}
                                                                >
                                                                    {ft.label}
                                                                </span>
                                                                <div className="min-w-0">
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        <p className="text-sm font-semibold text-slate-900 truncate">
                                                                            {heading}
                                                                        </p>
                                                                        <span
                                                                            className={cn(
                                                                                "px-2 py-0.5 rounded border text-[10px] font-semibold shrink-0",
                                                                                armNames.length > 0
                                                                                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                                                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                                                            )}
                                                                        >
                                                                            {armNames.length > 0
                                                                                ? armNames.join(", ")
                                                                                : "All Arms"}
                                                                        </span>
                                                                    </div>
                                                                    {subText && (
                                                                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                                                                            {subText}
                                                                        </p>
                                                                    )}
                                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-slate-500">
                                                                        <span className="truncate max-w-[180px]">
                                                                            {note.fileName}
                                                                        </span>
                                                                        <span>•</span>
                                                                        <span className="tabular-nums">
                                                                            {formatBytes(note.fileSize)}
                                                                        </span>
                                                                        <span>•</span>
                                                                        <span>
                                                                            {note.uploader?.name || "Staff"}
                                                                        </span>
                                                                        <span>•</span>
                                                                        <span>
                                                                            {new Date(
                                                                                note.createdAt
                                                                            ).toLocaleDateString("en-GB", {
                                                                                day: "2-digit",
                                                                                month: "short",
                                                                                year: "numeric",
                                                                            })}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                                                <a
                                                                    href={`/api/enotes/${note.id}/download`}
                                                                    download={note.fileName}
                                                                    className="inline-flex items-center justify-center h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                                                                >
                                                                    Download
                                                                </a>
                                                                {canDelete && (
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        disabled={isDeleting}
                                                                        onClick={() =>
                                                                            setNoteToDelete(note)
                                                                        }
                                                                        className="h-8 px-3 rounded-lg border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-600"
                                                                    >
                                                                        {isDeleting ? (
                                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                        ) : (
                                                                            "Delete"
                                                                        )}
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            <Dialog
                open={Boolean(noteToDelete)}
                onOpenChange={(open) => {
                    if (!open) setNoteToDelete(null);
                }}
            >
                <DialogContent className="sm:max-w-[420px] rounded-2xl border border-slate-200 p-6 bg-white shadow-lg">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            Delete Study Resource
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm text-slate-500 pt-1">
                            Permanently remove{" "}
                            <span className="font-semibold text-slate-800">
                                {noteToDelete?.title || noteToDelete?.fileName}
                            </span>
                            ? Students will no longer be able to download this file.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 flex gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setNoteToDelete(null)}
                            className="h-9 px-4 rounded-lg border-slate-200 text-xs font-semibold"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={confirmDelete}
                            className="h-9 px-4 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                        >
                            Delete Resource
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
