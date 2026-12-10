import * as XLSX from "xlsx";
import {
    normalizeCellScalar,
    normalizeGenderLabel,
    normalizeNigerianPhone,
    readFirstWorksheetRows,
} from "./spreadsheetUtils";

/**
 * Formats a student's name for directory/list tables using middle-name initial(s)
 * (e.g. "Okafor, Chinedu E.") matching Web `apps/web/lib/utils.ts`.
 */
export function formatStudentListName(
    lastName?: string | null,
    firstName?: string | null,
    middleName?: string | null
): string {
    const ln = (lastName || "").trim();
    const fnParts = (firstName || "").trim().split(/\s+/).filter(Boolean);
    const mnParts = (middleName || "").trim().split(/\s+/).filter(Boolean);

    const primaryFirst = fnParts[0] || "";
    const extraMiddle = [...fnParts.slice(1), ...mnParts];
    const middleInitials = extraMiddle
        .map((part) => {
            const clean = part.replace(/\./g, "");
            return clean ? `${clean.charAt(0).toUpperCase()}.` : "";
        })
        .filter(Boolean)
        .join(" ");

    const givenWithInitial = [primaryFirst, middleInitials].filter(Boolean).join(" ");
    if (ln && givenWithInitial) return `${ln}, ${givenWithInitial}`;
    return ln || givenWithInitial || "Student";
}

export function formatStudentFullName(
    lastName?: string | null,
    firstName?: string | null,
    middleName?: string | null
): string {
    const ln = (lastName || "").trim();
    const fn = (firstName || "").trim();
    const mn = (middleName || "").trim();
    const given = [fn, mn].filter(Boolean).join(" ");
    if (ln && given) return `${ln}, ${given}`;
    return ln || given || "Student";
}

export function getStudentDefaultPasswordHint(
    firstName?: string | null,
    lastName?: string | null
): string {
    const firstInitial = (firstName || "s").trim().charAt(0).toLowerCase() || "s";
    const lastClean = (lastName || "student").trim().toLowerCase().replace(/\s+/g, "");
    return `${firstInitial}.${lastClean}`;
}

export function studentStatusBadgeClass(status: string): string {
    switch (status) {
        case "ACTIVE":
            return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800";
        case "GRADUATED":
            return "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800";
        case "EXPELLED":
            return "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800";
        default:
            return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";
    }
}

export function normalizeImportedStudentRow(row: Record<string, any>): Record<string, any> {
    const normalized: Record<string, any> = {};

    for (const [key, val] of Object.entries(row)) {
        if (!key) continue;
        const cleanKey = key.trim().toLowerCase().replace(/[\s_\-]+/g, "");
        const value = normalizeCellScalar(val);

        switch (cleanKey) {
            case "admissionnumber":
            case "admno":
            case "admissionno":
            case "studentid":
                normalized.admissionNumber = String(value || "").trim();
                break;
            case "firstname":
            case "fname":
                normalized.firstName = value;
                break;
            case "lastname":
            case "lname":
            case "surname":
                normalized.lastName = value;
                break;
            case "middlename":
            case "mname":
            case "othername":
            case "othernames":
                normalized.middleName = value;
                break;
            case "gender":
            case "sex":
                normalized.gender = normalizeGenderLabel(value);
                break;
            case "class":
            case "classname":
            case "grade":
            case "classlevel":
                normalized.class = String(value || "").trim();
                break;
            case "classarm":
            case "arm":
            case "armname":
            case "section":
                normalized.classArm = String(value || "").trim();
                break;
            case "parentname":
            case "guardianname":
            case "parent":
            case "guardian":
                normalized.parentName = value;
                break;
            case "parentphone":
            case "guardianphone":
            case "phone":
            case "parentphonenumber":
                normalized.parentPhone = normalizeNigerianPhone(value);
                break;
            case "parentemail":
            case "guardianemail":
            case "email":
                normalized.parentEmail = value;
                break;
            case "address":
            case "studentaddress":
            case "homeaddress":
                normalized.address = value;
                break;
            case "parentaddress":
            case "guardianaddress":
                normalized.parentAddress = value;
                break;
            case "dateofbirth":
            case "dob":
            case "birthdate":
                normalized.dateOfBirth = value;
                break;
            case "enrollmentdate":
            case "admissiondate":
            case "enrolldate":
                normalized.enrollmentDate = value;
                break;
            default:
                normalized[key.trim()] = value;
                break;
        }
    }

    return normalized;
}

export function parseStudentSpreadsheetBuffer(
    buffer: ArrayBuffer
): { students: Record<string, any>[]; error?: string } {
    const { rows: rawRows, error } = readFirstWorksheetRows(buffer);
    if (error) {
        return { students: [], error };
    }

    const students = rawRows
        .map((row) => normalizeImportedStudentRow(row))
        .filter((s) => s.firstName || s.lastName || s.class);

    if (students.length === 0) {
        return {
            students: [],
            error: "No recognizable student records found in file.",
        };
    }

    return { students };
}

export function buildSampleStudentsXlsxBlob(): Blob {
    const sampleData = [
        {
            "First Name": "John",
            "Last Name": "Doe",
            "Middle Name": "Junior",
            Gender: "Male",
            Class: "J.S.S. 1",
            "Class Arm": "Green",
            "Parent Name": "Mr. Doe",
            "Parent Phone": "08012345678",
            "Parent Email": "parent@example.com",
            Address: "123 School Road",
            "Parent Address": "456 Home Street",
            "Date of Birth": "2012-05-15",
            "Enrollment Date": "2026-04-08",
        },
        {
            "First Name": "Jane",
            "Last Name": "Smith",
            "Middle Name": "Ada",
            Gender: "Female",
            Class: "J.S.S. 1",
            "Class Arm": "Gold",
            "Parent Name": "Mrs. Smith",
            "Parent Phone": "08098765432",
            "Parent Email": "smith.guardian@example.com",
            Address: "14 Palm Avenue",
            "Parent Address": "14 Palm Avenue",
            "Date of Birth": "2012-09-22",
            "Enrollment Date": "2026-04-08",
        },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    worksheet["!cols"] = [
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 10 },
        { wch: 12 },
        { wch: 12 },
        { wch: 18 },
        { wch: 16 },
        { wch: 28 },
        { wch: 24 },
        { wch: 24 },
        { wch: 14 },
        { wch: 16 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Student Roster");
    const out = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    return new Blob([out], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
}

export function buildSampleStudentsCsvBlob(): Blob {
    const headers =
        "firstName,lastName,middleName,gender,class,classArm,parentName,parentPhone,parentEmail,address,parentAddress,dateOfBirth,enrollmentDate";
    const sampleRow =
        "John,Doe,Junior,Male,J.S.S. 1,Green,Mr. Doe,08012345678,parent@example.com,123 School Road,456 Home Street,2012-05-15,2026-04-08";
    return new Blob([`${headers}\r\n${sampleRow}`], {
        type: "text/csv;charset=utf-8",
    });
}

export async function compressPassportPhotoFile(file: File): Promise<string> {
    const MAX_BYTES = 2 * 1024 * 1024;
    if (!file.type.startsWith("image/")) {
        throw new Error("Only JPG, PNG, or WEBP image files are accepted.");
    }
    if (file.size > MAX_BYTES) {
        throw new Error("Image exceeds the 2 MB file size limit.");
    }

    return new Promise((resolve, reject) => {
        const img = new window.Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
            try {
                const MAX_DIM = 800;
                let { width, height } = img;
                if (width > MAX_DIM || height > MAX_DIM) {
                    if (width > height) {
                        height = Math.round((height * MAX_DIM) / width);
                        width = MAX_DIM;
                    } else {
                        width = Math.round((width * MAX_DIM) / height);
                        height = MAX_DIM;
                    }
                }
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                canvas.getContext("2d")?.drawImage(img, 0, 0, width, height);
                const compressed = canvas.toDataURL("image/jpeg", 0.78);
                URL.revokeObjectURL(objectUrl);
                resolve(compressed);
            } catch (err) {
                URL.revokeObjectURL(objectUrl);
                reject(err);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Could not process selected image file."));
        };
        img.src = objectUrl;
    });
}

