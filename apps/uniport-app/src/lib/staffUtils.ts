import * as XLSX from "xlsx";
import {
    normalizeCellScalar,
    normalizeGenderLabel,
    normalizeNigerianPhone,
    readFirstWorksheetRows,
} from "./spreadsheetUtils";

export const ADMIN_ROLE_PRESETS = [
    "Principal",
    "Vice Principal",
    "Registrar",
    "Bursar",
    "Exam Officer",
    "IT Coordinator",
] as const;

export function getInitials(name?: string | null, fallback = "ST"): string {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return fallback;
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
}

export function formatDateDdMmmYyyy(raw?: string | Date | null): string {
    if (!raw) return "—";
    const dt = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(dt.getTime())) return "—";
    return dt.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

export interface GroupedTeacherSubject {
    subjectName: string;
    classesLabel: string;
    placements: string[];
}

export interface SubjectClassGroup {
    className: string;
    arms: string[];
    wholeClass: boolean;
    placementCount: number;
}

export interface StructuredSubjectAllocation {
    subjectName: string;
    classGroups: SubjectClassGroup[];
    totalPlacements: number;
    inlineSummary: string;
    fullTitle: string;
}

const naturalSort = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/**
 * Normalizes both Admin (`subject.name / class.name / classArm.name`) and Director
 * (`subjectName / className / classArmName / label`) subject assignment arrays into
 * naturally sorted `Subject -> Class Level -> Arms` groups for compact UX display.
 */
export function buildStructuredSubjectAllocations(
    subjectAssignments: any[] = []
): StructuredSubjectAllocation[] {
    const subjectMap = new Map<
        string,
        Map<string, { arms: Set<string>; wholeClass: boolean }>
    >();

    for (const raw of subjectAssignments) {
        if (!raw) continue;
        const subjectName = String(
            raw.subject?.name || raw.subjectName || "Subject"
        ).trim();

        let className = String(raw.class?.name || raw.className || "").trim();
        let armName = String(raw.classArm?.name || raw.classArmName || "").trim();

        if (!className && typeof raw.label === "string" && raw.label.includes(" - ")) {
            const afterDash = raw.label.split(" - ").slice(1).join(" - ").trim();
            const armMatch = afterDash.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
            if (armMatch) {
                className = armMatch[1]!.trim();
                if (!armName) armName = armMatch[2]!.trim();
            } else {
                className = afterDash;
            }
        }

        if (!className) className = "Unassigned Class";

        if (!subjectMap.has(subjectName)) {
            subjectMap.set(subjectName, new Map());
        }
        const classMap = subjectMap.get(subjectName)!;
        if (!classMap.has(className)) {
            classMap.set(className, { arms: new Set(), wholeClass: false });
        }
        const entry = classMap.get(className)!;
        if (armName) {
            entry.arms.add(armName);
        } else {
            entry.wholeClass = true;
        }
    }

    return Array.from(subjectMap.entries())
        .sort(([a], [b]) => naturalSort(a, b))
        .map(([subjectName, classMap]) => {
            const classGroups: SubjectClassGroup[] = Array.from(classMap.entries())
                .sort(([a], [b]) => naturalSort(a, b))
                .map(([className, data]) => {
                    const arms = Array.from(data.arms).sort(naturalSort);
                    const placementCount = arms.length > 0 ? arms.length : 1;
                    return {
                        className,
                        arms,
                        wholeClass: data.wholeClass,
                        placementCount,
                    };
                });

            const totalPlacements = classGroups.reduce(
                (acc, cg) => acc + cg.placementCount,
                0
            );

            let inlineSummary = "";
            if (totalPlacements <= 3) {
                inlineSummary = classGroups
                    .map((cg) =>
                        cg.arms.length > 0
                            ? `${cg.className} (${cg.arms.join(", ")})`
                            : cg.className
                    )
                    .join(" · ");
            } else if (classGroups.length <= 3) {
                inlineSummary = classGroups
                    .map((cg) =>
                        cg.arms.length > 1 ? `${cg.className} (${cg.arms.length})` : cg.className
                    )
                    .join(" · ");
            } else {
                const head = classGroups
                    .slice(0, 2)
                    .map((cg) =>
                        cg.arms.length > 1 ? `${cg.className} (${cg.arms.length})` : cg.className
                    )
                    .join(", ");
                inlineSummary = `${head} +${classGroups.length - 2} classes`;
            }

            const fullTitle = `${subjectName}: ${classGroups
                .map((cg) =>
                    cg.arms.length > 0
                        ? `${cg.className} (${cg.arms.join(", ")})`
                        : cg.className
                )
                .join("; ")}`;

            return {
                subjectName,
                classGroups,
                totalPlacements,
                inlineSummary,
                fullTitle,
            };
        });
}

export function groupTeacherSubjects(subjectAssignments: any[] = []): GroupedTeacherSubject[] {
    const subjectMap = new Map<string, Set<string>>();
    for (const sa of subjectAssignments) {
        const subName = sa?.subject?.name || "Subject";
        const clsName = sa?.class?.name || "";
        const armName = sa?.classArm?.name || "";
        const placement = [clsName, armName].filter(Boolean).join(" ").trim();
        if (!subjectMap.has(subName)) subjectMap.set(subName, new Set());
        if (placement) subjectMap.get(subName)!.add(placement);
    }

    return Array.from(subjectMap.entries()).map(([subjectName, set]) => {
        const placements = Array.from(set);
        return {
            subjectName,
            placements,
            classesLabel: placements.join(", "),
        };
    });
}

export function normalizeImportedTeacherRow(row: Record<string, any>): Record<string, any> {
    const normalized: Record<string, any> = {};

    for (const [key, val] of Object.entries(row)) {
        if (!key) continue;
        const cleanKey = key.trim().toLowerCase().replace(/[\s_\-]+/g, "");
        const value = normalizeCellScalar(val);

        switch (cleanKey) {
            case "firstname":
            case "fname":
                normalized.firstName = String(value || "").trim();
                break;
            case "lastname":
            case "lname":
            case "surname":
                normalized.lastName = String(value || "").trim();
                break;
            case "email":
            case "emailaddress":
            case "portalemail":
                normalized.email = String(value || "").trim().toLowerCase();
                break;
            case "phone":
            case "phonenumber":
            case "mobile":
            case "telephone":
                normalized.phone = normalizeNigerianPhone(value);
                break;
            case "gender":
            case "sex":
                normalized.gender = normalizeGenderLabel(value);
                break;
            case "address":
            case "homeaddress":
                normalized.address = String(value || "").trim();
                break;
            default:
                normalized[key.trim()] = value;
                break;
        }
    }

    return normalized;
}

export function parseTeacherSpreadsheetBuffer(
    buffer: ArrayBuffer
): { teachers: Record<string, any>[]; error?: string } {
    const { rows: rawRows, error } = readFirstWorksheetRows(buffer);
    if (error) {
        return { teachers: [], error };
    }

    const teachers = rawRows
        .map((row) => normalizeImportedTeacherRow(row))
        .filter((t) => t.firstName || t.lastName || t.email);

    if (teachers.length === 0) {
        return {
            teachers: [],
            error: "No recognizable teacher records found in file.",
        };
    }

    return { teachers };
}

export function buildSampleTeachersCsvBlob(): Blob {
    const headers = "firstName,lastName,email,phone,gender,address";
    const sampleRow =
        "Jane,Smith,jane.smith@example.com,08011122233,Female,123 Educators Lane";
    return new Blob([`${headers}\r\n${sampleRow}`], {
        type: "text/csv;charset=utf-8",
    });
}

export function buildSampleTeachersXlsxBlob(): Blob {
    const sampleData = [
        {
            "First Name": "Jane",
            "Last Name": "Smith",
            Email: "jane.smith@example.com",
            Phone: "08011122233",
            Gender: "Female",
            Address: "123 Educators Lane",
        },
        {
            "First Name": "Chuka",
            "Last Name": "Okafor",
            Email: "chuka.okafor@example.com",
            Phone: "08098765432",
            Gender: "Male",
            Address: "45 Crescent Drive",
        },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws["!cols"] = [
        { wch: 14 },
        { wch: 14 },
        { wch: 28 },
        { wch: 16 },
        { wch: 10 },
        { wch: 24 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Teachers Roster");
    const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    return new Blob([out], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
}

