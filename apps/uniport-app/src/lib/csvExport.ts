import type { DocumentViewerItem } from "../components/InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../components/RichFilePreviewCanvas";

function escapeCsvCell(value: unknown): string {
    const str = String(value ?? "");
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

/**
 * Generates an RFC 4180 CSV Blob from headers and rows.
 */
export function buildCsvBlob(headers: string[], rows: Array<Array<unknown>>): Blob {
    const lines = [
        headers.map(escapeCsvCell).join(","),
        ...rows.map((row) => row.map(escapeCsvCell).join(",")),
    ];
    return new Blob([`\uFEFF${lines.join("\r\n")}`], {
        type: "text/csv;charset=utf-8",
    });
}

/**
 * Parses CSV text cleanly (handling quoted fields and CRLF/LF newlines) into array of string rows.
 */
export function parseCsvText(raw: string): string[][] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let cell = "";
    let inQuotes = false;

    const clean = raw.replace(/^\uFEFF/, "");
    for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        const next = clean[i + 1];

        if (inQuotes) {
            if (ch === '"' && next === '"') {
                cell += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                cell += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ",") {
            currentRow.push(cell.trim());
            cell = "";
        } else if (ch === "\r" && next === "\n") {
            currentRow.push(cell.trim());
            if (currentRow.some((c) => c !== "")) rows.push(currentRow);
            currentRow = [];
            cell = "";
            i++;
        } else if (ch === "\n" || ch === "\r") {
            currentRow.push(cell.trim());
            if (currentRow.some((c) => c !== "")) rows.push(currentRow);
            currentRow = [];
            cell = "";
        } else {
            cell += ch;
        }
    }

    currentRow.push(cell.trim());
    if (currentRow.some((c) => c !== "")) rows.push(currentRow);
    return rows;
}

/**
 * Arms device auto-download and prepares viewer descriptor + fetch callback for an in-memory Blob.
 */
export function prepareBlobDownload(params: {
    blob: Blob;
    title: string;
    subtitle?: string;
    filename: string;
    mimeType: string;
}): { doc: DocumentViewerItem; fetchFn: () => Promise<Blob> } {
    armNextPreviewAutoSave();
    return {
        doc: {
            title: params.title,
            subtitle: params.subtitle || "Device Download",
            filename: params.filename,
            mimeType: params.mimeType,
        },
        fetchFn: async () => params.blob,
    };
}
