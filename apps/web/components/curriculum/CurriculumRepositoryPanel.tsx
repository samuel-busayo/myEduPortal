"use client";

import { useState } from "react";
import {
    BookMarked,
    Copy,
    Download,
    FileSpreadsheet,
    Plus,
    ShieldCheck,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import * as XLSX from "xlsx";
import { CURRICULUM_SOURCE_META, type CurriculumSourceTypeKey } from "@/lib/curriculum/constants";
import { parseSchemeExcelRows } from "@/lib/curriculum/diagnostics";

interface CurriculumRepositoryPanelProps {
    frameworks: any[];
    sessions: any[];
    activeSessionId: string | null;
    activeTermId: string | null;
    classes: any[];
    subjects: any[];
    departments: any[];
    canManage: boolean;
    isAdminOrDirector: boolean;
    campusId?: string;
    onRefresh: () => void;
    onToast: (msg: string) => void;
}

export function CurriculumRepositoryPanel({
    frameworks,
    sessions,
    activeSessionId,
    activeTermId,
    classes,
    subjects,
    departments,
    canManage,
    isAdminOrDirector,
    campusId,
    onRefresh,
    onToast,
}: CurriculumRepositoryPanelProps) {
    const [search, setSearch] = useState("");
    const [sourceFilter, setSourceFilter] = useState<string>("ALL");
    const [modalOpen, setModalOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uploadingDoc, setUploadingDoc] = useState(false);

    const [editId, setEditId] = useState<string | null>(null);
    const [title, setTitle] = useState("");
    const [sourceType, setSourceType] = useState<CurriculumSourceTypeKey>("SCHOOL_ADAPTED");
    const [sourceAuthorityName, setSourceAuthorityName] = useState("");
    const [versionLabel, setVersionLabel] = useState("2026.1");
    const [classId, setClassId] = useState("");
    const [subjectId, setSubjectId] = useState("");
    const [departmentId, setDepartmentId] = useState("");
    const [verifiedSource, setVerifiedSource] = useState(false);
    const [docMeta, setDocMeta] = useState<{
        storagePath: string | null;
        fileName: string | null;
        mimeType: string | null;
        fileSize: number | null;
    }>({ storagePath: null, fileName: null, mimeType: null, fileSize: null });
    const [topics, setTopics] = useState<
        Array<{
            topic: string;
            subtopic: string;
            recommendedWeek: number;
            learningObjectives: string;
            contentOutline: string;
        }>
    >([]);

    const openCreate = () => {
        setEditId(null);
        setTitle("");
        setSourceType("SCHOOL_ADAPTED");
        setSourceAuthorityName("");
        setVersionLabel("2026.1");
        setClassId(classes[0]?.id || "");
        setSubjectId("");
        setDepartmentId("");
        setVerifiedSource(false);
        setDocMeta({ storagePath: null, fileName: null, mimeType: null, fileSize: null });
        setTopics([
            {
                topic: "",
                subtopic: "",
                recommendedWeek: 1,
                learningObjectives: "",
                contentOutline: "",
            },
        ]);
        setModalOpen(true);
    };

    const openEdit = (fw: any) => {
        setEditId(fw.id);
        setTitle(fw.title || "");
        setSourceType((fw.sourceType || "SCHOOL_ADAPTED") as CurriculumSourceTypeKey);
        setSourceAuthorityName(fw.sourceAuthorityName || "");
        setVersionLabel(fw.versionLabel || "2026.1");
        setClassId(fw.classId || "");
        setSubjectId(fw.subjectId || "");
        setDepartmentId(fw.departmentId || "");
        setVerifiedSource(Boolean(fw.verifiedSource));
        setDocMeta({
            storagePath: fw.hasReferenceDoc ? undefined! : null,
            fileName: fw.referenceDocFileName || null,
            mimeType: fw.referenceDocMimeType || null,
            fileSize: fw.referenceDocSize || null,
        });
        setTopics(
            (fw.topics || []).map((t: any, idx: number) => ({
                topic: t.topic || "",
                subtopic: t.subtopic || "",
                recommendedWeek: Number(t.recommendedWeek || idx + 1),
                learningObjectives: Array.isArray(t.learningObjectives)
                    ? t.learningObjectives.join("\n")
                    : "",
                contentOutline: t.contentOutline || "",
            }))
        );
        setModalOpen(true);
    };

    const handleExcelImport = async (file: File) => {
        try {
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const sheet = wb.Sheets[wb.SheetNames[0]!];
            const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet!);
            const parsed = parseSchemeExcelRows(rows, 20);
            if (parsed.length === 0) {
                onToast("No topic rows detected. Ensure your sheet has a Topic column.");
                return;
            }
            setTopics(
                parsed.map((p) => ({
                    topic: p.topic,
                    subtopic: p.subtopic || "",
                    recommendedWeek: p.weekNumber,
                    learningObjectives: p.learningObjectives.join("\n"),
                    contentOutline: p.contentOutline || "",
                }))
            );
            onToast(`Imported ${parsed.length} topic(s) from ${file.name}.`);
        } catch (err: any) {
            onToast(err?.message || "Failed to parse spreadsheet.");
        }
    };

    const handleRefUpload = async (file: File) => {
        setUploadingDoc(true);
        try {
            const fd = new FormData();
            fd.append("file", file);
            if (campusId) fd.append("campusId", campusId);
            const res = await fetch("/api/portal/curriculum/reference-upload", {
                method: "POST",
                body: fd,
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Upload failed");
            setDocMeta({
                storagePath: data.storagePath,
                fileName: data.fileName,
                mimeType: data.mimeType,
                fileSize: data.fileSize,
            });
            onToast(`Attached private reference document: ${data.fileName}`);
        } catch (err: any) {
            onToast(err?.message || "Failed to upload reference file.");
        } finally {
            setUploadingDoc(false);
        }
    };

    const handleSave = async () => {
        if (!title.trim()) {
            onToast("Curriculum title is required.");
            return;
        }
        setSaving(true);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "SAVE_CURRICULUM",
                    campusId,
                    id: editId || undefined,
                    title,
                    sourceType,
                    sourceAuthorityName: sourceAuthorityName || null,
                    versionLabel,
                    sessionId: activeSessionId,
                    termId: activeTermId,
                    classId: classId || null,
                    subjectId: subjectId || null,
                    departmentId: departmentId || null,
                    verifiedSource,
                    ...(docMeta.storagePath !== undefined
                        ? {
                              referenceDocStoragePath: docMeta.storagePath,
                              referenceDocFileName: docMeta.fileName,
                              referenceDocMimeType: docMeta.mimeType,
                              referenceDocSize: docMeta.fileSize,
                          }
                        : {}),
                    topics: topics
                        .filter((t) => t.topic.trim())
                        .map((t) => ({
                            topic: t.topic.trim(),
                            subtopic: t.subtopic.trim() || null,
                            recommendedWeek: Number(t.recommendedWeek || 1),
                            learningObjectives: t.learningObjectives,
                            contentOutline: t.contentOutline.trim() || null,
                        })),
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Failed to save curriculum.");
            setModalOpen(false);
            onToast("Curriculum framework saved.");
            onRefresh();
        } catch (err: any) {
            onToast(err?.message || "Failed to save curriculum.");
        } finally {
            setSaving(false);
        }
    };

    const handleCopy = async (fw: any) => {
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "COPY_CURRICULUM",
                    campusId,
                    sourceFrameworkId: fw.id,
                    sessionId: activeSessionId,
                    termId: activeTermId,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Failed to clone curriculum.");
            onToast(`Duplicated "${fw.title}" cleanly.`);
            onRefresh();
        } catch (err: any) {
            onToast(err?.message || "Failed to copy curriculum.");
        }
    };

    const handleDelete = async (fw: any) => {
        if (!window.confirm(`Delete curriculum "${fw.title}"?`)) return;
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "DELETE_CURRICULUM",
                    campusId,
                    frameworkId: fw.id,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Failed to delete curriculum.");
            onToast("Curriculum removed.");
            onRefresh();
        } catch (err: any) {
            onToast(err?.message || "Failed to delete curriculum.");
        }
    };

    const filtered = frameworks.filter((f) => {
        if (sourceFilter !== "ALL" && f.sourceType !== sourceFilter) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return `${f.title} ${f.subjectName || ""} ${f.className || ""} ${f.sourceAuthorityName || ""}`
            .toLowerCase()
            .includes(q);
    });

    const filteredSubjects = classId
        ? subjects.filter((s) => s.classId === classId)
        : subjects;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search national, state, or school curricula..."
                        className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs w-full sm:w-72"
                    />
                    <select
                        value={sourceFilter}
                        onChange={(e) => setSourceFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                    >
                        <option value="ALL">All Source Types</option>
                        <option value="NATIONAL_OFFICIAL">Official National (NERDC/FME)</option>
                        <option value="STATE_OFFICIAL">Official State Curriculum</option>
                        <option value="SCHOOL_ADAPTED">School-Adapted Syllabus</option>
                    </select>
                </div>

                {canManage && (
                    <button
                        type="button"
                        onClick={openCreate}
                        className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 shadow-xs"
                    >
                        <Plus className="w-3.5 h-3.5" /> Add Curriculum Framework
                    </button>
                )}
            </div>

            {filtered.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-2">
                    <BookMarked className="w-9 h-9 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">No Curriculum Frameworks Found</p>
                    <p className="text-xs text-slate-500">
                        Upload official NERDC/State reference syllabi or build a school-adapted topic repository.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((fw) => {
                        const meta =
                            CURRICULUM_SOURCE_META[
                                (fw.sourceType as CurriculumSourceTypeKey) || "SCHOOL_ADAPTED"
                            ];
                        return (
                            <div
                                key={fw.id}
                                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between gap-3"
                            >
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.badgeClass}`}>
                                            {meta.shortLabel}
                                        </span>
                                        {fw.verifiedSource && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                                <ShieldCheck className="w-3 h-3" /> Verified Official
                                            </span>
                                        )}
                                    </div>
                                    <h4 className="text-sm font-black text-slate-900 leading-snug">{fw.title}</h4>
                                    <p className="text-[11px] text-slate-500">
                                        {[fw.className, fw.subjectName, fw.departmentName, `v${fw.versionLabel}`]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </p>
                                    {fw.sourceAuthorityName && (
                                        <p className="text-[11px] font-semibold text-indigo-700">
                                            Source: {fw.sourceAuthorityName}
                                        </p>
                                    )}
                                    <div className="text-xs font-bold text-slate-700">
                                        {(fw.topics || []).length} structured topic item(s)
                                    </div>
                                </div>

                                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-1.5">
                                        {fw.hasReferenceDoc && (
                                            <a
                                                href={`/api/portal/curriculum/${fw.id}/download`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-bold text-slate-700 inline-flex items-center gap-1 text-[11px]"
                                            >
                                                <Download className="w-3 h-3" /> Reference Doc
                                            </a>
                                        )}
                                    </div>
                                    {canManage && (
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => openEdit(fw)}
                                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 text-[11px]"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleCopy(fw)}
                                                title="Duplicate curriculum"
                                                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                                            >
                                                <Copy className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleDelete(fw)}
                                                title="Delete curriculum"
                                                className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {modalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-black text-slate-900">
                                    {editId ? "Edit Curriculum Framework" : "Create Curriculum Framework"}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Distinguish Official National/State curricula cleanly from school-adapted syllabi.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <label className="space-y-1 sm:col-span-2">
                                    <span className="font-bold text-slate-600 block">Framework Title</span>
                                    <input
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="e.g., NERDC Mathematics Curriculum — JSS1 First Term"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold text-slate-600 block">Curriculum Source Classification</span>
                                    <select
                                        value={sourceType}
                                        onChange={(e) => setSourceType(e.target.value as CurriculumSourceTypeKey)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                                    >
                                        <option value="NATIONAL_OFFICIAL">Official National Curriculum</option>
                                        <option value="STATE_OFFICIAL">Official State Curriculum</option>
                                        <option value="SCHOOL_ADAPTED">School-Adapted Curriculum</option>
                                    </select>
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold text-slate-600 block">Issuing Authority / Version</span>
                                    <input
                                        value={sourceAuthorityName}
                                        onChange={(e) => setSourceAuthorityName(e.target.value)}
                                        placeholder="e.g., NERDC / Lagos State Ministry of Education"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold text-slate-600 block">Class</span>
                                    <select
                                        value={classId}
                                        onChange={(e) => {
                                            setClassId(e.target.value);
                                            setSubjectId("");
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                                    >
                                        <option value="">All / Multi-Class</option>
                                        {classes.map((c) => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold text-slate-600 block">Subject</span>
                                    <select
                                        value={subjectId}
                                        onChange={(e) => setSubjectId(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                                    >
                                        <option value="">Select Subject</option>
                                        {filteredSubjects.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name} ({s.class?.name})
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
                                <div className="flex flex-wrap items-center gap-3">
                                    <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1.5 hover:bg-slate-50">
                                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                                        Import Topics from Excel/CSV
                                        <input
                                            type="file"
                                            accept=".xlsx,.xls,.csv"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) void handleExcelImport(f);
                                            }}
                                        />
                                    </label>
                                    <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1.5 hover:bg-slate-50">
                                        <Upload className="w-3.5 h-3.5 text-primary" />
                                        {uploadingDoc ? "Uploading PDF/Word..." : docMeta.fileName ? `Ref: ${docMeta.fileName}` : "Attach Official PDF / Word"}
                                        <input
                                            type="file"
                                            accept=".pdf,.doc,.docx,.txt"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) void handleRefUpload(f);
                                            }}
                                        />
                                    </label>
                                </div>

                                {isAdminOrDirector && sourceType !== "SCHOOL_ADAPTED" && (
                                    <label className="inline-flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={verifiedSource}
                                            onChange={(e) => setVerifiedSource(e.target.checked)}
                                            className="h-4 w-4 rounded"
                                        />
                                        Verify Official Source Status
                                    </label>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-700">Structured Learning Topics ({topics.length})</span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setTopics((prev) => [
                                                ...prev,
                                                {
                                                    topic: "",
                                                    subtopic: "",
                                                    recommendedWeek: prev.length + 1,
                                                    learningObjectives: "",
                                                    contentOutline: "",
                                                },
                                            ])
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-bold inline-flex items-center gap-1"
                                    >
                                        <Plus className="w-3 h-3" /> Add Topic
                                    </button>
                                </div>

                                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                    {topics.map((t, idx) => (
                                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl border border-slate-200 bg-white">
                                            <input
                                                type="number"
                                                min={1}
                                                max={20}
                                                value={t.recommendedWeek}
                                                onChange={(e) =>
                                                    setTopics((prev) =>
                                                        prev.map((row, rIdx) =>
                                                            rIdx === idx ? { ...row, recommendedWeek: Number(e.target.value || 1) } : row
                                                        )
                                                    )
                                                }
                                                title="Recommended Week"
                                                className="sm:col-span-1 px-2 py-1.5 rounded-lg border border-slate-200 font-bold text-center"
                                            />
                                            <input
                                                type="text"
                                                value={t.topic}
                                                placeholder="Topic"
                                                onChange={(e) =>
                                                    setTopics((prev) =>
                                                        prev.map((row, rIdx) =>
                                                            rIdx === idx ? { ...row, topic: e.target.value } : row
                                                        )
                                                    )
                                                }
                                                className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 font-semibold"
                                            />
                                            <input
                                                type="text"
                                                value={t.subtopic}
                                                placeholder="Subtopic"
                                                onChange={(e) =>
                                                    setTopics((prev) =>
                                                        prev.map((row, rIdx) =>
                                                            rIdx === idx ? { ...row, subtopic: e.target.value } : row
                                                        )
                                                    )
                                                }
                                                className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200"
                                            />
                                            <input
                                                type="text"
                                                value={t.learningObjectives}
                                                placeholder="Objectives (; or newline separated)"
                                                onChange={(e) =>
                                                    setTopics((prev) =>
                                                        prev.map((row, rIdx) =>
                                                            rIdx === idx ? { ...row, learningObjectives: e.target.value } : row
                                                        )
                                                    )
                                                }
                                                className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setTopics((prev) => prev.filter((_, rIdx) => rIdx !== idx))}
                                                className="sm:col-span-1 p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 justify-self-end"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50">
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleSave()}
                                className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-50"
                            >
                                {saving ? "Saving..." : "Save Curriculum"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

