import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    BookOpenText,
    Building2,
    Check,
    Download,
    Eye,
    FileText,
    Loader2,
    Search,
    Trash2,
    Upload,
    Users,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { getSharedModuleVaultScope } from "../../lib/backgroundSyncService";
import { stageFileInOfflineBlobs } from "../../lib/offlineFiles";
import { uniportSyncEngine } from "../../lib/offlineSync";
import {
    MAX_ENOTE_BATCH_BYTES,
    computeENotesStats,
    detectENoteFormat,
    formatFileSize,
} from "../../lib/parityHelpers";
import {
    persistPortalSnapshot,
    portalFetch,
    portalFetchBlob,
    portalFetchWithVault,
} from "../../lib/portalApi";
import { subscribeVaultKey, subscribeVaultReconcile } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    sanitizeClientUploadError,
    uploadFileWithPresignedSlot,
} from "../../lib/portalUpload";
import { unifiedDb } from "../../lib/unifiedDb";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { OfflineColdNotice, SectionSkeleton } from "./SectionSkeleton";

interface StagedENoteFile {
    file: File;
    title: string;
    description: string;
}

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
        subjects?: Array<{
            id: string;
            name: string;
            classArmId?: string | null;
            allowedArmIds?: string[] | null;
        }>;
    }>;
    teacherAssignments?: Array<{
        subjectId: string;
        classId: string;
        classArmId?: string | null;
        subject?: { id: string; name: string; classArmId?: string | null };
        class?: { id: string; name: string };
        classArm?: { id: string; name: string } | null;
    }>;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

function resolveArmNames(targetArmIds: unknown, classArms: Array<{ id: string; name: string }> = []): string[] {
    if (!Array.isArray(targetArmIds) || targetArmIds.length === 0) return [];
    const byId = new Map(classArms.map((a) => [a.id, a.name]));
    return targetArmIds
        .map((id) => (typeof id === "string" ? byId.get(id) : undefined))
        .filter((n): n is string => Boolean(n));
}

function getFormatBadgeClass(bucket: string): string {
    switch (bucket) {
        case "PDF":
            return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800";
        case "WORD":
            return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-800";
        case "SPREADSHEET":
            return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800";
        case "SLIDE":
            return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800";
        case "IMAGE":
            return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-200 dark:border-purple-800";
        case "MEDIA":
            return "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-200 dark:border-cyan-800";
        default:
            return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700";
    }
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
    const [directorCampusTree, setDirectorCampusTree] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);

    // Repository / Library Filters
    const [search, setSearch] = useState("");
    const [formatFilter, setFormatFilter] = useState<string>("ALL");
    const [filterClassId, setFilterClassId] = useState<string>("");
    const [filterArmId, setFilterArmId] = useState<string>("");
    const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
    const [selectedCampusId, setSelectedCampusId] = useState(
        directorCampuses && directorCampuses.length > 0 ? "ALL" : propCampusId || ""
    );
    const [cachedBlobSet, setCachedBlobSet] = useState<Set<string>>(() => new Set());
    const [pinnedBlobSet, setPinnedBlobSet] = useState<Set<string>>(() => new Set());

    const effectiveCampusKey = propCampusId || session.activeCampusId || session.user.schoolId || "default";
    const enotesScope = useMemo(() => {
        if (directorCampuses && directorCampuses.length > 0) {
            return `director:${session.user.id}`;
        }
        return getSharedModuleVaultScope(session, propCampusId);
    }, [directorCampuses, propCampusId, session]);
    const enotesKey = useMemo(() => {
        if (directorCampuses && directorCampuses.length > 0) {
            return `enotes:${selectedCampusId || "ALL"}`;
        }
        if (session.user.role === "PARENT") {
            return `enotes:${effectiveCampusKey}:${studentId || "all"}`;
        }
        return `enotes:${effectiveCampusKey}`;
    }, [directorCampuses, effectiveCampusKey, selectedCampusId, session.user.role, studentId]);

    const refreshCachedBlobFlags = useCallback(async () => {
        try {
            const list = await unifiedDb.listCachedBlobIds(enotesScope);
            setCachedBlobSet(new Set(list.map((b) => b.blobId)));
            setPinnedBlobSet(new Set(list.filter((b) => b.pinned).map((b) => b.blobId)));
        } catch {
            // Ignore
        }
    }, [enotesScope]);

    // Staged Upload State (Manage Mode)
    const [selectedClassId, setSelectedClassId] = useState<string>("");
    const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
    const [targetArmIds, setTargetArmIds] = useState<string[]>([]);
    const [stagedFiles, setStagedFiles] = useState<StagedENoteFile[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [noteToDelete, setNoteToDelete] = useState<any | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const isDirectorOversight = Boolean(
        directorCampuses && directorCampuses.length > 0 && mode === "library"
    );
    const isTeacher = session.user.role === "TEACHER";

    // Build normalized class + subject + allowedArmIds list matching Web Teacher/Admin E-Notes scoping
    const uploadClasses = useMemo(() => {
        if (!teacherAssignments || teacherAssignments.length === 0) {
            return classes.map((c) => ({
                id: c.id,
                name: c.name,
                arms: c.arms || [],
                subjects: c.subjects || [],
            }));
        }

        const classMap = new Map<
            string,
            {
                id: string;
                name: string;
                arms: Array<{ id: string; name: string }>;
                subjects: Map<
                    string,
                    {
                        id: string;
                        name: string;
                        classArmId?: string | null;
                        allowedArmIds: string[] | null;
                    }
                >;
            }
        >();

        for (const ta of teacherAssignments) {
            const fullClass = classes.find((c) => c.id === ta.classId);
            const className = fullClass?.name || ta.class?.name || "Class";
            const arms =
                fullClass?.arms ||
                (ta.classArm ? [{ id: ta.classArm.id, name: ta.classArm.name }] : []);

            if (!classMap.has(ta.classId)) {
                classMap.set(ta.classId, {
                    id: ta.classId,
                    name: className,
                    arms,
                    subjects: new Map(),
                });
            }
            const entry = classMap.get(ta.classId)!;
            const existingSub = entry.subjects.get(ta.subjectId);
            const subName = ta.subject?.name || "Subject";
            if (!existingSub) {
                entry.subjects.set(ta.subjectId, {
                    id: ta.subjectId,
                    name: subName,
                    classArmId: ta.subject?.classArmId ?? ta.classArmId ?? null,
                    allowedArmIds: ta.classArmId ? [ta.classArmId] : null,
                });
            } else if (!ta.classArmId) {
                // Teacher holds whole-class assignment for this subject
                existingSub.allowedArmIds = null;
            } else if (existingSub.allowedArmIds !== null && !existingSub.allowedArmIds.includes(ta.classArmId)) {
                existingSub.allowedArmIds.push(ta.classArmId);
            }
        }

        return Array.from(classMap.values()).map((c) => ({
            id: c.id,
            name: c.name,
            arms: c.arms,
            subjects: Array.from(c.subjects.values()).sort((a, b) => a.name.localeCompare(b.name)),
        }));
    }, [classes, teacherAssignments]);

    useEffect(() => {
        if (!selectedClassId && uploadClasses[0]?.id) {
            setSelectedClassId(uploadClasses[0].id);
        }
    }, [selectedClassId, uploadClasses]);

    const activeUploadClass = useMemo(
        () => uploadClasses.find((c) => c.id === selectedClassId),
        [uploadClasses, selectedClassId]
    );
    const activeClassArms = useMemo(
        () => activeUploadClass?.arms || [],
        [activeUploadClass]
    );

    const selectableSubjects = useMemo(() => {
        if (!activeUploadClass) return [];
        return activeUploadClass.subjects.filter((s) => {
            if (targetArmIds.length === 0) return true;
            if (s.classArmId) return targetArmIds.includes(s.classArmId);
            if (Array.isArray(s.allowedArmIds)) {
                return s.allowedArmIds.some((id) => targetArmIds.includes(id));
            }
            return true;
        });
    }, [activeUploadClass, targetArmIds]);

    const activeUploadSubject = activeUploadClass?.subjects.find(
        (s) => s.id === selectedSubjectId
    );

    const selectableArms = useMemo(() => {
        if (!activeUploadClass) return [];
        if (activeUploadSubject?.classArmId) {
            return activeClassArms.filter((a) => a.id === activeUploadSubject.classArmId);
        }
        if (activeUploadSubject && Array.isArray(activeUploadSubject.allowedArmIds)) {
            return activeClassArms.filter((a) =>
                activeUploadSubject.allowedArmIds!.includes(a.id)
            );
        }
        if (isTeacher) {
            const hasFullClassSubject = activeUploadClass.subjects.some(
                (s) => !s.classArmId && !Array.isArray(s.allowedArmIds)
            );
            if (!hasFullClassSubject) {
                const unionArmIds = new Set<string>();
                for (const s of activeUploadClass.subjects) {
                    if (s.classArmId) unionArmIds.add(s.classArmId);
                    if (Array.isArray(s.allowedArmIds)) {
                        s.allowedArmIds.forEach((id) => unionArmIds.add(id));
                    }
                }
                return activeClassArms.filter((a) => unionArmIds.has(a.id));
            }
        }
        return activeClassArms;
    }, [activeClassArms, activeUploadClass, activeUploadSubject, isTeacher]);

    const canTargetWholeClass = useMemo(() => {
        if (!activeUploadClass) return true;
        if (activeUploadSubject?.classArmId) return false;
        if (activeUploadSubject && Array.isArray(activeUploadSubject.allowedArmIds)) return false;
        if (isTeacher) {
            return activeUploadClass.subjects.some(
                (s) => !s.classArmId && !Array.isArray(s.allowedArmIds)
            );
        }
        return true;
    }, [activeUploadClass, activeUploadSubject, isTeacher]);

    const armSelectionMissing =
        Boolean(selectedClassId) &&
        selectableArms.length > 0 &&
        !canTargetWholeClass &&
        targetArmIds.length === 0;

    const allArmsSelected = canTargetWholeClass
        ? targetArmIds.length === 0
        : selectableArms.length > 0 &&
          selectableArms.every((a) => targetArmIds.includes(a.id));

    const handleUploadClassChange = (cid: string) => {
        setSelectedClassId(cid);
        setSelectedSubjectId("");
        setTargetArmIds([]);
    };

    const handleUploadSubjectChange = (sid: string) => {
        setSelectedSubjectId(sid);
        if (!activeUploadClass || !sid) {
            setTargetArmIds([]);
            return;
        }
        const subj = activeUploadClass.subjects.find((s) => s.id === sid);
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
            const next = prev.includes(armId) ? prev.filter((id) => id !== armId) : [...prev, armId];
            if (selectedSubjectId && activeUploadClass && next.length > 0) {
                const subj = activeUploadClass.subjects.find((s) => s.id === selectedSubjectId);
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

    const loadNotes = useCallback(async () => {
        if (notes.length === 0) setLoading(true);
        setError(null);
        try {
            if (isDirectorOversight) {
                const res = await portalFetchWithVault<{ notes: any[]; campuses?: any[] }>(
                    enotesScope,
                    enotesKey,
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({
                        view: "enotes",
                        campusId: selectedCampusId === "ALL" ? undefined : selectedCampusId,
                    }),
                    { token: session.token },
                    (fresh) => {
                        setNotes(fresh?.notes || []);
                        if (Array.isArray(fresh?.campuses)) {
                            setDirectorCampusTree(fresh.campuses);
                        }
                    }
                );
                setNotes(res?.data?.notes || []);
                if (Array.isArray(res?.data?.campuses)) {
                    setDirectorCampusTree(res.data.campuses);
                }
            } else {
                const res = await portalFetchWithVault<{ notes: any[] }>(
                    enotesScope,
                    enotesKey,
                    PORTAL_ENDPOINTS.ENOTES({
                        campusId: propCampusId,
                        studentId,
                    }),
                    { token: session.token, campusId: propCampusId },
                    (fresh) => {
                        setNotes(fresh?.notes || []);
                    }
                );
                setNotes(res?.data?.notes || []);
            }
            void refreshCachedBlobFlags();
        } catch (err: any) {
            if (notes.length === 0) {
                setError(err?.message || "Failed to load E-Notes library.");
            }
        } finally {
            setLoading(false);
        }
    }, [
        enotesKey,
        enotesScope,
        isDirectorOversight,
        notes.length,
        propCampusId,
        refreshCachedBlobFlags,
        selectedCampusId,
        session.token,
        studentId,
    ]);

    useEffect(() => {
        void loadNotes();
    }, [loadNotes]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(enotesScope, enotesKey, (entry) => {
            if (entry?.data?.notes) {
                setNotes(entry.data.notes);
                if (Array.isArray(entry.data.campuses)) {
                    setDirectorCampusTree(entry.data.campuses);
                }
            }
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadNotes();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [enotesKey, enotesScope, loadNotes]);

    const addFilesToStage = useCallback(
        (incoming: FileList | File[]) => {
            const arr = Array.from(incoming);
            const currentBytes = stagedFiles.reduce((s, f) => s + f.file.size, 0);
            const incomingBytes = arr.reduce((s, f) => s + f.size, 0);
            if (currentBytes + incomingBytes > MAX_ENOTE_BATCH_BYTES) {
                setUploadError("Adding these files would exceed the 50 MB batch upload limit.");
                return;
            }
            setUploadError(null);
            setStagedFiles((prev) => [
                ...prev,
                ...arr.map((file) => ({
                    file,
                    title: file.name.replace(/\.[^.]+$/, ""),
                    description: "",
                })),
            ]);
        },
        [stagedFiles]
    );

    const handleUploadSubmit = async () => {
        if (!selectedSubjectId || stagedFiles.length === 0 || armSelectionMissing) return;
        const largestStagedSize = stagedFiles.reduce((m, pf) => Math.max(m, pf.file.size), 0);
        setUploading(true);
        setUploadError(null);

        const queueOfflineEnoteUpload = async () => {
            const stagedNotes: any[] = [];
            const blobIds: string[] = [];
            const optimisticItems: any[] = [];
            const subjMeta = activeUploadSubject;
            const clsMeta = activeUploadClass;

            for (const pf of stagedFiles) {
                const staged = await stageFileInOfflineBlobs({
                    scope: enotesScope,
                    file: pf.file,
                    kind: "OUTBOX_UPLOAD",
                });
                blobIds.push(staged.blobId);
                const cleanTitle = pf.title.trim() || pf.file.name.replace(/\.[^.]+$/, "");
                const cleanDesc = pf.description.trim();
                stagedNotes.push({
                    stagedBlobId: staged.blobId,
                    title: cleanTitle,
                    description: cleanDesc,
                    fileName: pf.file.name,
                    fileSize: pf.file.size,
                    mimeType: pf.file.type || "application/octet-stream",
                });
                const tempId = `offline_enote_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                optimisticItems.push({
                    id: tempId,
                    pendingSync: true,
                    title: cleanTitle,
                    description: cleanDesc || null,
                    fileName: pf.file.name,
                    fileSize: pf.file.size,
                    mimeType: pf.file.type || "application/octet-stream",
                    subjectId: selectedSubjectId,
                    targetArmIds,
                    uploaderId: session.user.id,
                    uploaderName: session.user.name,
                    subject: {
                        id: selectedSubjectId,
                        name: subjMeta?.name || "Subject",
                        classId: clsMeta?.id || "",
                        class: clsMeta ? { id: clsMeta.id, name: clsMeta.name, arms: clsMeta.arms || [] } : undefined,
                    },
                    createdAt: new Date().toISOString(),
                });
            }

            const nextList = [...optimisticItems, ...notes];
            setNotes(nextList);
            await persistPortalSnapshot(enotesScope, enotesKey, { notes: nextList });

            await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: propCampusId || session.activeCampusId || null,
                action: "ENOTE_CREATE",
                label: `Upload ${stagedFiles.length} E-Note(s)`,
                payload: {
                    campusId: propCampusId,
                    subjectId: selectedSubjectId,
                    targetArmIds,
                    notes: stagedNotes,
                },
                token: session.token,
                attachmentBlobIds: blobIds,
                snapshotPatches: [{ scope: enotesScope, key: enotesKey }],
            });

            setStagedFiles([]);
            onToast?.(
                `${stagedFiles.length} E-Note${stagedFiles.length > 1 ? "s" : ""} staged offline & queued to upload automatically when connected.`
            );
        };

        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            try {
                await queueOfflineEnoteUpload();
            } catch (err: any) {
                setUploadError(err?.message || "Could not stage E-Notes offline.");
            } finally {
                setUploading(false);
            }
            return;
        }

        try {
            const presignedRes = await portalFetch<{
                provider: string;
                urls: Array<{
                    storagePath: string;
                    signedUrl: string;
                    signedHeaders?: Record<string, string>;
                }>;
            }>(PORTAL_ENDPOINTS.ENOTE_PRESIGNED(), {
                method: "POST",
                token: session.token,
                campusId: propCampusId,
                body: JSON.stringify({
                    campusId: propCampusId,
                    subjectId: selectedSubjectId,
                    targetArmIds,
                    supportsBlobFailover: true,
                    files: stagedFiles.map((pf) => ({
                        name: pf.file.name,
                        size: pf.file.size,
                        type: pf.file.type,
                    })),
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

            for (let i = 0; i < stagedFiles.length; i++) {
                const pf = stagedFiles[i];
                const slot = presignedRes.urls[i];
                if (!pf || !slot) continue;
                const finalStoragePath = await uploadFileWithPresignedSlot({
                    provider: presignedRes.provider,
                    slot,
                    file: pf.file,
                    token: session.token,
                    campusId: propCampusId,
                    context: "enote",
                    route: "/api/enotes/presigned",
                });

                uploadedRecords.push({
                    title: pf.title.trim() || pf.file.name.replace(/\.[^.]+$/, ""),
                    description: pf.description.trim(),
                    fileName: pf.file.name,
                    fileSize: pf.file.size,
                    mimeType: pf.file.type || "application/octet-stream",
                    storagePath: finalStoragePath,
                });
            }

            await portalFetch(PORTAL_ENDPOINTS.ENOTES(), {
                method: "POST",
                token: session.token,
                campusId: propCampusId,
                body: JSON.stringify({
                    campusId: propCampusId,
                    subjectId: selectedSubjectId,
                    targetArmIds,
                    notes: uploadedRecords,
                }),
            });

            setStagedFiles([]);
            onToast?.(
                `Published ${uploadedRecords.length} E-Note resource${uploadedRecords.length > 1 ? "s" : ""} successfully.`
            );
            void loadNotes();
        } catch (err: any) {
            if (typeof navigator !== "undefined" && navigator.onLine === false) {
                await queueOfflineEnoteUpload();
            } else {
                const msg = sanitizeClientUploadError({
                    error: err,
                    fileSizeBytes: largestStagedSize,
                    context: "enote",
                });
                setUploadError(msg);
                onToast?.(msg);
            }
        } finally {
            setUploading(false);
        }
    };

    const confirmDeleteNote = async () => {
        if (!noteToDelete) return;
        const targetId = noteToDelete.id;
        const isPendingLocal = Boolean(noteToDelete.pendingSync) || String(targetId).startsWith("offline_enote_");
        setDeletingId(targetId);
        setNoteToDelete(null);
        try {
            const nextNotes = notes.filter((n) => n.id !== targetId);
            setNotes(nextNotes);
            await persistPortalSnapshot(enotesScope, enotesKey, { notes: nextNotes });
            await unifiedDb.deleteBlob(`enote:${targetId}`).catch(() => {});

            if (!isPendingLocal) {
                const res = await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: propCampusId || session.activeCampusId || null,
                    action: "ENOTE_DELETE",
                    label: `Delete E-Note "${noteToDelete.title || noteToDelete.fileName}"`,
                    payload: { noteId: targetId },
                    token: session.token,
                    snapshotPatches: [{ scope: enotesScope, key: enotesKey }],
                });
                onToast?.(
                    res.syncedImmediately
                        ? "Study resource deleted."
                        : "E-Note removed offline & queued for sync."
                );
            } else {
                onToast?.("Local staged E-Note removed.");
            }
        } catch (err: any) {
            onToast?.(err?.message || "Failed to delete E-Note.");
        } finally {
            setDeletingId(null);
        }
    };

    const handlePreviewOrDownload = (note: any, autoDownload: boolean) => {
        if (autoDownload) armNextPreviewAutoSave();
        const url = autoDownload
            ? PORTAL_ENDPOINTS.ENOTE_DOWNLOAD_FILE(note.id)
            : PORTAL_ENDPOINTS.ENOTE_DOWNLOAD_INLINE(note.id);
        const blobKey = `enote:${note.id}`;
        onOpenDocument(
            {
                title: note.title || note.fileName,
                subtitle: `${note.subject?.name || "E-Note"} • ${note.fileName}`,
                filename: note.fileName || "e-note",
                mimeType: note.mimeType || "application/octet-stream",
                offlineBlobId: blobKey,
                offlineScope: enotesScope,
            },
            () => portalFetchBlob(url, { token: session.token }).then((b) => {
                void refreshCachedBlobFlags();
                return b;
            })
        );
    };

    const availableFilterClasses = useMemo(() => {
        if (!isDirectorOversight) return uploadClasses;
        if (selectedCampusId !== "ALL") {
            const match = directorCampusTree.find((c) => c.campusId === selectedCampusId);
            return (match?.classes || []).map((cls: any) => ({
                id: cls.id,
                name: cls.name,
                arms: cls.arms || [],
                subjects: (cls.subjects || []).map((sName: string) => ({ id: sName, name: sName })),
            }));
        }
        const map = new Map<string, any>();
        for (const c of directorCampusTree) {
            for (const cls of c.classes || []) {
                const key = `${c.campusId}::${cls.id}`;
                map.set(key, {
                    id: cls.id,
                    name: `${cls.name} (${c.campusName})`,
                    arms: cls.arms || [],
                    subjects: (cls.subjects || []).map((sName: string) => ({ id: sName, name: sName })),
                });
            }
        }
        return Array.from(map.values());
    }, [directorCampusTree, isDirectorOversight, selectedCampusId, uploadClasses]);

    const stats = useMemo(
        () =>
            computeENotesStats(
                notes,
                isDirectorOversight ? availableFilterClasses.length : uploadClasses.length
            ),
        [notes, isDirectorOversight, availableFilterClasses.length, uploadClasses.length]
    );

    const uniqueSubjects = useMemo(() => {
        const m = new Map<string, { name: string; count: number }>();
        for (const n of notes) {
            const sid = isDirectorOversight ? n.subjectName || n.subject?.name : n.subject?.id || n.subjectId;
            const sname = n.subject?.name || n.subjectName;
            if (!sid || !sname) continue;
            const cur = m.get(sid);
            m.set(sid, { name: sname, count: (cur?.count || 0) + 1 });
        }
        return Array.from(m.entries());
    }, [notes, isDirectorOversight]);

    const filterClassObj = availableFilterClasses.find((c: any) => c.id === filterClassId);
    const filterArms = filterClassObj?.arms || [];
    const filterSubjects = filterClassObj?.subjects || [];

    const filteredNotes = useMemo(() => {
        const q = search.trim().toLowerCase();
        return notes.filter((n) => {
            const noteClassId = n.subject?.class?.id || n.subject?.classId || n.classId;
            const noteSubjectId = n.subjectId || n.subject?.id;
            const noteSubjectName = n.subject?.name || n.subjectName || "";
            const noteUploaderName = n.uploader?.name || n.uploaderName || "";
            const targetIds: string[] = Array.isArray(n.targetArmIds) ? n.targetArmIds : [];

            if (filterClassId && noteClassId !== filterClassId) return false;
            if (filterArmId === "__ALL_ARMS__") {
                if (targetIds.length > 0) return false;
            } else if (filterArmId && targetIds.length > 0 && !targetIds.includes(filterArmId)) {
                return false;
            }
            if (
                subjectFilter !== "ALL" &&
                noteSubjectId !== subjectFilter &&
                noteSubjectName !== subjectFilter
            ) {
                return false;
            }
            if (
                formatFilter !== "ALL" &&
                detectENoteFormat(n.mimeType, n.fileName).bucket !== formatFilter
            ) {
                return false;
            }
            if (q) {
                const hay = `${n.title || ""} ${n.description || ""} ${n.fileName || ""} ${noteSubjectName} ${
                    n.className || n.subject?.class?.name || ""
                } ${noteUploaderName} ${n.campusName || ""}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [filterArmId, filterClassId, formatFilter, notes, search, subjectFilter]);

    const groupedByClass = useMemo(() => {
        const map: Record<
            string,
            {
                className: string;
                subjects: Record<string, { subjectName: string; notes: any[] }>;
            }
        > = {};
        for (const n of filteredNotes) {
            const cid = n.subject?.class?.id || n.subject?.classId || n.classId || "general";
            const cname =
                n.subject?.class?.name ||
                (n.className ? `${n.className}${n.campusName ? ` • ${n.campusName}` : ""}` : "Class Curriculum");
            const sid = n.subject?.id || n.subjectId || n.subjectName || "subject";
            const sname = n.subject?.name || n.subjectName || "Subject";
            if (!map[cid]) map[cid] = { className: cname, subjects: {} };
            if (!map[cid].subjects[sid]) {
                map[cid].subjects[sid] = { subjectName: sname, notes: [] };
            }
            map[cid].subjects[sid].notes.push(n);
        }
        return map;
    }, [filteredNotes]);

    const stagedTotalBytes = stagedFiles.reduce((s, f) => s + f.file.size, 0);
    const stagedPercent = Math.min(100, Math.round((stagedTotalBytes / MAX_ENOTE_BATCH_BYTES) * 100));

    return (
        <div className="space-y-5">
            {/* 4-Card Repository Overview Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary bg-white dark:bg-[#090f24] p-4 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {mode === "manage" ? "Published Resources" : "Available Study Guides"}
                    </p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {stats.totalResources}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {mode === "manage" ? "Classes Covered" : "Subjects Covered"}
                    </p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {mode === "manage" ? (
                            <>
                                {stats.classesCovered}{" "}
                                <span className="text-sm font-semibold text-slate-400">
                                    / {uploadClasses.length}
                                </span>
                            </>
                        ) : (
                            stats.subjectsCovered
                        )}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {mode === "manage" ? "Subjects with Notes" : "New This Week (7d)"}
                    </p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {mode === "manage" ? stats.subjectsCovered : stats.recent7dCount}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Repository Size
                    </p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                        {formatFileSize(stats.totalSize)}
                    </p>
                </div>
            </div>

            {/* Director Cross-Campus E-Notes Summary Cards */}
            {isDirectorOversight && directorCampusTree.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                    {directorCampusTree.map((c) => {
                        const isSel = selectedCampusId === c.campusId;
                        return (
                            <button
                                key={c.campusId}
                                type="button"
                                onClick={() => {
                                    setSelectedCampusId(isSel ? "ALL" : c.campusId);
                                    setFilterClassId("");
                                    setFilterArmId("");
                                    setSubjectFilter("ALL");
                                }}
                                className={`text-left rounded-2xl border p-4 transition-all bg-white dark:bg-[#090f24] shadow-sm ${
                                    isSel
                                        ? "border-primary ring-2 ring-primary/20"
                                        : "border-slate-200 dark:border-slate-800 hover:border-primary/40"
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <span className="font-black text-sm inline-flex items-center gap-1.5">
                                        <Building2 className="w-4 h-4 text-primary" />
                                        {c.campusName}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold text-[10px]">
                                        {c.noteCount} Notes
                                    </span>
                                </div>
                                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Subjects</p>
                                        <p className="font-black">{c.subjectCount}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Authors</p>
                                        <p className="font-black">{c.contributorCount}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Size</p>
                                        <p className="font-black">{formatFileSize(c.totalSizeBytes || 0)}</p>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            <div className={mode === "manage" ? "grid grid-cols-1 xl:grid-cols-12 gap-5 items-start" : "space-y-5"}>
                {/* Left Column (Manage Mode): Staged Multi-File Upload Panel */}
                {mode === "manage" && (
                    <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden text-xs">
                        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                            <Upload className="w-4 h-4 text-primary dark:text-primary-accent" />
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                                    Upload Study Resources
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Up to 50 MB total per batch · Edit title &amp; study notes per file.
                                </p>
                            </div>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="space-y-1 block">
                                    <span className="font-bold text-slate-700 dark:text-slate-300">
                                        Target Class *
                                    </span>
                                    <select
                                        value={selectedClassId}
                                        onChange={(e) => handleUploadClassChange(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    >
                                        <option value="">Select class...</option>
                                        {uploadClasses.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label className="space-y-1 block">
                                    <span className="font-bold text-slate-700 dark:text-slate-300">
                                        Subject *
                                    </span>
                                    <select
                                        value={selectedSubjectId}
                                        onChange={(e) => handleUploadSubjectChange(e.target.value)}
                                        disabled={!selectedClassId}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold disabled:opacity-50"
                                    >
                                        <option value="">Select subject...</option>
                                        {selectableSubjects.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            {/* Interactive Arm Multi-Selector */}
                            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                                        <Users className="w-3.5 h-3.5" /> Target Class Arms
                                    </span>
                                    {activeUploadClass && selectableArms.length > 0 && (
                                        <span
                                            className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                                                armSelectionMissing
                                                    ? "bg-rose-50 border-rose-200 text-rose-700"
                                                    : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                            }`}
                                        >
                                            {armSelectionMissing
                                                ? "Select at least 1 arm"
                                                : allArmsSelected
                                                  ? `${canTargetWholeClass ? "All Arms" : "All Assigned Arms"} (${selectableArms.length})`
                                                  : `${targetArmIds.length} of ${selectableArms.length} Arm(s)`}
                                        </span>
                                    )}
                                </div>

                                {!activeUploadClass ? (
                                    <p className="text-[11px] text-slate-500">
                                        Choose a target class above to pick arms or publish to all arms.
                                    </p>
                                ) : selectableArms.length === 0 ? (
                                    <p className="text-[11px] text-slate-500">
                                        {activeUploadClass.name} has no sub-arms — all students in {activeUploadClass.name} will receive this resource.
                                    </p>
                                ) : (
                                    <div className="flex flex-wrap gap-1.5">
                                        <button
                                            type="button"
                                            onClick={selectAllArms}
                                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold border ${
                                                allArmsSelected
                                                    ? "bg-primary text-white border-primary"
                                                    : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                            }`}
                                        >
                                            <Check className={`w-3 h-3 ${allArmsSelected ? "opacity-100" : "opacity-25"}`} />
                                            {canTargetWholeClass ? "All Arms" : "All Assigned Arms"}
                                        </button>
                                        {selectableArms.map((arm) => {
                                            const active = targetArmIds.includes(arm.id);
                                            return (
                                                <button
                                                    key={arm.id}
                                                    type="button"
                                                    onClick={() => toggleArm(arm.id)}
                                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold border ${
                                                        active
                                                            ? "bg-slate-900 dark:bg-primary text-white border-slate-900 dark:border-primary"
                                                            : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                                    }`}
                                                >
                                                    <Check className={`w-3 h-3 ${active ? "opacity-100" : "opacity-25"}`} />
                                                    {activeUploadClass.name} {arm.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Drag-and-Drop Dropzone */}
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    if (e.dataTransfer.files.length) addFilesToStage(e.dataTransfer.files);
                                }}
                                onClick={() => fileInputRef.current?.click()}
                                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
                                    isDragging
                                        ? "border-primary bg-primary/5"
                                        : "border-slate-200 dark:border-slate-700 hover:border-primary/40 hover:bg-slate-50 dark:hover:bg-slate-900/50"
                                }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    multiple
                                    className="hidden"
                                    onChange={(e) => {
                                        if (e.target.files?.length) addFilesToStage(e.target.files);
                                        e.currentTarget.value = "";
                                    }}
                                />
                                <p className="font-bold text-slate-800 dark:text-slate-200">
                                    Drop study files here or click to browse
                                </p>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    PDF, Word, PowerPoint, Excel, Images, Audio, or Video (max 50 MB)
                                </p>
                            </div>

                            {/* Staged Files List with Per-File Title & Description */}
                            {stagedFiles.length > 0 && (
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-bold text-slate-700 dark:text-slate-300">
                                            {stagedFiles.length} file{stagedFiles.length > 1 ? "s" : ""} staged (
                                            {formatFileSize(stagedTotalBytes)} / 50 MB)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setStagedFiles([])}
                                            className="font-bold text-rose-600"
                                        >
                                            Clear all
                                        </button>
                                    </div>
                                    <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all ${
                                                stagedTotalBytes > MAX_ENOTE_BATCH_BYTES
                                                    ? "bg-rose-600"
                                                    : "bg-primary"
                                            }`}
                                            style={{ width: `${stagedPercent}%` }}
                                        />
                                    </div>

                                    <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                                        {stagedFiles.map((pf, idx) => {
                                            const fmt = detectENoteFormat(pf.file.type, pf.file.name);
                                            return (
                                                <div
                                                    key={`${pf.file.name}-${idx}`}
                                                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span
                                                                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${getFormatBadgeClass(fmt.bucket)}`}
                                                            >
                                                                {fmt.label}
                                                            </span>
                                                            <span className="truncate text-slate-600 dark:text-slate-300 font-semibold">
                                                                {pf.file.name} ({formatFileSize(pf.file.size)})
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setStagedFiles((prev) => prev.filter((_, i) => i !== idx))
                                                            }
                                                            className="text-slate-400 hover:text-rose-600 font-bold shrink-0"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>

                                                    <input
                                                        value={pf.title}
                                                        onChange={(e) =>
                                                            setStagedFiles((prev) =>
                                                                prev.map((item, i) =>
                                                                    i === idx ? { ...item, title: e.target.value } : item
                                                                )
                                                            )
                                                        }
                                                        placeholder="Resource title (e.g. Week 3 Algebra Handout)"
                                                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                                                    />

                                                    <textarea
                                                        rows={2}
                                                        value={pf.description}
                                                        onChange={(e) =>
                                                            setStagedFiles((prev) =>
                                                                prev.map((item, i) =>
                                                                    i === idx
                                                                        ? { ...item, description: e.target.value }
                                                                        : item
                                                                )
                                                            )
                                                        }
                                                        placeholder="Optional summary or study instructions..."
                                                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 resize-none"
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {uploadError && (
                                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-semibold">
                                    {uploadError}
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => void handleUploadSubmit()}
                                disabled={
                                    uploading ||
                                    !selectedSubjectId ||
                                    armSelectionMissing ||
                                    stagedFiles.length === 0 ||
                                    stagedTotalBytes > MAX_ENOTE_BATCH_BYTES
                                }
                                className="w-full py-2.5 rounded-xl bg-primary text-white font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {uploading ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Upload className="w-4 h-4" />
                                )}
                                {uploading
                                    ? "Publishing Resources..."
                                    : stagedFiles.length > 0
                                      ? `Publish ${stagedFiles.length} Resource${stagedFiles.length > 1 ? "s" : ""}`
                                      : "Publish Resources"}
                            </button>
                        </div>
                    </div>
                )}

                {/* Right Column (or Full Width in Library Mode): Published E-Notes Repository */}
                <div
                    className={`${
                        mode === "manage" ? "xl:col-span-7" : ""
                    } rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden text-xs`}
                >
                    <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                                    {mode === "manage"
                                        ? "Published E-Notes Repository"
                                        : "Digital E-Notes & Study Guides"}
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Showing {filteredNotes.length} of {notes.length} resource
                                    {notes.length === 1 ? "" : "s"}
                                </p>
                            </div>
                            {(search || formatFilter !== "ALL" || subjectFilter !== "ALL" || filterClassId || filterArmId) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch("");
                                        setFormatFilter("ALL");
                                        setSubjectFilter("ALL");
                                        setFilterClassId("");
                                        setFilterArmId("");
                                    }}
                                    className="font-bold text-rose-600 hover:underline"
                                >
                                    Reset Filters
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap gap-2 items-center">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search by title, subject, file, or uploader..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </div>

                            {isDirectorOversight && (
                                <select
                                    value={selectedCampusId}
                                    onChange={(e) => {
                                        setSelectedCampusId(e.target.value);
                                        setFilterClassId("");
                                        setFilterArmId("");
                                        setSubjectFilter("ALL");
                                    }}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                >
                                    <option value="ALL">All Campuses</option>
                                    {directorCampuses!.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.campusName}
                                        </option>
                                    ))}
                                </select>
                            )}

                            {(mode === "manage" || isDirectorOversight) && availableFilterClasses.length > 0 && (
                                <>
                                    <select
                                        value={filterClassId}
                                        onChange={(e) => {
                                            setFilterClassId(e.target.value);
                                            setFilterArmId("");
                                            setSubjectFilter("ALL");
                                        }}
                                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    >
                                        <option value="">All Classes</option>
                                        {availableFilterClasses.map((c: any) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        value={filterArmId}
                                        onChange={(e) => setFilterArmId(e.target.value)}
                                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                    >
                                        <option value="">All Arms &amp; Broadcasts</option>
                                        <option value="__ALL_ARMS__">All-Arms Broadcast Only</option>
                                        {filterArms.map((a: any) => (
                                            <option key={a.id} value={a.id}>
                                                {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </>
                            )}

                            <select
                                value={subjectFilter}
                                onChange={(e) => setSubjectFilter(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                <option value="ALL">All Subjects ({notes.length})</option>
                                {(filterClassId ? filterSubjects : uniqueSubjects.map(([id, v]) => ({ id, name: `${v.name} (${v.count})` }))).map(
                                    (s: any) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    )
                                )}
                            </select>
                        </div>

                        {/* Format Filter Pills */}
                        <div className="flex flex-wrap gap-1.5">
                            {(["ALL", "PDF", "WORD", "SPREADSHEET", "SLIDE", "IMAGE", "MEDIA"] as const).map(
                                (fmt) => (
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
                                )
                            )}
                        </div>
                    </div>

                    {loading && notes.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <SectionSkeleton variant="directory" label="Loading E-Notes" />
                        </div>
                    ) : error && notes.length === 0 ? (
                        typeof navigator !== "undefined" && !navigator.onLine ? (
                            <OfflineColdNotice
                                title="E-Notes Not Synced Offline Yet"
                                onRetry={() => void loadNotes()}
                                isOnline={false}
                            />
                        ) : (
                            <div className="p-5 text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/30">
                                {error}
                            </div>
                        )
                    ) : Object.keys(groupedByClass).length === 0 ? (
                        <div className="py-14 px-6 text-center text-slate-400">
                            No E-Notes match your current filter.
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-200 dark:divide-slate-800">
                            {Object.entries(groupedByClass).map(([cid, classGroup]) => (
                                <div key={cid}>
                                    <div className="px-5 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 font-bold uppercase tracking-wider text-[11px] text-slate-600 dark:text-slate-300">
                                        {classGroup.className}
                                    </div>
                                    {Object.entries(classGroup.subjects).map(([sid, subjGroup]) => (
                                        <div
                                            key={sid}
                                            className="divide-y divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                                        >
                                            <div className="px-5 py-2 bg-white dark:bg-[#090f24] flex items-center justify-between">
                                                <span className="font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                                                    <BookOpenText className="w-3.5 h-3.5 text-primary" />
                                                    {subjGroup.subjectName}
                                                </span>
                                                <span className="text-[11px] text-slate-500 font-semibold">
                                                    {subjGroup.notes.length} resource
                                                    {subjGroup.notes.length === 1 ? "" : "s"}
                                                </span>
                                            </div>

                                            {subjGroup.notes.map((note) => {
                                                const fmt = detectENoteFormat(note.mimeType, note.fileName);
                                                const isDeleting = deletingId === note.id;
                                                const canDelete =
                                                    mode === "manage" &&
                                                    (["ADMIN", "DIRECTOR", "SUPERADMIN"].includes(
                                                        session.user.role
                                                    ) ||
                                                        note.uploaderId === session.user.id);
                                                const classArmsForNote =
                                                    note.subject?.class?.arms ||
                                                    uploadClasses.find(
                                                        (c) =>
                                                            c.id ===
                                                            (note.subject?.class?.id || note.subject?.classId)
                                                    )?.arms ||
                                                    [];
                                                const armNames =
                                                    Array.isArray(note.targetArmNames) && note.targetArmNames.length > 0
                                                        ? note.targetArmNames
                                                        : resolveArmNames(
                                                              note.targetArmIds,
                                                              classArmsForNote
                                                          );

                                                return (
                                                    <div
                                                        key={note.id}
                                                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                                                    >
                                                        <div className="flex items-start gap-3 min-w-0">
                                                            <span
                                                                className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 mt-0.5 ${getFormatBadgeClass(fmt.bucket)}`}
                                                            >
                                                                {fmt.label}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                                                                        {note.title || note.fileName}
                                                                    </p>
                                                                    <span
                                                                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                                                                            armNames.length > 0
                                                                                ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800"
                                                                                : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                                                                        }`}
                                                                    >
                                                                        {armNames.length > 0
                                                                            ? armNames.join(", ")
                                                                            : "All Arms"}
                                                                    </span>
                                                                    {note.campusName && (
                                                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                                            {note.campusName}
                                                                        </span>
                                                                    )}
                                                                    {note.pendingSync && (
                                                                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold">
                                                                            Pending Sync
                                                                        </span>
                                                                    )}
                                                                    {(cachedBlobSet.has(`enote:${note.id}`) || pinnedBlobSet.has(`enote:${note.id}`)) && (
                                                                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                                                                            {pinnedBlobSet.has(`enote:${note.id}`) ? "Offline Pinned" : "Saved Offline"}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {note.description && (
                                                                    <p className="text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                                                                        {note.description}
                                                                    </p>
                                                                )}
                                                                <p className="text-[11px] text-slate-400 mt-1 truncate">
                                                                    {note.fileName} • {formatFileSize(note.fileSize)} •{" "}
                                                                    {note.uploader?.name || note.uploaderName || "Staff"}
                                                                    {note.uploaderRole ? ` (${note.uploaderRole})` : ""}
                                                                    {note.createdAt
                                                                        ? ` • ${new Date(note.createdAt).toLocaleDateString()}`
                                                                        : ""}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => handlePreviewOrDownload(note, false)}
                                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                            >
                                                                <Eye className="w-3.5 h-3.5" /> Preview
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handlePreviewOrDownload(note, true)}
                                                                className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1"
                                                            >
                                                                <Download className="w-3.5 h-3.5" /> Download
                                                            </button>
                                                            {canDelete && (
                                                                <button
                                                                    type="button"
                                                                    disabled={isDeleting}
                                                                    onClick={() => setNoteToDelete(note)}
                                                                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                                                    title="Delete E-Note"
                                                                >
                                                                    {isDeleting ? (
                                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                                    ) : (
                                                                        <Trash2 className="w-4 h-4" />
                                                                    )}
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {noteToDelete && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-xl">
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-black flex items-center gap-2 text-slate-900 dark:text-white">
                                <FileText className="w-4 h-4 text-rose-600" />
                                Delete Study Resource
                            </h4>
                            <button type="button" onClick={() => setNoteToDelete(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">
                            Permanently remove{" "}
                            <strong className="text-slate-900 dark:text-white">
                                {noteToDelete.title || noteToDelete.fileName}
                            </strong>
                            ? Students will no longer be able to download this file.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setNoteToDelete(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void confirmDeleteNote()}
                                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold"
                            >
                                Delete Resource
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
