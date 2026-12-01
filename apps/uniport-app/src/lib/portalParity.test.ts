import { describe, expect, it } from "vitest";
import { buildCsvBlob, parseCsvText } from "./csvExport";
import { PORTAL_ENDPOINTS, resolveAbsolutePortalUrl } from "./portalEndpoints";

describe("csvExport helpers", () => {
    it("escapes commas, quotes, and newlines properly and round-trips via parseCsvText", async () => {
        const blob = buildCsvBlob(
            ["Student Name", "Remark"],
            [
                ["Ada, Okafor", 'Said "Excellent" work'],
                ["Chinedu Eze", "Line 1\nLine 2"],
            ]
        );
        const raw = await blob.text();
        const rows = parseCsvText(raw);

        expect(rows).toEqual([
            ["Student Name", "Remark"],
            ["Ada, Okafor", 'Said "Excellent" work'],
            ["Chinedu Eze", "Line 1\nLine 2"],
        ]);
    });
});

describe("portalEndpoints builders", () => {
    it("builds query parameters without empty keys and encodes dynamic IDs", () => {
        expect(PORTAL_ENDPOINTS.PROFILE()).toMatch(/\/api\/portal\/profile$/);
        expect(
            PORTAL_ENDPOINTS.ENOTES({ studentId: "stu_123", subjectId: "" })
        ).toMatch(/\/api\/enotes\?studentId=stu_123$/);
        expect(PORTAL_ENDPOINTS.ENOTE_DOWNLOAD_INLINE("note/a+b")).toMatch(
            /\/api\/enotes\/note%2Fa%2Bb\/download\?inline=1$/
        );
        expect(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "analytics", tab: "cbt" })).toMatch(
            /\/api\/portal\/director\/actions\?view=analytics&tab=cbt$/
        );
    });

    it("resolves relative portal paths to absolute URLs and preserves external HTTPS URLs", () => {
        const external = "https://cdn.example.com/file.pdf";
        expect(resolveAbsolutePortalUrl(external)).toBe(external);
        expect(resolveAbsolutePortalUrl("/api/enotes/1/download")).toMatch(
            /^https?:\/\/.*\/api\/enotes\/1\/download$/
        );
    });
});

