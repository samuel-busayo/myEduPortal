// ── Data Migration: v1 → v2 ──────────────────────────────────────────────────
// Ensures old submissions and in-progress work still load correctly.

import type { SpreadsheetDocument } from "../types/spreadsheet";
import type { SlideDocument, Slide } from "../types/presentation";
import { DEFAULT_MASTER } from "../types/presentation";

// ── Spreadsheet Migration ────────────────────────────────────────────────────

/**
 * Detect and migrate legacy spreadsheet data.
 *
 * v1 format: flat Record<string, string> e.g. { "A1": "hello", "B2": "=SUM(A1:A5)" }
 * v2 format: SpreadsheetDocument with version field, sheets array, and CellData objects
 */
export function migrateSpreadsheet(raw: string): SpreadsheetDocument {
  if (!raw || !raw.trim()) {
    return createEmptySpreadsheetDoc();
  }

  try {
    const parsed = JSON.parse(raw);

    // Already v2?
    if (parsed && typeof parsed === "object" && parsed.version === 2 && Array.isArray(parsed.sheets)) {
      return parsed as SpreadsheetDocument;
    }

    // v1: flat Record<string, string>
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && !parsed.__multiTool) {
      const cells: Record<string, { v: string }> = {};
      for (const [key, val] of Object.entries(parsed)) {
        if (/^[A-Z]{1,3}\d+$/.test(key) && typeof val === "string") {
          cells[key] = { v: val };
        }
      }

      return {
        version: 2,
        sheets: [{ id: "sheet-1", name: "Sheet 1", cells }],
        activeSheet: 0,
        meta: {
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      };
    }
  } catch {
    // Corrupted data — return empty
  }

  return createEmptySpreadsheetDoc();
}

function createEmptySpreadsheetDoc(): SpreadsheetDocument {
  return {
    version: 2,
    sheets: [{ id: "sheet-1", name: "Sheet 1", cells: {} }],
    activeSheet: 0,
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Serialise a SpreadsheetDocument to JSON string for storage.
 */
export function serializeSpreadsheet(doc: SpreadsheetDocument): string {
  return JSON.stringify({
    ...doc,
    meta: { ...doc.meta, updatedAt: new Date().toISOString() },
  });
}

// ── Presentation Migration ───────────────────────────────────────────────────

/**
 * v1 format: Slide[] = [{ id, title, content, bgColor, titleColor }]
 * v2 format: SlideDocument with version, master, elements-based slides
 */

interface V1Slide {
  id: string;
  title: string;
  content: string;
  bgColor: string;
  titleColor: string;
  notes?: string;
  layout?: string;
}

export function migratePresentation(raw: string): SlideDocument {
  if (!raw || !raw.trim()) {
    return createEmptyPresentationDoc();
  }

  try {
    const parsed = JSON.parse(raw);

    // Already v2?
    if (parsed && typeof parsed === "object" && parsed.version === 2 && Array.isArray(parsed.slides)) {
      return parsed as SlideDocument;
    }

    // v1: plain Slide[] array
    if (Array.isArray(parsed) && parsed.length > 0) {
      const v1Slides = parsed as V1Slide[];
      const master = {
        bgColor: v1Slides[0]?.bgColor || "#ffffff",
        titleColor: v1Slides[0]?.titleColor || "#1e293b",
        fontFamily: "Calibri",
        slideNumbers: true,
      };

      const slides: Slide[] = v1Slides.map((s) => ({
        id: s.id,
        layout: "titleContent" as const,
        elements: [
          {
            id: `${s.id}-title`,
            type: "text" as const,
            x: 48,
            y: 32,
            width: 624,
            height: 48,
            zIndex: 1,
            content: s.title || "Untitled Slide",
            style: { fontSize: 32, bold: true, color: s.titleColor || master.titleColor },
          },
          {
            id: `${s.id}-body`,
            type: "text" as const,
            x: 48,
            y: 112,
            width: 624,
            height: 240,
            zIndex: 0,
            content: s.content || "",
            style: { fontSize: 18, color: (s.titleColor || master.titleColor) + "dd" },
          },
        ],
        notes: s.notes || "",
      }));

      return {
        version: 2,
        slides,
        master,
        meta: {
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      };
    }
  } catch {
    // Corrupted data — return empty
  }

  return createEmptyPresentationDoc();
}

function createEmptyPresentationDoc(): SlideDocument {
  return {
    version: 2,
    slides: [
      {
        id: "slide-1",
        layout: "titleContent",
        elements: [
          {
            id: "el-title-1",
            type: "text",
            x: 48,
            y: 32,
            width: 624,
            height: 48,
            zIndex: 1,
            content: "Click to add title",
            style: { fontSize: 32, bold: true, color: "#1e293b" },
          },
          {
            id: "el-body-1",
            type: "text",
            x: 48,
            y: 112,
            width: 624,
            height: 240,
            zIndex: 0,
            content: "Click to add content\n• Point 1\n• Point 2",
            style: { fontSize: 18, color: "#475569" },
          },
        ],
        notes: "",
      },
    ],
    master: { ...DEFAULT_MASTER },
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function serializePresentation(doc: SlideDocument): string {
  return JSON.stringify({
    ...doc,
    meta: { ...doc.meta, updatedAt: new Date().toISOString() },
  });
}
