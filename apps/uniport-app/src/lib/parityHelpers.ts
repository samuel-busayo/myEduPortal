/**
 * Pure domain helpers shared across Broadsheet, E-Notes, Teacher Score Entry,
 * Class Teacher Report Sheets, Student/Parent Portals, and Director Oversight.
 */

export const MAX_ENOTE_BATCH_BYTES = 50 * 1024 * 1024;

export interface ArmOption {
    id: string;
    name: string;
}

export interface BroadsheetStudentLike {
    studentId: string;
    admissionNumber: string;
    fullName: string;
    scores: Record<string, { ca?: number | null; exam?: number | null; total: number | null; grade?: string } | null>;
    excludedSubjectIds?: string[];
    grandTotal: number;
    subjectsTaken: number;
    average: number;
    overallGrade?: string;
    position?: number | null;
}

export interface BroadsheetMatrixLike {
    armId: string | null;
    armName: string;
    subjects: Array<{ id: string; name: string }>;
    approvedSubjectIds?: string[];
    students: BroadsheetStudentLike[];
}

export type BroadsheetCellState =
    | { kind: "EXCLUDED" }
    | { kind: "PENDING" }
    | { kind: "EMPTY" }
    | { kind: "SCORE"; total: number };

export function getBroadsheetCellState(
    row: BroadsheetStudentLike,
    subjectId: string,
    approvedSet: Set<string> | null
): BroadsheetCellState {
    if ((row.excludedSubjectIds || []).includes(subjectId)) {
        return { kind: "EXCLUDED" };
    }
    if (approvedSet && !approvedSet.has(subjectId)) {
        return { kind: "PENDING" };
    }
    const val = row.scores?.[subjectId]?.total;
    if (val === null || val === undefined) {
        return { kind: "EMPTY" };
    }
    return { kind: "SCORE", total: val };
}

export function computeArmMatrixStats(matrix: BroadsheetMatrixLike) {
    const approvedList = matrix.approvedSubjectIds;
    const approvedSet = approvedList ? new Set(approvedList) : null;
    const approvedCount = approvedSet
        ? matrix.subjects.filter((s) => approvedSet.has(s.id)).length
        : matrix.subjects.length;
    const pendingCount = Math.max(0, matrix.subjects.length - approvedCount);

    const subjectAverages: Record<string, string> = {};
    for (const sub of matrix.subjects) {
        if (approvedSet && !approvedSet.has(sub.id)) {
            subjectAverages[sub.id] = "—";
            continue;
        }
        let sum = 0;
        let count = 0;
        for (const st of matrix.students) {
            const cell = getBroadsheetCellState(st, sub.id, approvedSet);
            if (cell.kind === "SCORE") {
                sum += cell.total;
                count += 1;
            }
        }
        subjectAverages[sub.id] = count > 0 ? (sum / count).toFixed(1) : "—";
    }

    const evaluated = matrix.students.filter((st) => st.subjectsTaken > 0);
    const armMean =
        evaluated.length > 0
            ? evaluated.reduce((acc, st) => acc + st.average, 0) / evaluated.length
            : null;

    return {
        approvedCount,
        pendingCount,
        subjectAverages,
        armMean,
    };
}

export function computeBroadsheetSummary(
    matrices: BroadsheetMatrixLike[],
    pendingSubmissionsCount = 0
) {
    let totalStudents = 0;
    let totalApprovedSlotCount = 0;
    let totalSubjectSlotCount = 0;
    const studentAverages: number[] = [];

    for (const m of matrices) {
        totalStudents += m.students.length;
        totalSubjectSlotCount += m.subjects.length;
        const { approvedCount } = computeArmMatrixStats(m);
        totalApprovedSlotCount += approvedCount;
        for (const st of m.students) {
            if (st.subjectsTaken > 0) {
                studentAverages.push(st.average);
            }
        }
    }

    const overallMean =
        studentAverages.length > 0
            ? studentAverages.reduce((a, b) => a + b, 0) / studentAverages.length
            : null;
    const highestAvg = studentAverages.length > 0 ? Math.max(...studentAverages) : null;
    const lowestAvg = studentAverages.length > 0 ? Math.min(...studentAverages) : null;
    const passCount = studentAverages.filter((a) => a >= 50).length;
    const passRate =
        studentAverages.length > 0
            ? Math.round((passCount / studentAverages.length) * 100)
            : null;

    return {
        totalStudents,
        totalApprovedSlotCount,
        totalSubjectSlotCount,
        pendingSubmissionsCount,
        evaluatedCount: studentAverages.length,
        overallMean,
        highestAvg,
        lowestAvg,
        passCount,
        passRate,
    };
}

export type ENoteFormatBucket =
    | "PDF"
    | "WORD"
    | "SPREADSHEET"
    | "SLIDE"
    | "IMAGE"
    | "MEDIA"
    | "FILE";

export function formatFileSize(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return "0 KB";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectENoteFormat(
    mimeType?: string | null,
    fileName?: string | null
): { bucket: ENoteFormatBucket; label: string } {
    const mime = String(mimeType || "").toLowerCase();
    const ext = String(fileName || "").split(".").pop()?.toUpperCase() || "";

    if (mime.includes("pdf") || ext === "PDF") {
        return { bucket: "PDF", label: "PDF" };
    }
    if (
        mime.includes("word") ||
        mime.includes("document") ||
        mime.includes("text") ||
        ext === "DOC" ||
        ext === "DOCX" ||
        ext === "TXT"
    ) {
        return { bucket: "WORD", label: ext || "DOC" };
    }
    if (
        mime.includes("spreadsheet") ||
        mime.includes("excel") ||
        mime.includes("csv") ||
        ext === "XLS" ||
        ext === "XLSX" ||
        ext === "CSV"
    ) {
        return { bucket: "SPREADSHEET", label: ext || "XLS" };
    }
    if (
        mime.includes("presentation") ||
        mime.includes("powerpoint") ||
        ext === "PPT" ||
        ext === "PPTX"
    ) {
        return { bucket: "SLIDE", label: ext || "PPT" };
    }
    if (mime.startsWith("image/") || ["PNG", "JPG", "JPEG", "WEBP", "GIF"].includes(ext)) {
        return { bucket: "IMAGE", label: ext || "IMG" };
    }
    if (
        mime.startsWith("video/") ||
        mime.startsWith("audio/") ||
        ["MP4", "MP3", "WAV", "M4A", "WEBM"].includes(ext)
    ) {
        return { bucket: "MEDIA", label: ext || "MEDIA" };
    }
    return { bucket: "FILE", label: ext && ext.length <= 5 ? ext : "FILE" };
}

export function computeENotesStats(notes: any[], totalClassesCount = 0) {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const classesSet = new Set<string>();
    const subjectsSet = new Set<string>();
    let totalSize = 0;
    let recent7dCount = 0;

    for (const n of notes) {
        const cid = n.subject?.classId || n.subject?.class?.id;
        if (cid) classesSet.add(cid);
        const sid = n.subjectId || n.subject?.id;
        if (sid) subjectsSet.add(sid);
        totalSize += Number(n.fileSize || 0);
        if (n.createdAt && new Date(n.createdAt).getTime() >= sevenDaysAgo) {
            recent7dCount += 1;
        }
    }

    return {
        totalResources: notes.length,
        classesCovered: classesSet.size,
        totalClassesCount,
        subjectsCovered: subjectsSet.size,
        totalSize,
        recent7dCount,
    };
}

export function clampScoreValue(
    field: "ca" | "exam" | "mock",
    raw: number | null | undefined
): number | null {
    if (raw === null || raw === undefined || Number.isNaN(raw)) return null;
    const max = field === "ca" ? 40 : field === "exam" ? 60 : 100;
    if (raw < 0 || raw > max) return null;
    return raw;
}

/**
 * Parses CSV score sheets supporting both:
 * - 5-column Web template: Admission Number, Last Name, First Name, CA Score (40), Exam Score (60)
 * - 4-column UniPort template: AdmissionNumber, StudentName, CAScore, ExamScore
 * - 3-column / 4-column Mock template: AdmNo, StudentName, MockScore  OR  AdmNo, Last, First, MockScore
 */
export function parseTeacherScoreCsv(
    rows: string[][],
    mode: "TERMLY" | "MOCK"
): Array<{ admissionNumber: string; caScore?: string | number | null; examScore?: string | number | null }> {
    if (!Array.isArray(rows) || rows.length < 2) return [];
    const header = (rows[0] || []).map((c) => String(c || "").trim().toLowerCase());
    const looksFiveColWeb =
        header.length >= 5 ||
        (header[1]?.includes("last") && header[2]?.includes("first"));

    const result: Array<{
        admissionNumber: string;
        caScore?: string | number | null;
        examScore?: string | number | null;
    }> = [];

    for (const cols of rows.slice(1)) {
        const adm = String(cols[0] || "").trim();
        if (!adm) continue;

        if (mode === "MOCK") {
            const rawExam =
                cols.length >= 4 && looksFiveColWeb
                    ? cols[3]
                    : cols.length >= 3
                        ? cols[2]
                        : cols[1];
            const parsed =
                rawExam === undefined || rawExam === null || String(rawExam).trim() === ""
                    ? null
                    : Number(String(rawExam).trim());
            const clamped = clampScoreValue("mock", parsed);
            result.push({
                admissionNumber: adm,
                examScore: clamped === null ? "" : clamped,
            });
        } else {
            const caIdx = looksFiveColWeb ? 3 : 2;
            const examIdx = looksFiveColWeb ? 4 : 3;
            const rawCa = cols[caIdx];
            const rawExam = cols[examIdx];
            const caNum =
                rawCa === undefined || rawCa === null || String(rawCa).trim() === ""
                    ? null
                    : Number(String(rawCa).trim());
            const examNum =
                rawExam === undefined || rawExam === null || String(rawExam).trim() === ""
                    ? null
                    : Number(String(rawExam).trim());
            const ca = clampScoreValue("ca", caNum);
            const exam = clampScoreValue("exam", examNum);
            result.push({
                admissionNumber: adm,
                caScore: ca === null ? "" : ca,
                examScore: exam === null ? "" : exam,
            });
        }
    }

    return result;
}

export function getReportSheetStageFlags(data: any): boolean[] {
    if (!data) return [false, false, false, false, false, false];
    const s1 = data.daysPresent !== null && data.daysPresent !== undefined && data.daysPresent !== "";
    const s2 = [
        data.psyNeatness,
        data.psyPoliteness,
        data.psyPunctuality,
        data.psyCreativity,
        data.psySports,
        data.psyHandwriting,
        data.psyVerbalFluency,
    ].some((v) => v !== null && v !== undefined);
    const s3 = [
        data.affAttentiveness,
        data.affHonesty,
        data.affCooperation,
        data.affPerseverance,
    ].some((v) => v !== null && v !== undefined);
    const s4 = Boolean(Array.isArray(data.clubs) && data.clubs.length > 0);
    const s5 = Boolean(
        (Array.isArray(data.prefectRoles) && data.prefectRoles.length > 0) || data.classPosition
    );
    const s6 = Boolean(data.teacherComment && String(data.teacherComment).trim().length > 0);
    return [s1, s2, s3, s4, s5, s6];
}

