import * as XLSX from "xlsx";

/** Normalizes 10-digit Nigerian mobile numbers missing their leading zero. */
export function normalizeNigerianPhone(raw: unknown): string {
    let phone = String(raw || "").trim();
    if (/^[789][01]\d{8}$/.test(phone)) {
        phone = `0${phone}`;
    }
    return phone;
}

/** Normalizes shorthand gender labels ("M", "boy", "F", "girl") into canonical "Male"/"Female". */
export function normalizeGenderLabel(raw: unknown): string {
    const g = String(raw || "").trim();
    if (/^(m|male|boy)$/i.test(g)) return "Male";
    if (/^(f|female|girl)$/i.test(g)) return "Female";
    return g;
}

/** Extracts normalized key-trimmed rows from the first sheet of a CSV/XLS/XLSX ArrayBuffer. */
export function readFirstWorksheetRows(buffer: ArrayBuffer): {
    rows: Record<string, any>[];
    error?: string;
} {
    const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName || !workbook.Sheets[firstSheetName]) {
        return {
            rows: [],
            error: "Spreadsheet contains no sheets or readable data.",
        };
    }

    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
        defval: "",
        raw: true,
    });

    if (rawRows.length === 0) {
        return {
            rows: [],
            error: "Spreadsheet file is empty or missing data rows.",
        };
    }

    return { rows: rawRows };
}

export function normalizeCellScalar(val: unknown): any {
    if (typeof val === "string") return val.trim();
    if (val instanceof Date) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, "0");
        const d = String(val.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }
    return val;
}

