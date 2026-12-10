import { useMemo, useState, type FormEvent } from "react";
import {
    AlertTriangle,
    ArrowLeft,
    BookOpen,
    Check,
    Copy,
    KeyRound,
    Loader2,
    Pencil,
    Plus,
    Shield,
    Trash2,
    X,
} from "lucide-react";
import { getInitials } from "../../../lib/staffUtils";
import { AdminConfirmRemoveModal } from "./AdminTeacherBulkModal";

interface SubjectBlock {
    key: string;
    subjectName: string;
    placements: Array<{ key: string; classId: string; armIds: string[] }>;
}

interface AdminTeacherAssignmentsViewProps {
    teacher: any;
    classes: any[];
    allSubjects: any[];
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onBack: () => void;
    onReloadBootstrap: () => void;
    onToast: (msg: string) => void;
}

export function AdminTeacherAssignmentsView({
    teacher,
    classes,
    allSubjects,
    postAdmin,
    onBack,
    onReloadBootstrap,
    onToast,
}: AdminTeacherAssignmentsViewProps) {
    const activeClasses = useMemo(() => {
        const active = classes.filter((c) => !c.status || c.status === "ACTIVE");
        return active.length > 0 ? active : classes;
    }, [classes]);

    const uniqueSubjectNames = useMemo(() => {
        const names = new Set<string>();
        for (const cls of classes) {
            for (const sub of cls.subjects || []) {
                if (sub?.name) names.add(sub.name.trim());
            }
        }
        for (const sub of allSubjects || []) {
            if ((!sub.status || sub.status === "ACTIVE") && sub?.name) {
                names.add(sub.name.trim());
            }
        }
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [allSubjects, classes]);

    // Class Teacher form & conflict banner
    const [ctClassId, setCtClassId] = useState(activeClasses[0]?.id || "");
    const [ctArmId, setCtArmId] = useState("NONE");
    const [assigningCt, setAssigningCt] = useState(false);
    const [ctConflict, setCtConflict] = useState<{
        existingId: string;
        teacherName: string;
        message: string;
        pendingClassId: string;
        pendingArmId: string | null;
    } | null>(null);

    // Subject batch builder
    const makePlacement = (clsId = "") => ({
        key: `${Date.now()}-${Math.random()}`,
        classId: clsId,
        armIds: [] as string[],
    });
    const makeBlock = (subName = ""): SubjectBlock => ({
        key: `${Date.now()}-${Math.random()}`,
        subjectName: subName,
        placements: [makePlacement(activeClasses[0]?.id || "")],
    });
    const [blocks, setBlocks] = useState<SubjectBlock[]>(() => [
        makeBlock(uniqueSubjectNames[0] || ""),
    ]);
    const [savingSubjects, setSavingSubjects] = useState(false);

    // Confirmation dialog for removing class role or subject assignment
    const [removeTarget, setRemoveTarget] = useState<
        | { kind: "ct"; id: string; label: string }
        | { kind: "subject"; id: string; label: string }
        | null
    >(null);
    const [removing, setRemoving] = useState(false);

    // Edit profile & reset password modals
    const [showEditModal, setShowEditModal] = useState(false);
    const [editForm, setEditForm] = useState({
        firstName: teacher.firstName || "",
        lastName: teacher.lastName || "",
        email: teacher.user?.email || "",
        phone: teacher.phone || "",
        gender: teacher.gender || "",
        address: teacher.address || "",
    });
    const [savingEdit, setSavingEdit] = useState(false);
    const [resetModalData, setResetModalData] = useState<{ tempPassword: string } | null>(null);
    const [resettingPwd, setResettingPwd] = useState(false);
    const [copiedPwd, setCopiedPwd] = useState(false);

    const selectedCtClass = activeClasses.find((c) => c.id === ctClassId) || activeClasses[0];
    const ctArms: any[] = selectedCtClass?.arms || [];
    const classTeacherRoles: any[] = teacher.classTeacherRoles || [];
    const subjectAssignments: any[] = teacher.subjectAssignments || [];

    // Group existing subject assignments by subjectId + classId (matching Web SubjectAssignmentSection)
    const groupedAllocations = useMemo(() => {
        const map = new Map<
            string,
            {
                key: string;
                subjectName: string;
                classId: string;
                className: string;
                chips: Array<{ id: string; label: string; isVirtual: boolean }>;
            }
        >();

        for (const sa of subjectAssignments) {
            const subId = sa.subjectId || sa.subject?.id || sa.subject?.name;
            const clsId = sa.classId || sa.class?.id || "";
            const key = `${subId}-${clsId}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    subjectName: sa.subject?.name || "Subject",
                    classId: clsId,
                    className: sa.class?.name || "Class",
                    chips: [],
                });
            }
            const bucket = map.get(key)!;
            if (sa.classArm?.id) {
                bucket.chips.push({
                    id: sa.id,
                    label: sa.classArm.name,
                    isVirtual: false,
                });
            } else {
                const clsObj = classes.find((c) => c.id === clsId);
                const arms: any[] = clsObj?.arms || [];
                if (arms.length > 0) {
                    for (const arm of arms) {
                        bucket.chips.push({
                            id: sa.id,
                            label: `${arm.name} (All-Arm)`,
                            isVirtual: true,
                        });
                    }
                } else {
                    bucket.chips.push({
                        id: sa.id,
                        label: "General / Whole Class",
                        isVirtual: false,
                    });
                }
            }
        }
        return Array.from(map.values());
    }, [classes, subjectAssignments]);

    const handleAssignClassRole = async () => {
        if (!ctClassId) return;
        setAssigningCt(true);
        setCtConflict(null);
        const resolvedArmId = ctArmId && ctArmId !== "NONE" ? ctArmId : null;
        try {
            const res = await postAdmin({
                action: "ASSIGN_CLASS_TEACHER",
                teacherProfileId: teacher.id,
                classId: ctClassId,
                classArmId: resolvedArmId,
            });
            if (res?.alreadyAssigned) {
                onToast("Teacher already holds this Class Teacher role.");
            } else {
                onToast("Class Teacher role assigned.");
                onReloadBootstrap();
            }
        } catch (err: any) {
            if (err?.status === 409 && err?.data?.conflict) {
                setCtConflict({
                    existingId: err.data.conflict.existingId,
                    teacherName: err.data.conflict.teacherName,
                    message: err.message,
                    pendingClassId: ctClassId,
                    pendingArmId: resolvedArmId,
                });
            } else {
                onToast(err?.message || "Failed to assign Class Teacher role.");
            }
        } finally {
            setAssigningCt(false);
        }
    };

    const handleConfirmReplaceCt = async () => {
        if (!ctConflict) return;
        setAssigningCt(true);
        try {
            await postAdmin({
                action: "REPLACE_CLASS_TEACHER",
                teacherProfileId: teacher.id,
                classId: ctConflict.pendingClassId,
                classArmId: ctConflict.pendingArmId,
                existingId: ctConflict.existingId,
            });
            setCtConflict(null);
            onToast("Class Teacher replaced successfully.");
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to replace Class Teacher.");
        } finally {
            setAssigningCt(false);
        }
    };

    const handleSaveSubjects = async () => {
        const cleanBlocks = blocks
            .filter((b) => b.subjectName && b.placements.some((p) => p.classId))
            .map((b) => ({
                subjectName: b.subjectName,
                placements: b.placements
                    .filter((p) => p.classId)
                    .map((p) => ({
                        classId: p.classId,
                        armIds: p.armIds.length > 0 ? p.armIds : ["ALL"],
                    })),
            }));
        if (cleanBlocks.length === 0) {
            onToast("Select at least one subject and target class.");
            return;
        }
        setSavingSubjects(true);
        try {
            const res = await postAdmin({
                action: "ASSIGN_BULK_TEACHER_SUBJECT",
                teacherProfileId: teacher.id,
                blocks: cleanBlocks,
            });
            onToast(
                `Saved ${res?.count ?? 0} subject slot(s)${
                    res?.skippedClasses ? ` (${res.skippedClasses} skipped where subject isn't offered)` : ""
                }.`
            );
            setBlocks([makeBlock(uniqueSubjectNames[0] || "")]);
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to save subject allocations.");
        } finally {
            setSavingSubjects(false);
        }
    };

    const handleConfirmRemove = async () => {
        if (!removeTarget) return;
        setRemoving(true);
        try {
            if (removeTarget.kind === "ct") {
                await postAdmin({ action: "REMOVE_CLASS_TEACHER", assignmentId: removeTarget.id });
                onToast("Class Teacher role removed.");
            } else {
                await postAdmin({ action: "REMOVE_TEACHER_SUBJECT", assignmentId: removeTarget.id });
                onToast("Subject allocation removed.");
            }
            setRemoveTarget(null);
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to remove allocation.");
        } finally {
            setRemoving(false);
        }
    };

    const handleSaveEdit = async (e: FormEvent) => {
        e.preventDefault();
        setSavingEdit(true);
        try {
            await postAdmin({
                action: "UPDATE_TEACHER",
                teacherProfileId: teacher.id,
                firstName: editForm.firstName.trim(),
                lastName: editForm.lastName.trim(),
                email: editForm.email.trim(),
                phone: editForm.phone.trim(),
                gender: editForm.gender || null,
                address: editForm.address.trim() || null,
            });
            setShowEditModal(false);
            onToast("Teacher profile updated.");
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to update teacher.");
        } finally {
            setSavingEdit(false);
        }
    };

    const handleResetPassword = async () => {
        setResettingPwd(true);
        try {
            const res = await postAdmin({
                action: "RESET_TEACHER_PASSWORD",
                teacherProfileId: teacher.id,
            });
            setResetModalData({ tempPassword: res.tempPassword });
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to reset teacher password.");
        } finally {
            setResettingPwd(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-accent"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Teachers Directory
                </button>
            </div>

            {/* Teacher Allocations Header Card */}
            <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-sm p-5 sm:p-6 border-2 border-primary/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-lg shrink-0">
                        {getInitials(teacher.user?.name, "ST")}
                    </div>
                    <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                            Manage Staff Allocations
                        </p>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 truncate">
                            {teacher.user?.name || `${teacher.firstName} ${teacher.lastName}`}
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {teacher.user?.email} {teacher.phone ? `· ${teacher.phone}` : ""}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 font-bold">
                        {classTeacherRoles.length} Class Roles
                    </span>
                    <span className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 font-bold">
                        {subjectAssignments.length} Subject Slots
                    </span>
                    <button
                        type="button"
                        onClick={() => {
                            setEditForm({
                                firstName: teacher.firstName || "",
                                lastName: teacher.lastName || "",
                                email: teacher.user?.email || "",
                                phone: teacher.phone || "",
                                gender: teacher.gender || "",
                                address: teacher.address || "",
                            });
                            setShowEditModal(true);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                        <Pencil className="w-3.5 h-3.5" /> Edit Details
                    </button>
                    <button
                        type="button"
                        disabled={resettingPwd}
                        onClick={() => void handleResetPassword()}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                    >
                        {resettingPwd ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <KeyRound className="w-3.5 h-3.5" />
                        )}
                        Reset Password
                    </button>
                </div>
            </div>

            {/* Section 1: Class Teacher Role */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 text-xs shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <Shield className="w-4 h-4 text-emerald-600" />
                    <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                        Class Teacher Appointment
                    </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <label className="space-y-1 block">
                        <span className="font-bold text-slate-600 dark:text-slate-300">
                            Class Level
                        </span>
                        <select
                            value={ctClassId}
                            onChange={(e) => {
                                setCtClassId(e.target.value);
                                setCtArmId("NONE");
                                setCtConflict(null);
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                        >
                            {activeClasses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="space-y-1 block">
                        <span className="font-bold text-slate-600 dark:text-slate-300">
                            Class Arm (Optional)
                        </span>
                        <select
                            value={ctArmId}
                            disabled={ctArms.length === 0}
                            onChange={(e) => {
                                setCtArmId(e.target.value);
                                setCtConflict(null);
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold disabled:opacity-50"
                        >
                            <option value="NONE">General / Entire Class</option>
                            {ctArms.map((a: any) => (
                                <option key={a.id} value={a.id}>
                                    {a.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <button
                        type="button"
                        disabled={assigningCt || !ctClassId}
                        onClick={() => void handleAssignClassRole()}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 h-[38px]"
                    >
                        {assigningCt && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Assign Class Role
                    </button>
                </div>

                {ctConflict && (
                    <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                            <div>
                                <p className="font-black">Existing Class Teacher Detected</p>
                                <p className="text-[11px] mt-0.5">{ctConflict.message}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                disabled={assigningCt}
                                onClick={() => setCtConflict(null)}
                                className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={assigningCt}
                                onClick={() => void handleConfirmReplaceCt()}
                                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                            >
                                Replace Existing Teacher
                            </button>
                        </div>
                    </div>
                )}

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase text-slate-500">
                            <tr>
                                <th className="p-3">Class</th>
                                <th className="p-3">Arm Scope</th>
                                <th className="p-3">Designation</th>
                                <th className="p-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {classTeacherRoles.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="p-4 text-center text-slate-400">
                                        Not currently appointed as a Class Teacher.
                                    </td>
                                </tr>
                            ) : (
                                classTeacherRoles.map((ct) => (
                                    <tr key={ct.id}>
                                        <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                                            {ct.class?.name || "Class"}
                                        </td>
                                        <td className="p-3">
                                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-[11px]">
                                                {ct.classArm?.name || "All / General"}
                                            </span>
                                        </td>
                                        <td className="p-3">
                                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-[10px]">
                                                Class Teacher
                                            </span>
                                        </td>
                                        <td className="p-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setRemoveTarget({
                                                        kind: "ct",
                                                        id: ct.id,
                                                        label: `${ct.class?.name || "Class"}${
                                                            ct.classArm?.name
                                                                ? ` (${ct.classArm.name})`
                                                                : ""
                                                        }`,
                                                    })
                                                }
                                                className="px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold inline-flex items-center gap-1"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" /> Remove
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Section 2: Batch Subject Allocations */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 text-xs shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-primary dark:text-primary-accent" />
                        <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                            Subject Allocations
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            setBlocks((prev) => [...prev, makeBlock(uniqueSubjectNames[0] || "")])
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                        <Plus className="w-3.5 h-3.5" /> Add Another Subject
                    </button>
                </div>

                <div className="space-y-4">
                    {blocks.map((block, bIdx) => (
                        <div
                            key={block.key}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="flex-1 min-w-[200px] space-y-1">
                                    <span className="font-bold text-slate-600 dark:text-slate-300">
                                        Subject #{bIdx + 1}
                                    </span>
                                    <select
                                        value={block.subjectName}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setBlocks((prev) =>
                                                prev.map((x) =>
                                                    x.key === block.key
                                                        ? { ...x, subjectName: val }
                                                        : x
                                                )
                                            );
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                                    >
                                        <option value="">Select subject...</option>
                                        {uniqueSubjectNames.map((subName) => (
                                            <option key={subName} value={subName}>
                                                {subName}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                {blocks.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setBlocks((prev) =>
                                                prev.filter((x) => x.key !== block.key)
                                            )
                                        }
                                        className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 font-bold mt-4"
                                    >
                                        Remove block
                                    </button>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-600 dark:text-slate-300">
                                        Target Classes &amp; Arms
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setBlocks((prev) =>
                                                prev.map((x) =>
                                                    x.key === block.key
                                                        ? {
                                                              ...x,
                                                              placements: [
                                                                  ...x.placements,
                                                                  makePlacement(
                                                                      activeClasses[0]?.id || ""
                                                                  ),
                                                              ],
                                                          }
                                                        : x
                                                )
                                            )
                                        }
                                        className="text-primary dark:text-primary-accent font-bold inline-flex items-center gap-1"
                                    >
                                        <Plus className="w-3 h-3" /> Add Class Row
                                    </button>
                                </div>

                                {block.placements.map((pl) => {
                                    const clsObj =
                                        activeClasses.find((c) => c.id === pl.classId) || null;
                                    const clsArms: any[] = clsObj?.arms || [];
                                    return (
                                        <div
                                            key={pl.key}
                                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col sm:flex-row sm:items-center gap-3"
                                        >
                                            <select
                                                value={pl.classId}
                                                onChange={(e) => {
                                                    const newCid = e.target.value;
                                                    setBlocks((prev) =>
                                                        prev.map((x) =>
                                                            x.key === block.key
                                                                ? {
                                                                      ...x,
                                                                      placements: x.placements.map(
                                                                          (p) =>
                                                                              p.key === pl.key
                                                                                  ? {
                                                                                        ...p,
                                                                                        classId:
                                                                                            newCid,
                                                                                        armIds: [],
                                                                                    }
                                                                                  : p
                                                                      ),
                                                                  }
                                                                : x
                                                        )
                                                    );
                                                }}
                                                className="sm:w-48 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                            >
                                                <option value="">Select class...</option>
                                                {activeClasses.map((c) => (
                                                    <option key={c.id} value={c.id}>
                                                        {c.name}
                                                    </option>
                                                ))}
                                            </select>

                                            <div className="flex-1 flex flex-wrap gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setBlocks((prev) =>
                                                            prev.map((x) =>
                                                                x.key === block.key
                                                                    ? {
                                                                          ...x,
                                                                          placements:
                                                                              x.placements.map(
                                                                                  (p) =>
                                                                                      p.key ===
                                                                                      pl.key
                                                                                          ? {
                                                                                                ...p,
                                                                                                armIds:
                                                                                                    [],
                                                                                            }
                                                                                          : p
                                                                              ),
                                                                      }
                                                                    : x
                                                            )
                                                        )
                                                    }
                                                    className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] ${
                                                        pl.armIds.length === 0
                                                            ? "bg-primary text-primary-foreground border-primary"
                                                            : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                                    }`}
                                                >
                                                    All Arms
                                                </button>

                                                {clsArms.map((a) => {
                                                    const selected = pl.armIds.includes(a.id);
                                                    return (
                                                        <button
                                                            key={a.id}
                                                            type="button"
                                                            onClick={() =>
                                                                setBlocks((prev) =>
                                                                    prev.map((x) =>
                                                                        x.key === block.key
                                                                            ? {
                                                                                  ...x,
                                                                                  placements:
                                                                                      x.placements.map(
                                                                                          (p) => {
                                                                                              if (
                                                                                                  p.key !==
                                                                                                  pl.key
                                                                                              )
                                                                                                  return p;
                                                                                              const next =
                                                                                                  selected
                                                                                                      ? p.armIds.filter(
                                                                                                            (
                                                                                                                id
                                                                                                            ) =>
                                                                                                                id !==
                                                                                                                a.id
                                                                                                        )
                                                                                                      : [
                                                                                                            ...p.armIds,
                                                                                                            a.id,
                                                                                                        ];
                                                                                              return {
                                                                                                  ...p,
                                                                                                  armIds: next,
                                                                                              };
                                                                                          }
                                                                                      ),
                                                                              }
                                                                            : x
                                                                    )
                                                                )
                                                            }
                                                            className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] ${
                                                                selected
                                                                    ? "bg-primary text-primary-foreground border-primary"
                                                                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                                            }`}
                                                        >
                                                            {a.name}
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {block.placements.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setBlocks((prev) =>
                                                            prev.map((x) =>
                                                                x.key === block.key
                                                                    ? {
                                                                          ...x,
                                                                          placements:
                                                                              x.placements.filter(
                                                                                  (p) =>
                                                                                      p.key !==
                                                                                      pl.key
                                                                              ),
                                                                      }
                                                                    : x
                                                            )
                                                        )
                                                    }
                                                    className="text-rose-600 font-bold self-start sm:self-center"
                                                >
                                                    Remove
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="flex justify-end">
                    <button
                        type="button"
                        disabled={savingSubjects}
                        onClick={() => void handleSaveSubjects()}
                        className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                        {savingSubjects && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Save Subject Allocations
                    </button>
                </div>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase text-slate-500">
                            <tr>
                                <th className="p-3">Subject</th>
                                <th className="p-3">Class Level</th>
                                <th className="p-3">Assigned Arms (Click × to Unassign)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {groupedAllocations.length === 0 ? (
                                <tr>
                                    <td colSpan={3} className="p-4 text-center text-slate-400">
                                        No subject allocations assigned yet.
                                    </td>
                                </tr>
                            ) : (
                                groupedAllocations.map((row) => (
                                    <tr key={row.key}>
                                        <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                                            {row.subjectName}
                                        </td>
                                        <td className="p-3 font-semibold text-slate-600 dark:text-slate-300">
                                            {row.className}
                                        </td>
                                        <td className="p-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                {row.chips.map((ch, idx) => (
                                                    <span
                                                        key={`${ch.id}-${idx}`}
                                                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 font-bold text-[11px]"
                                                    >
                                                        {ch.label}
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setRemoveTarget({
                                                                    kind: "subject",
                                                                    id: ch.id,
                                                                    label: `${row.subjectName} (${row.className} · ${ch.label})`,
                                                                })
                                                            }
                                                            className="text-rose-600 hover:text-rose-800 font-black ml-0.5"
                                                            title="Unassign"
                                                        >
                                                            ×
                                                        </button>
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Teacher Modal */}
            {showEditModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => void handleSaveEdit(e)}
                        className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-black">Edit Teacher Details</h4>
                            <button type="button" onClick={() => setShowEditModal(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                            <label className="space-y-1">
                                <span className="font-bold">First Name *</span>
                                <input
                                    required
                                    value={editForm.firstName}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, firstName: e.target.value })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="space-y-1">
                                <span className="font-bold">Last Name *</span>
                                <input
                                    required
                                    value={editForm.lastName}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, lastName: e.target.value })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                        </div>
                        <label className="space-y-1 block">
                            <span className="font-bold">Email *</span>
                            <input
                                required
                                type="email"
                                value={editForm.email}
                                onChange={(e) =>
                                    setEditForm({ ...editForm, email: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                            <label className="space-y-1">
                                <span className="font-bold">Phone</span>
                                <input
                                    value={editForm.phone}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, phone: e.target.value })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="space-y-1">
                                <span className="font-bold">Gender</span>
                                <select
                                    value={editForm.gender}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, gender: e.target.value })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                >
                                    <option value="">Unspecified</option>
                                    <option value="MALE">Male</option>
                                    <option value="FEMALE">Female</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </label>
                        </div>
                        <label className="space-y-1 block">
                            <span className="font-bold">Address</span>
                            <input
                                value={editForm.address}
                                onChange={(e) =>
                                    setEditForm({ ...editForm, address: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowEditModal(false)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingEdit}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Reset Password Result Modal */}
            {resetModalData && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl">
                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                            Temporary Password Reset
                        </h4>
                        <p className="text-slate-500 dark:text-slate-400">
                            Share this temporary password with{" "}
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                                {teacher.user?.name}
                            </span>
                            . They will be prompted to set a personal password on login.
                        </p>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                            <code className="font-mono font-black text-sm text-primary dark:text-primary-accent">
                                {resetModalData.tempPassword}
                            </code>
                            <button
                                type="button"
                                onClick={() => {
                                    void navigator.clipboard?.writeText(
                                        resetModalData.tempPassword
                                    );
                                    setCopiedPwd(true);
                                    onToast("Temporary password copied.");
                                    setTimeout(() => setCopiedPwd(false), 1800);
                                }}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                            >
                                {copiedPwd ? (
                                    <>
                                        <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                                    </>
                                ) : (
                                    <>
                                        <Copy className="w-3.5 h-3.5" /> Copy
                                    </>
                                )}
                            </button>
                        </div>
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={() => setResetModalData(null)}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <AdminConfirmRemoveModal
                open={Boolean(removeTarget)}
                title={
                    removeTarget?.kind === "ct"
                        ? "Remove Class Teacher Role"
                        : "Remove Subject Allocation"
                }
                description={
                    removeTarget
                        ? `Are you sure you want to unassign ${removeTarget.label} from ${
                              teacher.user?.name || "this teacher"
                          }?`
                        : ""
                }
                confirmLabel="Remove"
                loading={removing}
                onCancel={() => setRemoveTarget(null)}
                onConfirm={() => void handleConfirmRemove()}
            />
        </div>
    );
}

