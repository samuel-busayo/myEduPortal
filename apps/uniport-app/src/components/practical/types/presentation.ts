// ── Presentation / Slides Data Model (v2) ────────────────────────────────────

export interface SlideDocument {
  version: 2;
  slides: Slide[];
  master: SlideMaster;
  meta: { createdAt: string; updatedAt: string };
}

export type SlideLayout =
  | "title"
  | "titleContent"
  | "twoContent"
  | "twoColumn"
  | "sectionHeader"
  | "blank"
  | "titleOnly"
  | "imageText";

export interface Slide {
  id: string;
  layout: SlideLayout;
  elements: SlideElement[];
  notes: string;
  transition?: string; // e.g. "none" | "fade" | "slide" | "zoom"
}

export interface SlideElement {
  id: string;
  type: "text" | "image" | "shape" | "table";
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  content: string;       // rich text for text, URL for image, serialised for table
  style: SlideElementStyle;
}

export interface SlideElementStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  bgColor?: string;
  align?: "left" | "center" | "right";
  bullets?: "none" | "disc" | "decimal";
  borderRadius?: number;
}

export interface SlideMaster {
  bgColor: string;
  titleColor: string;
  fontFamily: string;
  footer?: string;
  slideNumbers: boolean;
}

// ── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_MASTER: SlideMaster = {
  bgColor: "#ffffff",
  titleColor: "#1e293b",
  fontFamily: "Calibri",
  slideNumbers: true,
};

export const DEFAULT_SLIDE: Slide = {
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
};

export function createEmptySlideDocument(): SlideDocument {
  return {
    version: 2,
    slides: [{ ...DEFAULT_SLIDE, elements: DEFAULT_SLIDE.elements.map(e => ({ ...e })) }],
    master: { ...DEFAULT_MASTER },
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

// ── Themes ───────────────────────────────────────────────────────────────────

export const SLIDE_THEMES = [
  { name: "Clean White", bg: "#ffffff", t: "#1e293b" },
  { name: "Midnight", bg: "#0f172a", t: "#f8fafc" },
  { name: "Corporate Blue", bg: "#1e3a8a", t: "#ffffff" },
  { name: "Emerald Forest", bg: "#064e3b", t: "#ecfdf5" },
  { name: "Royal Purple", bg: "#4c1d95", t: "#faf5ff" },
  { name: "Crimson Red", bg: "#881337", t: "#fff1f2" },
  { name: "Sunset Amber", bg: "#7c2d12", t: "#fffbeb" },
] as const;
