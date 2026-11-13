"use client";

import { useMemo, useState } from "react";
import {
    BookOpen,
    Building2,
    Download,
    FileSpreadsheet,
    FileText,
    Filter,
    FolderOpen,
    HardDrive,
    Image as ImageIcon,
    Layers,
    Presentation,
    Search,
    Users,
    X,
} from "lucide-react";
import { formatBytes } from "@/lib/announcements";

interface CampusClassInfo {
    id: string;
    name: string;
    arms: { id: string; name: string }[];
    subjects: string[];
}

interface CampusSummary {
    campusId: string;
    campusName: string;
    status: string;
    noteCount: number;
    subjectCount: number;
    contributorCount: number;
    totalSizeBytes: number;
    latestUploadAt: string | null;
    classes: CampusClassInfo[];
}

interface DirectorENoteItem {
    id: string;
    title: string;
    description: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    campusId: string;
    campusName: string;
    campusStatus: string;
    classId: string;
    className: string;
    subjectId: string;
    subjectName: string;
    targetArmIds: string[];
    targetArmNames: string[];
    uploaderName: string;
    uploaderRole: string;
    downloadUrl: string;
    createdAt: string;
}

interface Props {
    institutionName: string;
    campuses: CampusSummary[];
    notes: DirectorENoteItem[];
}

type FormatFilter = "ALL" | "PDF" | "DOCUMENT" | "SLIDES" | "IMAGE" | "OTHER";

function classifyFormat(mimeType: string, fileName: string): Exclude<FormatFilter, "ALL"> {
    const mime = (mimeType || "").toLowerCase();
    const ext = (fileName || "").toLowerCase();
    if (mime.includes("pdf") || ext.endsWith(".pdf")) return "PDF";
    if (
        mime.includes("presentation") ||
        mime.includes("powerpoint") ||
        ext.endsWith(".ppt") ||
        ext.endsWith(".pptx")
    ) {
        return "SLIDES";
    }
    if (mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg)$/i.test(ext)) return "IMAGE";
    if (
        mime.includes("word") ||
        mime.includes("document") ||
        mime.includes("sheet") ||
        mime.includes("excel") ||
        mime.includes("text") ||
        /\.(docx?|xlsx?|csv|txt|rtf)$/i.test(ext)
    ) {
        return "DOCUMENT";
    }
    return "OTHER";
}

function getFileTypeBadge(mimeType: string, fileName: string) {
    const kind = classifyFormat(mimeType, fileName);
    if (kind === "PDF") {
        return {
            label: "PDF",
            badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
            icon: FileText,
        };
    }
    if (kind === "SLIDES") {
        return {
            label: "Slides",
            badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
            icon: Presentation,
        };
    }
    if (kind === "IMAGE") {
        return {
            label: "Image",
            badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
            icon: ImageIcon,
        };
    }
    if (kind === "DOCUMENT") {
        return {
            label: "Doc / Sheet",
            badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
            icon: FileSpreadsheet,
        };
    }
    return {
        label: "File",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        icon: FileText,
    };
}

export function ENotesOversightClient({ institutionName, campuses, notes }: Props) {
    const [search, setSearch] = useState("");
    const [selectedCampusId, setSelectedCampusId] = useState<string>("ALL");
    const [selectedClassName, setSelectedClassName] = useState<string>("ALL");
    const [selectedSubjectName, setSelectedSubjectName] = useState<string>("ALL");
    const [selectedArmName, setSelectedArmName] = useState<string>("ALL");
    const [selectedFormat, setSelectedFormat] = useState<FormatFilter>("ALL");

    const availableClasses = useMemo(() => {
        const names = new Set<string>();
        notes.forEach((n) => {
            if (selectedCampusId === "ALL" || n.campusId === selectedCampusId) {
                if (n.className) names.add(n.className);
            }
        });
        return Array.from(names).sort();
    }, [notes, selectedCampusId]);

    const availableSubjects = useMemo(() => {
        const names = new Set<string>();
        notes.forEach((n) => {
            if (selectedCampusId !== "ALL" && n.campusId !== selectedCampusId) return;
            if (selectedClassName !== "ALL" && n.className !== selectedClassName) return;
            if (n.subjectName) names.add(n.subjectName);
        });
        return Array.from(names).sort();
    }, [notes, selectedCampusId, selectedClassName]);

    const availableArms = useMemo(() => {
        const names = new Set<string>();
        notes.forEach((n) => {
            if (selectedCampusId !== "ALL" && n.campusId !== selectedCampusId) return;
            if (selectedClassName !== "ALL" && n.className !== selectedClassName) return;
            n.targetArmNames.forEach((arm) => names.add(arm));
        });
        return Array.from(names).sort();
    }, [notes, selectedCampusId, selectedClassName]);

    const filteredNotes = useMemo(() => {
        const q = search.trim().toLowerCase();
        return notes.filter((note) => {
            if (selectedCampusId !== "ALL" && note.campusId !== selectedCampusId) return false;
            if (selectedClassName !== "ALL" && note.className !== selectedClassName) return false;
            if (selectedSubjectName !== "ALL" && note.subjectName !== selectedSubjectName) return false;
            if (selectedArmName === "ALL_ARMS_ONLY" && note.targetArmNames.length > 0) return false;
            if (
                selectedArmName !== "ALL" &&
                selectedArmName !== "ALL_ARMS_ONLY" &&
                !note.targetArmNames.includes(selectedArmName)
            ) {
                return false;
            }
            if (selectedFormat !== "ALL" && classifyFormat(note.mimeType, note.fileName) !== selectedFormat) {
                return false;
            }
            if (!q) return true;
            return (
                note.title.toLowerCase().includes(q) ||
                note.description.toLowerCase().includes(q) ||
                note.fileName.toLowerCase().includes(q) ||
                note.subjectName.toLowerCase().includes(q) ||
                note.className.toLowerCase().includes(q) ||
                note.campusName.toLowerCase().includes(q) ||
                note.uploaderName.toLowerCase().includes(q) ||
                note.targetArmNames.some((arm) => arm.toLowerCase().includes(q))
            );
        });
    }, [
        notes,
        search,
        selectedCampusId,
        selectedClassName,
        selectedSubjectName,
        selectedArmName,
        selectedFormat,
    ]);

    const totalStorageBytes = useMemo(
        () => notes.reduce((acc, n) => acc + (n.fileSize || 0), 0),
        [notes]
    );
    const totalContributors = useMemo(
        () => new Set(notes.map((n) => `${n.campusId}::${n.uploaderName}`)).size,
        [notes]
    );
    const activeSubjects = useMemo(
        () => new Set(notes.map((n) => `${n.campusId}::${n.className}::${n.subjectName}`)).size,
        [notes]
    );

    const hasActiveFilters =
        search.trim().length > 0 ||
        selectedCampusId !== "ALL" ||
        selectedClassName !== "ALL" ||
        selectedSubjectName !== "ALL" ||
        selectedArmName !== "ALL" ||
        selectedFormat !== "ALL";

    const resetFilters = () => {
        setSearch("");
        setSelectedCampusId("ALL");
        setSelectedClassName("ALL");
        setSelectedSubjectName("ALL");
        setSelectedArmName("ALL");
        setSelectedFormat("ALL");
    };

    return (
        <div className="space-y-6 pb-12">
            {/* Header */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-slate-700/60">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold uppercase tracking-wider mb-3">
                            <BookOpen className="w-3.5 h-3.5" />
                            Executive Academic Oversight
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                            E-Notes Oversight Repository
                        </h1>
                        <p className="text-slate-300 text-sm sm:text-base mt-1.5 max-w-2xl">
                            Inspect, filter by campus, class, subject, or targeted arm, and download learning
                            materials published across all campuses of{" "}
                            <span className="font-semibold text-white">{institutionName}</span>.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3">
                            <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                Campuses Monitored
                            </p>
                            <p className="text-2xl font-extrabold mt-0.5">{campuses.length}</p>
                        </div>
                        <div className="bg-indigo-500/20 backdrop-blur-md border border-indigo-400/30 rounded-2xl px-4 py-3">
                            <p className="text-[11px] uppercase tracking-wider text-indigo-200 font-semibold">
                                Total E-Notes
                            </p>
                            <p className="text-2xl font-extrabold mt-0.5">{notes.length}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Published E-Notes
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FolderOpen className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-3xl font-extrabold text-slate-900 mt-3">{notes.length}</p>
                    <p className="text-xs text-slate-500 mt-1">
                        Showing {filteredNotes.length} matching current filters
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Active Subjects Covered
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Layers className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-3xl font-extrabold text-slate-900 mt-3">{activeSubjects}</p>
                    <p className="text-xs text-slate-500 mt-1">
                        Across {campuses.filter((c) => c.noteCount > 0).length} active campuses
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Staff Contributors
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                            <Users className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-3xl font-extrabold text-slate-900 mt-3">{totalContributors}</p>
                    <p className="text-xs text-slate-500 mt-1">Teachers &amp; Admins uploading notes</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Repository Volume
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <HardDrive className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-3xl font-extrabold text-slate-900 mt-3">
                        {formatBytes(totalStorageBytes)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Direct download verification enabled</p>
                </div>
            </div>

            {/* Campus Breakdown Strip */}
            {campuses.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {campuses.map((campus) => {
                        const isSelected = selectedCampusId === campus.campusId;
                        return (
                            <button
                                key={campus.campusId}
                                type="button"
                                onClick={() => {
                                    setSelectedCampusId(isSelected ? "ALL" : campus.campusId);
                                    setSelectedClassName("ALL");
                                    setSelectedSubjectName("ALL");
                                    setSelectedArmName("ALL");
                                }}
                                className={`text-left rounded-2xl border p-4 transition-all ${
                                    isSelected
                                        ? "bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20 shadow-sm"
                                        : "bg-white border-slate-200/80 hover:border-indigo-300 hover:shadow-sm"
                                }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div
                                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                                isSelected
                                                    ? "bg-indigo-600 text-white"
                                                    : "bg-slate-100 text-slate-600"
                                            }`}
                                        >
                                            <Building2 className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-900 truncate text-sm">
                                                {campus.campusName}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {campus.subjectCount} subjects • {campus.contributorCount}{" "}
                                                uploaders
                                            </p>
                                        </div>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 shrink-0">
                                        {campus.noteCount} notes
                                    </span>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                    <span>Size: {formatBytes(campus.totalSizeBytes)}</span>
                                    <span>
                                        {campus.latestUploadAt
                                            ? `Latest ${new Date(campus.latestUploadAt).toLocaleDateString()}`
                                            : "No uploads yet"}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Search & Filters */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row gap-3">
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by note title, file name, subject, class, arm, or staff uploader..."
                            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                    </div>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 shrink-0"
                        >
                            <X className="w-4 h-4" />
                            Reset Filters
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Campus
                        </label>
                        <select
                            value={selectedCampusId}
                            onChange={(e) => {
                                setSelectedCampusId(e.target.value);
                                setSelectedClassName("ALL");
                                setSelectedSubjectName("ALL");
                                setSelectedArmName("ALL");
                            }}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            <option value="ALL">All Campuses ({campuses.length})</option>
                            {campuses.map((c) => (
                                <option key={c.campusId} value={c.campusId}>
                                    {c.campusName} ({c.noteCount})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Class
                        </label>
                        <select
                            value={selectedClassName}
                            onChange={(e) => {
                                setSelectedClassName(e.target.value);
                                setSelectedSubjectName("ALL");
                                setSelectedArmName("ALL");
                            }}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            <option value="ALL">All Classes</option>
                            {availableClasses.map((cls) => (
                                <option key={cls} value={cls}>
                                    {cls}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Subject
                        </label>
                        <select
                            value={selectedSubjectName}
                            onChange={(e) => setSelectedSubjectName(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            <option value="ALL">All Subjects</option>
                            {availableSubjects.map((sub) => (
                                <option key={sub} value={sub}>
                                    {sub}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Target Arm
                        </label>
                        <select
                            value={selectedArmName}
                            onChange={(e) => setSelectedArmName(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            <option value="ALL">All Arms &amp; Specific</option>
                            <option value="ALL_ARMS_ONLY">All Arms (Broadcast)</option>
                            {availableArms.map((arm) => (
                                <option key={arm} value={arm}>
                                    Arm: {arm}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            File Format
                        </label>
                        <select
                            value={selectedFormat}
                            onChange={(e) => setSelectedFormat(e.target.value as FormatFilter)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            <option value="ALL">All File Formats</option>
                            <option value="PDF">PDF Documents</option>
                            <option value="DOCUMENT">Docs &amp; Spreadsheets</option>
                            <option value="SLIDES">Presentations / Slides</option>
                            <option value="IMAGE">Images</option>
                            <option value="OTHER">Other Files</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* E-Notes List */}
            {filteredNotes.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
                        <Filter className="w-7 h-7" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">No E-Notes match your criteria</h3>
                    <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
                        {notes.length === 0
                            ? "No learning notes have been uploaded by teachers or admins across your campuses yet."
                            : "Try clearing one or more filters or broadening your search term."}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
                        >
                            Show All E-Notes
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filteredNotes.map((note) => {
                        const typeInfo = getFileTypeBadge(note.mimeType, note.fileName);
                        const TypeIcon = typeInfo.icon;

                        return (
                            <div
                                key={note.id}
                                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-3 min-w-0">
                                            <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                                                <TypeIcon className="w-5 h-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="font-bold text-slate-900 text-base leading-snug break-words">
                                                    {note.title}
                                                </h3>
                                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                                                        <Building2 className="w-3 h-3 text-slate-500" />
                                                        {note.campusName}
                                                    </span>
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-semibold">
                                                        {note.className} • {note.subjectName}
                                                    </span>
                                                    {note.targetArmNames.length > 0 ? (
                                                        note.targetArmNames.map((arm) => (
                                                            <span
                                                                key={arm}
                                                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-semibold"
                                                            >
                                                                Arm: {arm}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200/80 text-xs font-semibold">
                                                            All Arms
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <span
                                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 ${typeInfo.badgeClass}`}
                                        >
                                            {typeInfo.label}
                                        </span>
                                    </div>

                                    {note.description && (
                                        <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                                            {note.description}
                                        </p>
                                    )}
                                </div>

                                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div className="text-xs text-slate-500 space-y-0.5 min-w-0">
                                        <p className="truncate font-medium text-slate-700" title={note.fileName}>
                                            {note.fileName} • {formatBytes(note.fileSize)}
                                        </p>
                                        <p>
                                            Uploaded by{" "}
                                            <span className="font-semibold text-slate-700">
                                                {note.uploaderName}
                                            </span>{" "}
                                            ({note.uploaderRole === "ADMIN" ? "Campus Admin" : "Teacher"}) •{" "}
                                            {new Date(note.createdAt).toLocaleDateString()}
                                        </p>
                                    </div>

                                    <a
                                        href={note.downloadUrl}
                                        download={note.fileName}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
                                    >
                                        <Download className="w-4 h-4" />
                                        Download
                                    </a>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

