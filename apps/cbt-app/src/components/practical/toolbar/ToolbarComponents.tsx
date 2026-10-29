import React from "react";

// ── Shared Toolbar Components ────────────────────────────────────────────────

/** Small icon button for toolbars */
export function ToolBtn({
  icon: Icon,
  label,
  onClick,
  active,
  disabled,
  small,
}: {
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center rounded transition-all select-none
        ${small ? "h-6 w-6" : "h-7 w-7"}
        ${active ? "bg-primary/10 text-primary border border-primary/20" : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"}
        ${disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <Icon className={small ? "h-3 w-3" : "h-3.5 w-3.5"} />
    </button>
  );
}

/** Vertical separator line */
export function ToolSep() {
  return <div className="h-5 w-px bg-slate-200 mx-1 shrink-0" />;
}

/** Font size stepper with inline input */
export function FontSizeCtrl({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center border border-slate-200 rounded overflow-hidden bg-white">
      <button
        type="button"
        onClick={() => onChange(Math.max(6, value - 1))}
        className="h-7 w-5 flex items-center justify-center hover:bg-slate-100 text-slate-500"
      >
        <span className="text-xs font-bold">−</span>
      </button>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(Math.max(6, Math.min(72, Number(e.target.value))))}
        className="w-8 text-center text-xs font-bold text-slate-700 border-none outline-none py-0"
        min={6}
        max={72}
      />
      <button
        type="button"
        onClick={() => onChange(Math.min(72, value + 1))}
        className="h-7 w-5 flex items-center justify-center hover:bg-slate-100 text-slate-500"
      >
        <span className="text-xs font-bold">+</span>
      </button>
    </div>
  );
}

/** Grid-based color picker dropdown */
export function ColorPicker({
  colors,
  onSelect,
  icon: Icon,
  label,
  columns = 5,
  heading = "Color Palette",
}: {
  colors: string[];
  onSelect: (color: string) => void;
  icon: React.ElementType | (() => React.ReactElement);
  label: string;
  columns?: number;
  heading?: string;
}) {
  return (
    <div className="relative group">
      <button
        type="button"
        title={label}
        className="h-7 flex items-center gap-0.5 px-2 border border-slate-200 rounded text-slate-700 hover:bg-slate-50 text-xs font-bold"
      >
        <Icon className="h-3 w-3" />
        <svg className="h-2 w-2" viewBox="0 0 10 6" fill="currentColor">
          <path d="M0 0l5 6 5-6z" />
        </svg>
      </button>
      <div className="absolute top-full left-0 mt-1 hidden group-hover:block z-50 bg-white shadow-xl border border-slate-200 rounded-xl p-2.5 min-w-[120px]">
        <p className="text-[9px] font-black text-slate-400 mb-1.5 uppercase">{heading}</p>
        <div className={`grid gap-1.5`} style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onSelect(c)}
              className="h-5 w-5 rounded border border-slate-200 hover:scale-125 transition-transform"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Common palettes ──────────────────────────────────────────────────────────

export const TEXT_COLORS = [
  "#000000", "#1e293b", "#dc2626", "#ea580c", "#ca8a04",
  "#16a34a", "#0891b2", "#2563eb", "#7c3aed", "#db2777",
];

export const HIGHLIGHT_COLORS = [
  "#fef9c3", "#dcfce7", "#dbeafe", "#f3e8ff",
  "#fce7f3", "#ffedd5", "#e0f2fe", "#f1f5f9",
];

export const CELL_BG_COLORS = [
  "#ffffff", "#f1f5f9", "#fef9c3", "#dcfce7", "#dbeafe",
  "#f3e8ff", "#fce7f3", "#ffedd5", "#e0f2fe", "#fee2e2",
];

export const FONTS = [
  "Calibri", "Times New Roman", "Arial", "Georgia",
  "Courier New", "Verdana", "Trebuchet MS",
];
