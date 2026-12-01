import { useCallback, useEffect, useMemo, useState } from "react";
import {
    CheckCircle2,
    Copy,
    Download,
    KeyRound,
    Link2,
    Loader2,
    Plus,
    RefreshCw,
    Search,
    ShieldCheck,
    Trash2,
    Upload,
    UserPlus,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { buildCsvBlob, parseCsvText, prepareBlobDownload } from "../../lib/csvExport";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";

interface AdminUsersWorkspaceProps {
    section: "students" | "teachers" | "parents" | "administrators";
    session: PortalSessionState;
    data: any;
    campusId?: string;
    onReloadBootstrap: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

export function AdminUsersWorkspace({
    section,
    session,
    data,
    campusId,
    onReloadBootstrap,
    onOpenDocument,
    onToast,
}: AdminUsersWorkspaceProps) {
    // Students state
    const [studentSearch, setStudentSearch] = useState("");
    const [studentClassFilter, setStudentClassFilter] = useState("ALL");
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
    const [showNewStudent, setShowNewStudent] = useState(false);
    const [editStudent, setEditStudent] = useState<any | null>(null);
    const [newStudentForm, setNewStudentForm] = useState({
        firstName: "",
        lastName: "",
        middleName: "",
        admissionNumber: "",
        gender: "Male",
        classId: data?.classes?.[0]?.id || "",
        classArmId: "",
        parentName: "",
        parentPhone: "",
        parentEmail: "",
        address: "",
        dateOfBirth: "",
        password: "",
    });

    // Teachers state
    const [teacherSearch, setTeacherSearch] = useState("");
    const [showNewTeacher, setShowNewTeacher] = useState(false);
    const [newTeacherForm, setNewTeacherForm] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        gender: "Female",
        password: "",
    });
    const [allocTeacher, setAllocTeacher] = useState<any | null>(null);
    const [allocSubjectId, setAllocSubjectId] = useState("");
    const [allocClassId, setAllocClassId] = useState(data?.classes?.[0]?.id || "");
    const [allocArmIds, setAllocArmIds] = useState<string[]>(["ALL"]);
    const [ctClassId, setCtClassId] = useState(data?.classes?.[0]?.id || "");
    const [ctArmId, setCtArmId] = useState("");

    // Parents & Admins directory state
    const [parentsData, setParentsData] = useState<{ parents: any[]; registrationUrl: string; subdomain: string } | null>(null);
    const [adminsData, setAdminsData] = useState<{ admins: any[]; isMultiCampus: boolean } | null>(null);
    const [dirLoading, setDirLoading] = useState(false);
    const [linkParentTarget, setLinkParentTarget] = useState<any | null>(null);
    const [linkAdmNumber, setLinkAdmNumber] = useState("");
    const [newAdminForm, setNewAdminForm] = useState({
        name: "",
        email: "",
        roleTitle: "Vice Principal",
        password: "",
    });
    const [showNewAdmin, setShowNewAdmin] = useState(false);

    const postAdmin = async (payload: Record<string, any>) => {
        return portalFetch<any>(PORTAL_ENDPOINTS.ADMIN_ACTIONS({ campusId }), {
            method: "POST",
            token: session.token,
            campusId,
            body: JSON.stringify({ campusId, ...payload }),
        });
    };

    const loadDirectory = useCallback(async () => {
        if (section !== "parents" && section !== "administrators") return;
        setDirLoading(true);
        try {
            const res = await portalFetch<any>(
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: section, campusId }),
                { token: session.token, campusId }
            );
            if (section === "parents") setParentsData(res);
            else setAdminsData(res);
        } catch (err: any) {
            onToast(err?.message || `Failed to load ${section}.`);
        } finally {
            setDirLoading(false);
        }
    }, [campusId, onToast, section, session.token]);

    useEffect(() => {
        void loadDirectory();
    }, [loadDirectory]);

    const classes: any[] = data?.classes || [];

    const filteredStudents = useMemo(() => {
        const list: any[] = data?.students || [];
        return list.filter((s) => {
            if (studentClassFilter !== "ALL" && s.classId !== studentClassFilter) return false;
            if (studentSearch.trim()) {
                const q = studentSearch.toLowerCase();
                return (
                    `${s.firstName} ${s.lastName} ${s.middleName || ""}`.toLowerCase().includes(q) ||
                    (s.admissionNumber || "").toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [data?.students, studentClassFilter, studentSearch]);

    const filteredTeachers = useMemo(() => {
        const list: any[] = data?.teachers || [];
        const q = teacherSearch.trim().toLowerCase();
        if (!q) return list;
        return list.filter(
            (t) =>
                (t.user?.name || "").toLowerCase().includes(q) ||
                (t.user?.email || "").toLowerCase().includes(q)
        );
    }, [data?.teachers, teacherSearch]);

    const handleCreateStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await postAdmin({ action: "CREATE_STUDENT", ...newStudentForm });
            setShowNewStudent(false);
            setNewStudentForm({
                firstName: "",
                lastName: "",
                middleName: "",
                admissionNumber: "",
                gender: "Male",
                classId: classes[0]?.id || "",
                classArmId: "",
                parentName: "",
                parentPhone: "",
                parentEmail: "",
                address: "",
                dateOfBirth: "",
                password: "",
            });
            onToast(`Enrolled ${res?.student?.firstName || "Student"} (Password: ${res?.tempPassword}).`);
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to enroll student.");
        }
    };

    const handleSaveEditedStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editStudent) return;
        const normalizedStatus =
            editStudent.status === "SUSPENDED" ? "INACTIVE" : editStudent.status || "ACTIVE";
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: campusId || null,
            action: "STUDENT_ADMIN_UPDATE",
            label: `Update student ${editStudent.firstName} ${editStudent.lastName}`,
            payload: {
                studentId: editStudent.id,
                firstName: editStudent.firstName,
                lastName: editStudent.lastName,
                middleName: editStudent.middleName,
                gender: editStudent.gender,
                status: normalizedStatus,
                classId: editStudent.classId,
                classArmId: editStudent.classArmId || null,
                parentName: editStudent.parentName,
                parentPhone: editStudent.parentPhone,
                parentEmail: editStudent.parentEmail,
                address: editStudent.address,
            },
            token: session.token,
        });
        setEditStudent(null);
        onToast(res.syncedImmediately ? "Student record updated." : "Edit queued offline.");
        onReloadBootstrap();
    };

    const handleImportStudentsCsv = async (file: File) => {
        const rows = parseCsvText(await file.text());
        if (rows.length < 2) {
            onToast("CSV needs header row + student rows.");
            return;
        }
        const students = rows.slice(1).map((cols) => ({
            admissionNumber: cols[0] || "",
            firstName: cols[1] || "",
            lastName: cols[2] || "",
            gender: cols[3] || "Male",
            className: cols[4] || "",
            armName: cols[5] || "",
            parentName: cols[6] || "Parent / Guardian",
            parentPhone: cols[7] || "08000000000",
            parentEmail: cols[8] || "",
        }));
        try {
            const res = await postAdmin({ action: "BULK_IMPORT_STUDENTS", students });
            onToast(`Imported ${res?.createdCount ?? 0} students (${res?.skipped?.length || 0} skipped).`);
            if (res?.credentials?.length > 0) {
                const { doc, fetchFn } = prepareBlobDownload({
                    blob: buildCsvBlob(
                        ["AdmissionNumber", "StudentName", "TemporaryPassword"],
                        res.credentials.map((c: any) => [c.admissionNumber, c.name, c.password])
                    ),
                    title: "Imported Student Credentials",
                    filename: "New_Student_Credentials.csv",
                    mimeType: "text/csv",
                });
                onOpenDocument(doc, fetchFn);
            }
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Bulk CSV import failed.");
        }
    };

    const handleImportTeachersCsv = async (file: File) => {
        const rows = parseCsvText(await file.text());
        if (rows.length < 2) {
            onToast("CSV needs header row + teacher rows.");
            return;
        }
        const teachers = rows.slice(1).map((cols) => ({
            firstName: cols[0] || "",
            lastName: cols[1] || "",
            email: cols[2] || "",
            phone: cols[3] || "",
            gender: cols[4] || "Female",
        }));
        try {
            const res = await postAdmin({ action: "BULK_IMPORT_TEACHERS", teachers });
            onToast(`Imported ${res?.createdCount ?? 0} teachers (${res?.skipped?.length || 0} skipped).`);
            if (res?.credentials?.length > 0) {
                const { doc, fetchFn } = prepareBlobDownload({
                    blob: buildCsvBlob(
                        ["Name", "Email", "TemporaryPassword"],
                        res.credentials.map((c: any) => [c.name, c.email, c.password])
                    ),
                    title: "Imported Teacher Credentials",
                    filename: "New_Teacher_Credentials.csv",
                    mimeType: "text/csv",
                });
                onOpenDocument(doc, fetchFn);
            }
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Bulk teacher CSV import failed.");
        }
    };

    const handleExportStudentRoster = () => {
        const { doc, fetchFn } = prepareBlobDownload({
            blob: buildCsvBlob(
                ["Adm No.", "Full Name", "Class", "Arm", "Gender", "Status", "Parent Name", "Parent Phone"],
                filteredStudents.map((s) => [
                    s.admissionNumber,
                    `${s.lastName} ${s.firstName} ${s.middleName || ""}`.trim(),
                    s.class?.name || "",
                    s.classArm?.name || "",
                    s.gender,
                    s.status,
                    s.parentName,
                    s.parentPhone,
                ])
            ),
            title: "Student Roster CSV",
            filename: "Students_Roster.csv",
            mimeType: "text/csv",
        });
        onOpenDocument(doc, fetchFn);
    };

    if (section === "students") {
        const newCls = classes.find((c) => c.id === newStudentForm.classId);
        const editCls = classes.find((c) => c.id === editStudent?.classId);
        return (
            <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                            <div className="relative flex-1 min-w-[180px]">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    value={studentSearch}
                                    onChange={(e) => setStudentSearch(e.target.value)}
                                    placeholder="Search name or admission no..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </div>
                            <select
                                value={studentClassFilter}
                                onChange={(e) => setStudentClassFilter(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            >
                                <option value="ALL">All Classes ({data?.students?.length || 0})</option>
                                {classes.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            {selectedStudentIds.length > 0 && (
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postAdmin({ action: "BULK_REMOVE_STUDENTS", studentIds: selectedStudentIds });
                                        setSelectedStudentIds([]);
                                        onToast("Selected students removed.");
                                        onReloadBootstrap();
                                    }}
                                    className="px-3 py-2 rounded-xl bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                                >
                                    <Trash2 className="w-3.5 h-3.5" /> Remove ({selectedStudentIds.length})
                                </button>
                            )}
                            <label className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer">
                                <Upload className="w-3.5 h-3.5" /> Bulk CSV
                                <input
                                    type="file"
                                    accept=".csv,text/csv"
                                    className="hidden"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) void handleImportStudentsCsv(f);
                                        e.currentTarget.value = "";
                                    }}
                                />
                            </label>
                            <button
                                type="button"
                                onClick={handleExportStudentRoster}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                            >
                                <Download className="w-3.5 h-3.5" /> Export CSV
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowNewStudent(true)}
                                className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                            >
                                <UserPlus className="w-3.5 h-3.5" /> Enroll Student
                            </button>
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                            <tr>
                                <th className="p-3 w-8">
                                    <input
                                        type="checkbox"
                                        checked={
                                            filteredStudents.length > 0 &&
                                            filteredStudents.every((s) => selectedStudentIds.includes(s.id))
                                        }
                                        onChange={(e) =>
                                            setSelectedStudentIds(
                                                e.target.checked ? filteredStudents.map((s) => s.id) : []
                                            )
                                        }
                                    />
                                </th>
                                <th className="p-3">Student</th>
                                <th className="p-3">Adm No.</th>
                                <th className="p-3">Class</th>
                                <th className="p-3">Status</th>
                                <th className="p-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredStudents.map((st) => (
                                <tr key={st.id}>
                                    <td className="p-3">
                                        <input
                                            type="checkbox"
                                            checked={selectedStudentIds.includes(st.id)}
                                            onChange={(e) =>
                                                setSelectedStudentIds((prev) =>
                                                    e.target.checked ? [...prev, st.id] : prev.filter((x) => x !== st.id)
                                                )
                                            }
                                        />
                                    </td>
                                    <td className="p-3 font-bold">
                                        {st.lastName}, {st.firstName} {st.middleName || ""}
                                    </td>
                                    <td className="p-3 font-mono text-slate-500">{st.admissionNumber}</td>
                                    <td className="p-3">
                                        {st.class?.name} {st.classArm?.name || ""}
                                    </td>
                                    <td className="p-3">
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${st.status === "ACTIVE"
                                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                }`}
                                        >
                                            {st.status}
                                        </span>
                                    </td>
                                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => setEditStudent({ ...st })}
                                            className="px-2.5 py-1 rounded-lg bg-primary text-white font-bold"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const r = await postAdmin({
                                                    action: "RESET_STUDENT_PASSWORD",
                                                    studentId: st.id,
                                                });
                                                onToast(`New temp password for ${st.admissionNumber}: ${r.tempPassword}`);
                                            }}
                                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                                            title="Reset Student Password"
                                        >
                                            <KeyRound className="w-3 h-3 inline" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {showNewStudent && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <form
                            onSubmit={handleCreateStudent}
                            className="max-w-lg w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs"
                        >
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">Enroll New Student</h4>
                                <button type="button" onClick={() => setShowNewStudent(false)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input required placeholder="First Name" value={newStudentForm.firstName} onChange={(e) => setNewStudentForm({ ...newStudentForm, firstName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <input required placeholder="Last Name" value={newStudentForm.lastName} onChange={(e) => setNewStudentForm({ ...newStudentForm, lastName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <input required placeholder="Admission No. (e.g. SCH/2026/001)" value={newStudentForm.admissionNumber} onChange={(e) => setNewStudentForm({ ...newStudentForm, admissionNumber: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <select value={newStudentForm.gender} onChange={(e) => setNewStudentForm({ ...newStudentForm, gender: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                </select>
                                <select required value={newStudentForm.classId} onChange={(e) => setNewStudentForm({ ...newStudentForm, classId: e.target.value, classArmId: "" })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                <select value={newStudentForm.classArmId} onChange={(e) => setNewStudentForm({ ...newStudentForm, classArmId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                    <option value="">No Specific Arm</option>
                                    {(newCls?.arms || []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                                </select>
                                <input placeholder="Parent Name" value={newStudentForm.parentName} onChange={(e) => setNewStudentForm({ ...newStudentForm, parentName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <input placeholder="Parent Phone" value={newStudentForm.parentPhone} onChange={(e) => setNewStudentForm({ ...newStudentForm, parentPhone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <input type="date" value={newStudentForm.dateOfBirth} onChange={(e) => setNewStudentForm({ ...newStudentForm, dateOfBirth: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <input placeholder="Initial Password (auto if blank)" value={newStudentForm.password} onChange={(e) => setNewStudentForm({ ...newStudentForm, password: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            </div>
                            <button type="submit" className="w-full py-2.5 rounded-xl bg-primary text-white font-bold">
                                Enroll Student
                            </button>
                        </form>
                    </div>
                )}

                {editStudent && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <form
                            onSubmit={handleSaveEditedStudent}
                            className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs"
                        >
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">Edit Student — {editStudent.admissionNumber}</h4>
                                <button type="button" onClick={() => setEditStudent(null)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input required value={editStudent.firstName || ""} onChange={(e) => setEditStudent({ ...editStudent, firstName: e.target.value })} placeholder="First Name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <input required value={editStudent.lastName || ""} onChange={(e) => setEditStudent({ ...editStudent, lastName: e.target.value })} placeholder="Last Name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <select value={editStudent.classId || ""} onChange={(e) => setEditStudent({ ...editStudent, classId: e.target.value, classArmId: "" })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                <select value={editStudent.classArmId || ""} onChange={(e) => setEditStudent({ ...editStudent, classArmId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                    <option value="">No Specific Arm</option>
                                    {(editCls?.arms || []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                                </select>
                                <select value={editStudent.status || "ACTIVE"} onChange={(e) => setEditStudent({ ...editStudent, status: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                    <option value="ACTIVE">ACTIVE</option>
                                    <option value="INACTIVE">INACTIVE</option>
                                </select>
                                <input value={editStudent.parentPhone || ""} onChange={(e) => setEditStudent({ ...editStudent, parentPhone: e.target.value })} placeholder="Parent Phone" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            </div>
                            <button type="submit" className="w-full py-2.5 rounded-xl bg-primary text-white font-bold">
                                Save Student Changes
                            </button>
                        </form>
                    </div>
                )}
            </div>
        );
    }

    if (section === "teachers") {
        const allocCls = classes.find((c) => c.id === allocClassId) || classes[0];
        const ctCls = classes.find((c) => c.id === ctClassId) || classes[0];
        return (
            <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={teacherSearch}
                            onChange={(e) => setTeacherSearch(e.target.value)}
                            placeholder="Search teacher name or email..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <label className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" /> Bulk CSV
                            <input
                                type="file"
                                accept=".csv,text/csv"
                                className="hidden"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) void handleImportTeachersCsv(f);
                                    e.currentTarget.value = "";
                                }}
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => setShowNewTeacher(true)}
                            className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-3.5 h-3.5" /> Add Teacher
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {filteredTeachers.map((t) => (
                        <div
                            key={t.id}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2.5 text-xs"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <h4 className="text-sm font-black">{t.user?.name}</h4>
                                    <p className="text-slate-500">{t.user?.email} {t.phone ? `• ${t.phone}` : ""}</p>
                                </div>
                                <div className="flex gap-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAllocTeacher(t);
                                            setAllocSubjectId(allocCls?.subjects?.[0]?.id || "");
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-primary text-white font-bold"
                                    >
                                        Assign Classes
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const r = await postAdmin({ action: "RESET_TEACHER_PASSWORD", teacherProfileId: t.id });
                                            onToast(`Temp password for ${t.user?.name}: ${r.tempPassword}`);
                                        }}
                                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                                        title="Reset Password"
                                    >
                                        <KeyRound className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await postAdmin({ action: "DELETE_TEACHER", teacherProfileId: t.id });
                                            onToast("Teacher removed.");
                                            onReloadBootstrap();
                                        }}
                                        className="p-1.5 rounded-lg text-rose-600"
                                        title="Delete Teacher"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {(t.classTeacherRoles || []).map((ct: any) => (
                                    <span key={ct.id} className="px-2 py-0.5 rounded bg-secondary/20 font-bold text-[10px]">
                                        Class Teacher: {ct.class?.name} {ct.classArm?.name || ""}
                                    </span>
                                ))}
                                {(t.subjectAssignments || []).map((sa: any) => (
                                    <span key={sa.id} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px]">
                                        {sa.subject?.name} ({sa.class?.name} {sa.classArm?.name || ""})
                                    </span>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

                {showNewTeacher && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                try {
                                    const res = await postAdmin({ action: "CREATE_TEACHER", ...newTeacherForm });
                                    setShowNewTeacher(false);
                                    setNewTeacherForm({ firstName: "", lastName: "", email: "", phone: "", gender: "Female", password: "" });
                                    onToast(`Teacher onboarded (Password: ${res.tempPassword}).`);
                                    onReloadBootstrap();
                                } catch (err: any) {
                                    onToast(err?.message || "Failed to onboard teacher.");
                                }
                            }}
                            className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs"
                        >
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">Add Teacher Account</h4>
                                <button type="button" onClick={() => setShowNewTeacher(false)}><X className="w-4 h-4" /></button>
                            </div>
                            <input required placeholder="First Name" value={newTeacherForm.firstName} onChange={(e) => setNewTeacherForm({ ...newTeacherForm, firstName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <input required placeholder="Last Name" value={newTeacherForm.lastName} onChange={(e) => setNewTeacherForm({ ...newTeacherForm, lastName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <input required type="email" placeholder="Email Address" value={newTeacherForm.email} onChange={(e) => setNewTeacherForm({ ...newTeacherForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <input placeholder="Phone Number" value={newTeacherForm.phone} onChange={(e) => setNewTeacherForm({ ...newTeacherForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <input placeholder="Initial Password (auto strong if blank)" value={newTeacherForm.password} onChange={(e) => setNewTeacherForm({ ...newTeacherForm, password: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <button type="submit" className="w-full py-2.5 rounded-xl bg-primary text-white font-bold">Onboard Teacher</button>
                        </form>
                    </div>
                )}

                {allocTeacher && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <div className="max-w-lg w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">Allocations — {allocTeacher.user?.name}</h4>
                                <button type="button" onClick={() => setAllocTeacher(null)}><X className="w-4 h-4" /></button>
                            </div>

                            <div className="space-y-2 border rounded-xl p-3 border-slate-200 dark:border-slate-800">
                                <p className="font-bold">Assign Subject Teaching</p>
                                <div className="grid grid-cols-2 gap-2">
                                    <select value={allocClassId} onChange={(e) => {
                                        const c = classes.find((x) => x.id === e.target.value);
                                        setAllocClassId(e.target.value);
                                        setAllocSubjectId(c?.subjects?.[0]?.id || "");
                                        setAllocArmIds(["ALL"]);
                                    }} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                        {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                    <select value={allocSubjectId} onChange={(e) => setAllocSubjectId(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                        {(allocCls?.subjects || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select>
                                </div>
                                {(allocCls?.arms || []).length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setAllocArmIds(["ALL"])}
                                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${allocArmIds.includes("ALL")
                                                    ? "bg-primary text-white border-primary"
                                                    : "border-slate-200 dark:border-slate-700"
                                                }`}
                                        >
                                            All Arms
                                        </button>
                                        {(allocCls?.arms || []).map((a: any) => {
                                            const selected = !allocArmIds.includes("ALL") && allocArmIds.includes(a.id);
                                            return (
                                                <button
                                                    key={a.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setAllocArmIds((prev) => {
                                                            const clean = prev.filter((id) => id !== "ALL");
                                                            const next = clean.includes(a.id)
                                                                ? clean.filter((id) => id !== a.id)
                                                                : [...clean, a.id];
                                                            return next.length > 0 ? next : ["ALL"];
                                                        })
                                                    }
                                                    className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${selected
                                                            ? "bg-primary text-white border-primary"
                                                            : "border-slate-200 dark:border-slate-700"
                                                        }`}
                                                >
                                                    {a.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postAdmin({
                                            action: "ASSIGN_TEACHER_SUBJECT",
                                            teacherProfileId: allocTeacher.id,
                                            subjectId: allocSubjectId,
                                            classId: allocClassId,
                                            classArmIds: allocArmIds,
                                        });
                                        onToast("Subject assigned.");
                                        onReloadBootstrap();
                                        setAllocTeacher(null);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold"
                                >
                                    Add Subject Assignment
                                </button>
                            </div>

                            <div className="space-y-2 border rounded-xl p-3 border-slate-200 dark:border-slate-800">
                                <p className="font-bold">Assign Class Teacher Role</p>
                                <div className="grid grid-cols-2 gap-2">
                                    <select value={ctClassId} onChange={(e) => { setCtClassId(e.target.value); setCtArmId(""); }} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                        {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                    <select value={ctArmId} onChange={(e) => setCtArmId(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                        <option value="">Class-Wide (All Arms)</option>
                                        {(ctCls?.arms || []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                                    </select>
                                </div>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postAdmin({
                                            action: "ASSIGN_CLASS_TEACHER",
                                            teacherProfileId: allocTeacher.id,
                                            classId: ctClassId,
                                            classArmId: ctArmId || null,
                                        });
                                        onToast("Class Teacher assigned.");
                                        onReloadBootstrap();
                                        setAllocTeacher(null);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                                >
                                    Set as Class Teacher
                                </button>
                            </div>

                            <div className="space-y-1.5">
                                <p className="font-bold">Current Assignments (Tap × to remove)</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {(allocTeacher.classTeacherRoles || []).map((ct: any) => (
                                        <button
                                            key={ct.id}
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({ action: "REMOVE_CLASS_TEACHER", assignmentId: ct.id });
                                                onToast("Class teacher role removed.");
                                                onReloadBootstrap();
                                                setAllocTeacher(null);
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold"
                                        >
                                            CT: {ct.class?.name} {ct.classArm?.name || ""} ×
                                        </button>
                                    ))}
                                    {(allocTeacher.subjectAssignments || []).map((sa: any) => (
                                        <button
                                            key={sa.id}
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({ action: "REMOVE_TEACHER_SUBJECT", assignmentId: sa.id });
                                                onToast("Subject removed.");
                                                onReloadBootstrap();
                                                setAllocTeacher(null);
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold"
                                        >
                                            {sa.subject?.name} ({sa.class?.name} {sa.classArm?.name || ""}) ×
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (section === "parents") {
        return (
            <div className="space-y-4">
                {parentsData?.registrationUrl && (
                    <div className="rounded-2xl border border-primary/25 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                            <p className="font-black text-primary dark:text-cyan-400">Parent Self-Onboarding Link</p>
                            <p className="text-slate-500 font-mono truncate">{parentsData.registrationUrl}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                void navigator.clipboard?.writeText(parentsData.registrationUrl);
                                onToast("Parent onboarding URL copied.");
                            }}
                            className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                        >
                            <Copy className="w-3.5 h-3.5" /> Copy URL
                        </button>
                    </div>
                )}

                {dirLoading && !parentsData ? (
                    <div className="py-10 flex justify-center gap-2 text-xs text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin" /> Loading Parents Directory...
                    </div>
                ) : (
                    <div className="space-y-3">
                        {(parentsData?.parents || []).map((p: any) => (
                            <div
                                key={p.id}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2.5 text-xs"
                            >
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                    <div>
                                        <h4 className="text-sm font-black">{p.user?.name}</h4>
                                        <p className="text-slate-500">{p.user?.email}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setLinkParentTarget(p);
                                                setLinkAdmNumber("");
                                            }}
                                            className="px-3 py-1 rounded-lg bg-primary text-white font-bold inline-flex items-center gap-1"
                                        >
                                            <Link2 className="w-3.5 h-3.5" /> Link Child
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({ action: "DELETE_PARENT", parentProfileId: p.id });
                                                onToast("Parent account deleted.");
                                                void loadDirectory();
                                            }}
                                            className="p-1.5 rounded-lg text-rose-600"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {(p.students || []).map((st: any) => (
                                        <span key={st.id} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold inline-flex items-center gap-1.5">
                                            {st.firstName} {st.lastName} ({st.class?.name})
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    await postAdmin({ action: "UNLINK_STUDENT_FROM_PARENT", studentId: st.id });
                                                    onToast("Student unlinked.");
                                                    void loadDirectory();
                                                }}
                                                className="text-rose-600 font-black"
                                                title="Unlink"
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                    {(!p.students || p.students.length === 0) && (
                                        <span className="text-slate-400">No linked students yet.</span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {linkParentTarget && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs">
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">Link Child to {linkParentTarget.user?.name}</h4>
                                <button type="button" onClick={() => setLinkParentTarget(null)}><X className="w-4 h-4" /></button>
                            </div>
                            <input
                                value={linkAdmNumber}
                                onChange={(e) => setLinkAdmNumber(e.target.value)}
                                placeholder="Student Admission Number"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        await postAdmin({
                                            action: "LINK_STUDENT_TO_PARENT",
                                            parentProfileId: linkParentTarget.id,
                                            admissionNumber: linkAdmNumber.trim(),
                                        });
                                        setLinkParentTarget(null);
                                        onToast("Student linked to parent.");
                                        void loadDirectory();
                                    } catch (err: any) {
                                        onToast(err?.message || "Link failed.");
                                    }
                                }}
                                className="w-full py-2.5 rounded-xl bg-primary text-white font-bold"
                            >
                                Confirm Link
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // section === "administrators"
    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                    <h3 className="text-sm font-black flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-primary" /> Campus Administrators
                    </h3>
                    {adminsData?.isMultiCampus && (
                        <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                            Multi-Campus Mode: New co-admins added by a Campus Admin require Director approval.
                        </p>
                    )}
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={() => void loadDirectory()} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                        <RefreshCw className={`w-3.5 h-3.5 ${dirLoading ? "animate-spin" : ""}`} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowNewAdmin(true)}
                        className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                    >
                        <Plus className="w-3.5 h-3.5" /> Add Administrator
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {(adminsData?.admins || []).map((a) => (
                    <div key={a.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex items-center justify-between gap-3 text-xs">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-black text-sm">{a.name}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${a.isApproved ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                                    {a.isApproved ? "Approved" : "Pending Director Approval"}
                                </span>
                            </div>
                            <p className="text-slate-500 mt-0.5">{a.email} • {a.roleTitle}</p>
                        </div>
                        {a.id !== session.user.id && (
                            <button
                                type="button"
                                onClick={async () => {
                                    await postAdmin({ action: "DELETE_ADMIN", userId: a.id });
                                    onToast("Administrator removed.");
                                    void loadDirectory();
                                }}
                                className="p-2 rounded-lg text-rose-600"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                ))}
            </div>

            {showNewAdmin && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            try {
                                const r = await postAdmin({ action: "CREATE_ADMIN", ...newAdminForm });
                                setShowNewAdmin(false);
                                setNewAdminForm({ name: "", email: "", roleTitle: "Vice Principal", password: "" });
                                onToast(
                                    r.isApproved
                                        ? `Admin created (Temp password: ${r.tempPassword}).`
                                        : `Co-Admin created & queued for Director approval (Temp password: ${r.tempPassword}).`
                                );
                                void loadDirectory();
                            } catch (err: any) {
                                onToast(err?.message || "Failed to add administrator.");
                            }
                        }}
                        className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs"
                    >
                        <div className="flex justify-between items-center">
                            <h4 className="text-sm font-black">Add Co-Administrator</h4>
                            <button type="button" onClick={() => setShowNewAdmin(false)}><X className="w-4 h-4" /></button>
                        </div>
                        <input required placeholder="Full Name" value={newAdminForm.name} onChange={(e) => setNewAdminForm({ ...newAdminForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input required type="email" placeholder="Email Address" value={newAdminForm.email} onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input placeholder="Role Title (e.g. Vice Principal, Bursar)" value={newAdminForm.roleTitle} onChange={(e) => setNewAdminForm({ ...newAdminForm, roleTitle: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input placeholder="Temp Password (auto strong if blank)" value={newAdminForm.password} onChange={(e) => setNewAdminForm({ ...newAdminForm, password: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <button type="submit" className="w-full py-2.5 rounded-xl bg-primary text-white font-bold inline-flex items-center justify-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" /> Create Administrator
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}

