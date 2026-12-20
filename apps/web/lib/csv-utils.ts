export function escapeCsvCell(val: unknown): string {
    const str =
        val === null || val === undefined
            ? ""
            : val instanceof Date
              ? val.toISOString()
              : typeof val === "object"
                ? JSON.stringify(val)
                : String(val);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(
    columns: Array<{ key: string; label: string }>,
    rows: Array<Record<string, unknown>>
): string {
    const header = columns.map((c) => escapeCsvCell(c.label)).join(",");
    const body = rows.map((row) =>
        columns.map((c) => escapeCsvCell(row[c.key])).join(",")
    );
    return [header, ...body].join("\r\n");
}

