"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    Building2,
    Check,
    CheckSquare,
    Download,
    Eye,
    FileText,
    Loader2,
    Megaphone,
    Paperclip,
    Search,
    Send,
    ShieldCheck,
    Square,
    Trash2,
    UploadCloud,
    UserCheck,
    X,
} from "lucide-react";
import { formatBytes, MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";
import {
    deleteDirectorAnnouncement,
    sendDirectorAnnouncement,
} from "@/app/actions/director-announcements";

interface CampusInfo {
    id: string;
    campusName: string;
    status: string;
}

interface CampusAdminRecipient {
    id: string;
    name: string;
    email: string;
    roleTitle: string;
    isApproved: boolean;
    campusId: string;
    campusName: string;
    campusStatus: string;
}

interface DirectorAnnouncementRecord {
    id: string;
    title: string;
    content: string;
    fileName: string | null;
    fileUrl: string | null;
    fileSize: number | null;
    mimeType: string | null;
    downloadUrl: string | null;
    targetAdminIds: string[];
    readByAdminIds: string[];
    targetAdmins: {
        id: string;
        name: string;
        campusName: string;
        roleTitle: string;
    }[];
    senderName: string;
    createdAt: string;
}

interface Props {
    institutionName: string;
    campuses: CampusInfo[];
    admins: CampusAdminRecipient[];
    initialAnnouncements: DirectorAnnouncementRecord[];
}

export function DirectorAnnouncementsClient({
    institutionName,
    campuses,
    admins,
    initialAnnouncements,
}: Props) {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [announcements, setAnnouncements] = useState(initialAnnouncements);
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [selectedAdminIds, setSelectedAdminIds] = useState<string[]>([]);
    const [recipientSearch, setRecipientSearch] = useState("");
    const [campusFilter, setCampusFilter] = useState<string>("ALL");

    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [uploadStatus, setUploadStatus] = useState<string>("");
    const [errorMsg, setErrorMsg] = useState<string>("");
    const [successMsg, setSuccessMsg] = useState<string>("");

    const [deleteTarget, setDeleteTarget] = useState<DirectorAnnouncementRecord | null>(null);
    const [deleting, setDeleting] = useState(false);

    const filteredAdmins = useMemo(() => {
        const q = recipientSearch.trim().toLowerCase();
        return admins.filter((a) => {
            if (campusFilter !== "ALL" && a.campusId !== campusFilter) return false;
            if (!q) return true;
            return (
                a.name.toLowerCase().includes(q) ||
                a.email.toLowerCase().includes(q) ||
                a.roleTitle.toLowerCase().includes(q) ||
                a.campusName.toLowerCase().includes(q)
            );
        });
    }, [admins, recipientSearch, campusFilter]);

    const groupedFilteredAdmins = useMemo(() => {
        const groups = new Map<string, CampusAdminRecipient[]>();
        filteredAdmins.forEach((a) => {
            const list = groups.get(a.campusName) ?? [];
            list.push(a);
            groups.set(a.campusName, list);
        });
        return Array.from(groups.entries());
    }, [filteredAdmins]);

    const selectedSet = useMemo(() => new Set(selectedAdminIds), [selectedAdminIds]);

    const toggleAdmin = (adminId: string) => {
        setSelectedAdminIds((prev) =>
            prev.includes(adminId) ? prev.filter((id) => id !== adminId) : [...prev, adminId]
        );
    };

    const selectAllVisible = () => {
        const visibleIds = filteredAdmins.map((a) => a.id);
        setSelectedAdminIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    };

    const clearVisibleOrAll = () => {
        if (recipientSearch.trim() || campusFilter !== "ALL") {
            const visibleSet = new Set(filteredAdmins.map((a) => a.id));
            setSelectedAdminIds((prev) => prev.filter((id) => !visibleSet.has(id)));
        } else {
            setSelectedAdminIds([]);
        }
    };

    const handleFilePick = (file: File | null | undefined) => {
        setErrorMsg("");
        if (!file) return;
        if (file.size > MAX_ANNOUNCEMENT_FILE_BYTES) {
            setErrorMsg(
                `"${file.name}" is ${formatBytes(file.size)}, which exceeds the 20 MB maximum limit.`
            );
            return;
        }
        setSelectedFile(file);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        if (selectedAdminIds.length === 0) {
            setErrorMsg("Please select at least one individual Campus Administrator.");
            return;
        }
        if (!title.trim()) {
            setErrorMsg("Please provide an announcement headline.");
            return;
        }
        if (!content.trim() && !selectedFile) {
            setErrorMsg("Enter an announcement message or attach a file (up to 20 MB).");
            return;
        }

        setSubmitting(true);
        try {
            let attachmentPayload: {
                fileName: string;
                fileUrl: string;
                fileSize: number;
                mimeType: string;
                storagePath?: string;
            } | null = null;

            if (selectedFile) {
                setUploadStatus("Requesting secure upload slot...");
                const presignRes = await fetch("/api/director/announcements/presigned", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        fileName: selectedFile.name,
                        fileSize: selectedFile.size,
                    }),
                });
                const presignData = await presignRes.json();
                if (!presignRes.ok) {
                    throw new Error(presignData.error || "Failed to initialize file upload.");
                }

                setUploadStatus("Uploading attachment...");
                const putRes = await fetch(presignData.signedUrl, {
                    method: "PUT",
                    headers: {
                        "Content-Type": selectedFile.type || "application/octet-stream",
                    },
                    body: selectedFile,
                });

                if (!putRes.ok) {
                    const errJson = await putRes.json().catch(() => ({}));
                    throw new Error(errJson.error || "Failed to upload attachment.");
                }

                let resolvedPath = presignData.storagePath as string;
                if (presignData.provider === "local") {
                    const localJson = await putRes.json();
                    resolvedPath = localJson.storagePath;
                }

                attachmentPayload = {
                    fileName: selectedFile.name,
                    fileUrl: resolvedPath,
                    fileSize: selectedFile.size,
                    mimeType: selectedFile.type || "application/octet-stream",
                    storagePath: resolvedPath,
                };
            }

            setUploadStatus("Dispatching to Campus Admin notification centers...");
            const res = await sendDirectorAnnouncement({
                title: title.trim(),
                content: content.trim(),
                targetAdminIds: selectedAdminIds,
                attachment: attachmentPayload,
            });

            if (!res.success) {
                throw new Error(res.error || "Failed to publish announcement.");
            }

            // Optimistically prepend to sent feed while router.refresh updates full DB payload
            const chosenAdmins = admins
                .filter((a) => selectedSet.has(a.id))
                .map((a) => ({
                    id: a.id,
                    name: a.name,
                    campusName: a.campusName,
                    roleTitle: a.roleTitle,
                }));

            const newItem: DirectorAnnouncementRecord = {
                id: res.announcementId!,
                title: title.trim(),
                content: content.trim(),
                fileName: attachmentPayload?.fileName || null,
                fileUrl: attachmentPayload?.fileUrl || null,
                fileSize: attachmentPayload?.fileSize || null,
                mimeType: attachmentPayload?.mimeType || null,
                downloadUrl: attachmentPayload
                    ? `/api/director/announcements/${res.announcementId}/download`
                    : null,
                targetAdminIds: [...selectedAdminIds],
                readByAdminIds: [],
                targetAdmins: chosenAdmins,
                senderName: "You (Director)",
                createdAt: new Date().toISOString(),
            };

            setAnnouncements((prev) => [newItem, ...prev]);
            setTitle("");
            setContent("");
            setSelectedFile(null);
            setSelectedAdminIds([]);
            if (fileInputRef.current) fileInputRef.current.value = "";
            setSuccessMsg(
                `Announcement dispatched to ${res.recipientCount} Campus Administrator${
                    res.recipientCount === 1 ? "" : "s"
                }.`
            );
            router.refresh();
        } catch (err: any) {
            setErrorMsg(err?.message || "Something went wrong while sending announcement.");
        } finally {
            setSubmitting(false);
            setUploadStatus("");
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const res = await deleteDirectorAnnouncement(deleteTarget.id);
            if (!res.success) {
                setErrorMsg(res.error || "Failed to delete announcement.");
            } else {
                setAnnouncements((prev) => prev.filter((a) => a.id !== deleteTarget.id));
                setDeleteTarget(null);
                router.refresh();
            }
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="space-y-6 pb-12">
            {/* Header */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-slate-700/60">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-semibold uppercase tracking-wider mb-3">
                            <Megaphone className="w-3.5 h-3.5" />
                            Executive Directives
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                            Director Announcements
                        </h1>
                        <p className="text-slate-300 text-sm sm:text-base mt-1.5 max-w-2xl">
                            Send official directives, memos, or attached briefings across{" "}
                            <span className="font-semibold text-white">{institutionName}</span>.
                            Delivered directly into each selected Campus Administrator&apos;s
                            Notification Center.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3">
                            <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                Campus Admins
                            </p>
                            <p className="text-2xl font-extrabold mt-0.5">{admins.length}</p>
                        </div>
                        <div className="bg-indigo-500/20 backdrop-blur-md border border-indigo-400/30 rounded-2xl px-4 py-3">
                            <p className="text-[11px] uppercase tracking-wider text-indigo-200 font-semibold">
                                Sent Directives
                            </p>
                            <p className="text-2xl font-extrabold mt-0.5">{announcements.length}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Two-column layout: Compose (left) + Published Archive (right) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Composer */}
                <form
                    onSubmit={handleSubmit}
                    className="xl:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5"
                >
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900">
                                Compose Campus Admin Directive
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Strictly targeted to individual Campus Administrators. Supports text,
                                file attachment (max 20 MB), or both.
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold shrink-0">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Admin Only
                        </span>
                    </div>

                    {errorMsg && (
                        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                            {errorMsg}
                        </div>
                    )}
                    {successMsg && (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                            <Check className="w-4 h-4 shrink-0" />
                            <span>{successMsg}</span>
                        </div>
                    )}

                    {/* Individual Campus Admin Recipient Picker */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                Select Campus Administrators ({selectedAdminIds.length} selected)
                            </label>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={selectAllVisible}
                                    disabled={filteredAdmins.length === 0}
                                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 disabled:opacity-40"
                                >
                                    Select Visible
                                </button>
                                <span className="text-slate-300">|</span>
                                <button
                                    type="button"
                                    onClick={clearVisibleOrAll}
                                    disabled={selectedAdminIds.length === 0}
                                    className="text-[11px] font-bold text-slate-500 hover:text-slate-700 disabled:opacity-40"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                            <div className="relative flex-1">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={recipientSearch}
                                    onChange={(e) => setRecipientSearch(e.target.value)}
                                    placeholder="Search admin name, email, or title..."
                                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                />
                            </div>
                            {campuses.length > 1 && (
                                <select
                                    value={campusFilter}
                                    onChange={(e) => setCampusFilter(e.target.value)}
                                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                >
                                    <option value="ALL">All Campuses</option>
                                    {campuses.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.campusName}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        <div className="max-h-60 overflow-y-auto rounded-2xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                            {admins.length === 0 ? (
                                <div className="p-6 text-center text-xs text-slate-500">
                                    No Campus Administrators exist under your institution yet.
                                </div>
                            ) : groupedFilteredAdmins.length === 0 ? (
                                <div className="p-6 text-center text-xs text-slate-500">
                                    No Campus Administrators match your search filter.
                                </div>
                            ) : (
                                groupedFilteredAdmins.map(([campusName, list]) => (
                                    <div key={campusName} className="bg-white">
                                        <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                                {campusName}
                                            </span>
                                            <span className="text-[11px] text-slate-400 font-semibold">
                                                {list.length} admin{list.length === 1 ? "" : "s"}
                                            </span>
                                        </div>
                                        <div className="divide-y divide-slate-100">
                                            {list.map((admin) => {
                                                const checked = selectedSet.has(admin.id);
                                                return (
                                                    <button
                                                        key={admin.id}
                                                        type="button"
                                                        onClick={() => toggleAdmin(admin.id)}
                                                        className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                                                            checked
                                                                ? "bg-indigo-50/70 hover:bg-indigo-50"
                                                                : "hover:bg-slate-50"
                                                        }`}
                                                    >
                                                        {checked ? (
                                                            <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                                                        ) : (
                                                            <Square className="w-4 h-4 text-slate-300 shrink-0" />
                                                        )}
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-2">
                                                                <p className="text-sm font-bold text-slate-900 truncate">
                                                                    {admin.name}
                                                                </p>
                                                                {!admin.isApproved && (
                                                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                                                        Pending Approval
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-slate-500 truncate">
                                                                {admin.roleTitle} • {admin.email}
                                                            </p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Title */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            Headline <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Q3 Compliance Audit & Term Readiness Review"
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                            maxLength={160}
                        />
                    </div>

                    {/* Message Body */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            Message Body{" "}
                            <span className="font-normal text-slate-400">
                                (Optional if a file is attached)
                            </span>
                        </label>
                        <textarea
                            rows={5}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="Write your directive or instructions for the selected Campus Administrators..."
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-y"
                        />
                    </div>

                    {/* File Attachment (max 20 MB) */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            File Attachment{" "}
                            <span className="font-normal text-slate-400">(Optional, max 20 MB)</span>
                        </label>
                        <input
                            ref={fileInputRef}
                            type="file"
                            onChange={(e) => handleFilePick(e.target.files?.[0])}
                            className="hidden"
                        />
                        {!selectedFile ? (
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    handleFilePick(e.dataTransfer.files?.[0]);
                                }}
                                onClick={() => fileInputRef.current?.click()}
                                className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
                                    isDragging
                                        ? "border-indigo-500 bg-indigo-50"
                                        : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50/70"
                                }`}
                            >
                                <UploadCloud className="w-7 h-7 text-indigo-500 mx-auto mb-2" />
                                <p className="text-xs font-bold text-slate-700">
                                    Click to browse or drag &amp; drop memo / circular
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                    PDF, Word, Excel, PowerPoint, or Images up to 20 MB
                                </p>
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                        <Paperclip className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-slate-900 truncate">
                                            {selectedFile.name}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {formatBytes(selectedFile.size)}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedFile(null);
                                        if (fileInputRef.current) fileInputRef.current.value = "";
                                    }}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                                    title="Remove attachment"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={submitting || admins.length === 0}
                        className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition-colors"
                    >
                        {submitting ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>{uploadStatus || "Sending..."}</span>
                            </>
                        ) : (
                            <>
                                <Send className="w-4 h-4" />
                                <span>
                                    Send to {selectedAdminIds.length || 0} Campus Admin
                                    {selectedAdminIds.length === 1 ? "" : "s"}
                                </span>
                            </>
                        )}
                    </button>
                </form>

                {/* Sent Archive */}
                <div className="xl:col-span-7 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-extrabold text-slate-900">
                            Published Directives History
                        </h2>
                        <span className="text-xs font-semibold text-slate-500">
                            {announcements.length} total sent
                        </span>
                    </div>

                    {announcements.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center">
                            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
                                <Megaphone className="w-7 h-7" />
                            </div>
                            <h3 className="text-base font-bold text-slate-900">
                                No directives published yet
                            </h3>
                            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                                Select individual Campus Administrators on the left to send your first
                                executive announcement or attached briefing.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {announcements.map((ann) => (
                                <div
                                    key={ann.id}
                                    className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="text-base font-extrabold text-slate-900 break-words">
                                                    {ann.title}
                                                </h3>
                                            </div>
                                            <p className="text-xs text-slate-500">
                                                Sent by{" "}
                                                <span className="font-semibold text-slate-700">
                                                    {ann.senderName}
                                                </span>{" "}
                                                •{" "}
                                                {new Date(ann.createdAt).toLocaleString(undefined, {
                                                    dateStyle: "medium",
                                                    timeStyle: "short",
                                                })}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold">
                                                <Eye className="w-3.5 h-3.5" />
                                                {ann.readByAdminIds.length}/
                                                {ann.targetAdminIds.length} read
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setDeleteTarget(ann)}
                                                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                                title="Delete directive"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    {ann.content && (
                                        <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50/70 rounded-2xl p-4 border border-slate-100">
                                            {ann.content}
                                        </p>
                                    )}

                                    {ann.downloadUrl && ann.fileName && (
                                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/50 px-4 py-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                                    <FileText className="w-4 h-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-slate-900 truncate">
                                                        {ann.fileName}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {ann.fileSize
                                                            ? formatBytes(ann.fileSize)
                                                            : "Attachment"}
                                                    </p>
                                                </div>
                                            </div>
                                            <a
                                                href={ann.downloadUrl}
                                                download={ann.fileName}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                                Download
                                            </a>
                                        </div>
                                    )}

                                    <div className="pt-2 border-t border-slate-100">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                                            Targeted Campus Administrators ({ann.targetAdmins.length})
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {ann.targetAdmins.map((admin) => {
                                                const hasRead = ann.readByAdminIds.includes(admin.id);
                                                return (
                                                    <span
                                                        key={admin.id}
                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                                            hasRead
                                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                : "bg-slate-100 text-slate-700 border-slate-200"
                                                        }`}
                                                    >
                                                        <UserCheck className="w-3 h-3" />
                                                        <span>{admin.name}</span>
                                                        <span className="text-[10px] opacity-75">
                                                            ({admin.campusName})
                                                        </span>
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                                <Trash2 className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    Delete Directive?
                                </h3>
                                <p className="text-xs text-slate-600 mt-1">
                                    This removes{" "}
                                    <span className="font-bold text-slate-900">
                                        &ldquo;{deleteTarget.title}&rdquo;
                                    </span>{" "}
                                    and removes it from all targeted Campus Admins&apos; notification
                                    centers.
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteTarget(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleConfirmDelete}
                                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                            >
                                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Delete Directive
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

