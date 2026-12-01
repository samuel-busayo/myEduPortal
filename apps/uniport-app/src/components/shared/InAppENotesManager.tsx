import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BookOpenText,
    Download,
    Eye,
    FileText,
    Loader2,
    Search,
    Trash2,
    Upload,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { portalFetch, portalFetchBlob, runtimeFetch } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS, resolveAbsolutePortalUrl } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";

interface InAppENotesManagerProps {
    session: PortalSessionState;
    mode: "manage" | "library";
    campusId?: string;
    studentId?: string;
    directorCampuses?: Array<{ id: string; campusName: string }>;
    classes?: Array<{
        id: string;
        name: string;
        arms?: Array<{ id: string; name: string }>;
        subjects?: Array<{ id: string; name: string; classArmId?: string | null }>;
    }>;
    teacherAssignments?: Array<{
        subjectId: string;
        classId: string;
        classArmId?: string | null;
        subject?: { id: string; name: string };
        class?: { id: string; name: string };
        classArm?: { id: string; name: string } | null;
    }>;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

function detectFormatBucket(note: any): string {
    const ext = String(note?.fileName || "").split(".").pop()?.toLowerCase() || "";
    const mime = String(note?.mimeType || "").toLowerCase();
    if (mime.includes("pdf") || ext === "pdf") return "PDF";
    if (mime.includes("word") || ext === "docx" || ext === "doc") return "WORD";
    if (mime.includes("sheet") || mime.includes("excel") || ext === "xlsx" || ext === "xls" || ext === "csv") return "SPREADSHEET";
    if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp"].includes(ext)) return "IMAGE";
    if (mime.startsWith("audio/") || mime.startsWith("video/") || ["mp3", "mp4", "wav", "webm"].includes(ext)) return "MEDIA";
    return "OTHER";
}

function formatSize(bytes?: number): string {
    const n = Number(bytes || 0);
    if (!n) return "0 KB";
    if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function InAppENotesManager({
    session,
    mode,
    campusId: propCampusId,
    studentId,
    directorCampuses,
    classes = [],
    teacherAssignments,
    onOpenDocument,
    onToast,
}: InAppENotesManagerProps) {
    const [notes, setNotes] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [formatFilter, setFormatFilter] = useState<string>("ALL");
    const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
    const [selectedCampusId, setSelectedCampusId] = useState(
        propCampusId || directorCampuses?.[0]?.id || ""
    );

    // Upload state for manage mode
    const [uploadClassId, setUploadClassId] = useState(classes[0]?.id || "");
    const [uploadSubjectId, setUploadSubjectId] = useState("");
    const [targetArmIds, setTargetArmIds] = useState<string[]>([]);
    const [noteTitle, setNoteTitle] = useState("");
    const [noteDesc, setNoteDesc] = useState("");
    const [pickedFiles, setPickedFiles] = useState<File[]>([]);
    const [uploading, setUploading] = useState(false);

    const isDirectorOversight = Boolean(directorCampuses && directorCampuses.length > 0 && mode === "library");

    const loadNotes = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            if (isDirectorOversight) {
                const res = await portalFetch<{ notes: any[] }>(
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({
                        view: "enotes",
                        campusId: selectedCampusId === "ALL" ? undefined : selectedCampusId,
                    }),
                    { token: session.token }
                );
                setNotes(res?.notes || []);
            } else {
                const res = await portalFetch<{ notes: any[] }>(
                    PORTAL_ENDPOINTS.ENOTES({
                        campusId: propCampusId,
                        studentId,
                    }),
                    { token: session.token, campusId: propCampusId }
                );
                setNotes(res?.notes || []);
            }
        } catch (err: any) {
            setError(err?.message || "Failed to load E-Notes library.");
        } finally {
            setLoading(false);
        }
    }, [isDirectorOversight, propCampusId, selectedCampusId, session.token, studentId]);

    useEffect(() => {
        void loadNotes();
    }, [loadNotes]);

    // Upload class/subject options scoped cleanly by Teacher assignments vs Admin all classes
    const availableSubjectsForUpload = useMemo(() => {
        if (teacherAssignments && teacherAssignments.length > 0) {
            const seen = new Map<string, { id: string; name: string; classId: string; className: string }>();
            for (const ta of teacherAssignments) {
                if (!seen.has(ta.subjectId)) {
                    seen.set(ta.subjectId, {
                        id: ta.subjectId,
                        name: `${ta.subject?.name || "Subject"} (${ta.class?.name || "Class"})`,
                        classId: ta.classId,
                        className: ta.class?.name || "",
                    });
                }
            }
            return Array.from(seen.values());
        }
        const cls = classes.find((c) => c.id === uploadClassId) || classes[0];
        return (cls?.subjects || []).map((s) => ({
            id: s.id,
            name: s.name,
            classId: cls?.id || "",
            className: cls?.name || "",
        }));
    }, [classes, teacherAssignments, uploadClassId]);

    useEffect(() => {
        if (!uploadSubjectId && availableSubjectsForUpload[0]?.id) {
            setUploadSubjectId(availableSubjectsForUpload[0].id);
        }
    }, [availableSubjectsForUpload, uploadSubjectId]);

    const currentUploadClass = useMemo(() => {
        if (teacherAssignments && teacherAssignments.length > 0) {
            const match = teacherAssignments.find((ta) => ta.subjectId === uploadSubjectId);
            return classes.find((c) => c.id === match?.classId) || null;
        }
        return classes.find((c) => c.id === uploadClassId) || classes[0] || null;
    }, [classes, teacherAssignments, uploadClassId, uploadSubjectId]);

    const handleUploadSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!uploadSubjectId || pickedFiles.length === 0) return;

        setUploading(true);
        try {
            const presignedRes = await portalFetch<{
                provider: string;
                urls: Array<{ storagePath: string; signedUrl: string }>;
            }>(PORTAL_ENDPOINTS.ENOTE_PRESIGNED(), {
                method: "POST",
                token: session.token,
                campusId: propCampusId,
                body: JSON.stringify({
                    campusId: propCampusId,
                    subjectId: uploadSubjectId,
                    targetArmIds,
                    files: pickedFiles.map((f) => ({ name: f.name, size: f.size, type: f.type })),
                }),
            });

            const uploadedRecords: Array<{
                title: string;
                description: string;
                fileName: string;
                fileSize: number;
                mimeType: string;
                storagePath: string;
            }> = [];

            for (let i = 0; i < pickedFiles.length; i++) {
                const file = pickedFiles[i];
                const slot = presignedRes.urls[i];
                const putUrl = resolveAbsolutePortalUrl(slot.signedUrl);
                const putRes = await runtimeFetch(putUrl, {
                    method: "PUT",
                    headers: {
                        "Content-Type": file.type || "application/octet-stream",
                        ...(slot.signedUrl.startsWith("/") || putUrl.includes("/api/enotes/local-upload")
                            ? { Authorization: `Bearer ${session.token}` }
                            : {}),
                    },
                    body: file,
                });
                if (!putRes.ok) {
                    const errTxt = await putRes.text().catch(() => "");
                    throw new Error(`Upload failed for ${file.name}: ${errTxt || putRes.status}`);
                }
                let finalStoragePath = slot.storagePath;
                if (putRes.headers.get("content-type")?.includes("application/json")) {
                    const j = await putRes.json().catch(() => null);
                    if (j?.storagePath) finalStoragePath = j.storagePath;
                }

                uploadedRecords.push({
                    title: pickedFiles.length === 1 && noteTitle.trim() ? noteTitle.trim() : file.name,
                    description: noteDesc.trim(),
                    fileName: file.name,
                    fileSize: file.size,
                    mimeType: file.type || "application/octet-stream",
                    storagePath: finalStoragePath,
                });
            }

            await portalFetch(PORTAL_ENDPOINTS.ENOTES(), {
                method: "POST",
                token: session.token,
                campusId: propCampusId,
                body: JSON.stringify({
                    campusId: propCampusId,
                    subjectId: uploadSubjectId,
                    targetArmIds,
                    notes: uploadedRecords,
                }),
            });

            setPickedFiles([]);
            setNoteTitle("");
            setNoteDesc("");
            setTargetArmIds([]);
            onToast?.(`Uploaded ${uploadedRecords.length} E-Note file(s) successfully.`);
            void loadNotes();
        } catch (err: any) {
            onToast?.(err?.message || "Failed to upload E-Note.");
        } finally {
            setUploading(false);
        }
    };

    const handleDeleteNote = async (noteId: string) => {
        try {
            await portalFetch(PORTAL_ENDPOINTS.ENOTE_DELETE(noteId), {
                method: "DELETE",
                token: session.token,
                campusId: propCampusId,
            });
            setNotes((prev) => prev.filter((n) => n.id !== noteId));
            onToast?.("E-Note deleted.");
        } catch (err: any) {
            onToast?.(err?.message || "Failed to delete E-Note.");
        }
    };

    const handlePreviewOrDownload = (note: any, autoDownload: boolean) => {
        if (autoDownload) armNextPreviewAutoSave();
        const url = autoDownload
            ? PORTAL_ENDPOINTS.ENOTE_DOWNLOAD_FILE(note.id)
            : PORTAL_ENDPOINTS.ENOTE_DOWNLOAD_INLINE(note.id);
        onOpenDocument(
            {
                title: note.title || note.fileName,
                subtitle: `${note.subject?.name || "E-Note"} • ${note.fileName}`,
                filename: note.fileName || "e-note",
                mimeType: note.mimeType || "application/octet-stream",
            },
            () => portalFetchBlob(url, { token: session.token })
        );
    };

    const uniqueSubjects = useMemo(() => {
        const m = new Map<string, string>();
        for (const n of notes) {
            if (n.subject?.id && n.subject?.name) m.set(n.subject.id, n.subject.name);
        }
        return Array.from(m.entries());
    }, [notes]);

    const filteredNotes = useMemo(() => {
        const q = search.trim().toLowerCase();
        return notes.filter((n) => {
            if (subjectFilter !== "ALL" && n.subjectId !== subjectFilter && n.subject?.id !== subjectFilter) {
                return false;
            }
            if (formatFilter !== "ALL" && detectFormatBucket(n) !== formatFilter) {
                return false;
            }
            if (q) {
                const hay = `${n.title || ""} ${n.description || ""} ${n.fileName || ""} ${n.subject?.name || ""}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [formatFilter, notes, search, subjectFilter]);

    return (
        <div className="space-y-5">
            {mode === "manage" && (
                <form
                    onSubmit={handleUploadSubmit}
                    className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-5 space-y-4 text-xs"
                >
                    <h3 className="text-sm font-black flex items-center gap-2 text-slate-900 dark:text-slate-100">
                        <Upload className="w-4 h-4 text-primary dark:text-cyan-400" />
                        Upload Course E-Notes (PDF, DOCX, XLSX, Images, Audio/Video)
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {(!teacherAssignments || teacherAssignments.length === 0) && (
                            <label className="space-y-1">
                                <span className="font-bold">Class</span>
                                <select
                                    value={uploadClassId}
                                    onChange={(e) => {
                                        setUploadClassId(e.target.value);
                                        setUploadSubjectId("");
                                        setTargetArmIds([]);
                                    }}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                >
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        <label className="space-y-1">
                            <span className="font-bold">Subject</span>
                            <select
                                required
                                value={uploadSubjectId}
                                onChange={(e) => setUploadSubjectId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            >
                                <option value="">Select subject...</option>
                                {availableSubjectsForUpload.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="space-y-1">
                            <span className="font-bold">Note Title (Optional for single file)</span>
                            <input
                                value={noteTitle}
                                onChange={(e) => setNoteTitle(e.target.value)}
                                placeholder="e.g. Week 3 Quadratic Equations"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                    </div>

                    {currentUploadClass?.arms && currentUploadClass.arms.length > 0 && (
                        <div className="space-y-1.5">
                            <span className="font-bold block">Target Class Arms (leave unchecked for ALL arms)</span>
                            <div className="flex flex-wrap gap-2">
                                {currentUploadClass.arms.map((arm) => {
                                    const checked = targetArmIds.includes(arm.id);
                                    return (
                                        <button
                                            key={arm.id}
                                            type="button"
                                            onClick={() =>
                                                setTargetArmIds((prev) =>
                                                    checked ? prev.filter((x) => x !== arm.id) : [...prev, arm.id]
                                                )
                                            }
                                            className={`px-3 py-1 rounded-lg border font-bold ${
                                                checked
                                                    ? "bg-primary text-white border-primary"
                                                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                            }`}
                                        >
                                            {arm.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        <label className="space-y-1 block">
                            <span className="font-bold">Description / Study Instructions</span>
                            <input
                                value={noteDesc}
                                onChange={(e) => setNoteDesc(e.target.value)}
                                placeholder="Brief topic notes for students..."
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        <label className="space-y-1 block">
                            <span className="font-bold">Select Document(s)</span>
                            <input
                                type="file"
                                multiple
                                onChange={(e) => setPickedFiles(Array.from(e.target.files || []))}
                                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                            {pickedFiles.length > 0
                                ? `${pickedFiles.length} file(s) selected (${pickedFiles
                                      .map((f) => `${f.name} · ${formatSize(f.size)}`)
                                      .join(", ")})`
                                : "Pick PDF, DOCX, XLSX, PPTX, TXT, Image, or Media files."}
                        </span>
                        <button
                            type="submit"
                            disabled={uploading || pickedFiles.length === 0 || !uploadSubjectId}
                            className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-2 disabled:opacity-50"
                        >
                            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                            Upload E-Note(s)
                        </button>
                    </div>
                </form>
            )}

            {/* Search & Format Filter Strip */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap gap-2 items-center">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search E-Notes by topic, subject, or file..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </div>

                    {isDirectorOversight && (
                        <select
                            value={selectedCampusId}
                            onChange={(e) => setSelectedCampusId(e.target.value)}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                            <option value="ALL">All Campuses</option>
                            {directorCampuses!.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.campusName}
                                </option>
                            ))}
                        </select>
                    )}

                    <select
                        value={subjectFilter}
                        onChange={(e) => setSubjectFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                        <option value="ALL">All Subjects ({notes.length})</option>
                        {uniqueSubjects.map(([id, name]) => (
                            <option key={id} value={id}>
                                {name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-wrap gap-1.5">
                    {(["ALL", "PDF", "WORD", "SPREADSHEET", "IMAGE", "MEDIA"] as const).map((fmt) => (
                        <button
                            key={fmt}
                            type="button"
                            onClick={() => setFormatFilter(fmt)}
                            className={`px-3 py-1 rounded-lg font-bold border ${
                                formatFilter === fmt
                                    ? "bg-primary text-white border-primary"
                                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                            }`}
                        >
                            {fmt === "ALL" ? "All Formats" : fmt}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading E-Notes...
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-200">
                    {error}
                </div>
            ) : filteredNotes.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                    No E-Notes match your current filter.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {filteredNotes.map((note) => {
                        const bucket = detectFormatBucket(note);
                        const canDelete =
                            mode === "manage" &&
                            (["ADMIN", "DIRECTOR"].includes(session.user.role) ||
                                note.uploaderId === session.user.id);
                        return (
                            <div
                                key={note.id}
                                className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-4 flex flex-col justify-between gap-3"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary dark:bg-cyan-950/60 dark:text-cyan-400 flex items-center justify-center shrink-0">
                                        {bucket === "PDF" ? (
                                            <BookOpenText className="w-5 h-5" />
                                        ) : (
                                            <FileText className="w-5 h-5" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-secondary/20 text-slate-900 dark:text-amber-200">
                                                {note.subject?.name || "Subject"}
                                            </span>
                                            {note.campusName && (
                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                    {note.campusName}
                                                </span>
                                            )}
                                            <span className="text-[10px] font-bold text-slate-400 uppercase">
                                                {bucket} • {formatSize(note.fileSize)}
                                            </span>
                                        </div>
                                        <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 mt-1 truncate">
                                            {note.title}
                                        </h4>
                                        {note.description && (
                                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                                                {note.description}
                                            </p>
                                        )}
                                        <p className="text-[11px] text-slate-400 mt-1 truncate">
                                            {note.fileName} • {note.uploader?.name || "Staff"}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handlePreviewOrDownload(note, false)}
                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        >
                                            <Eye className="w-3.5 h-3.5" />
                                            Preview
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handlePreviewOrDownload(note, true)}
                                            className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            Download
                                        </button>
                                    </div>

                                    {canDelete && (
                                        <button
                                            type="button"
                                            onClick={() => void handleDeleteNote(note.id)}
                                            className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                            title="Delete E-Note"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

