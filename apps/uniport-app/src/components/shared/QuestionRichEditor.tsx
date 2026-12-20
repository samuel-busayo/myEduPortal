import { useEffect, useState, type ReactNode } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import {
    EditorContent,
    NodeViewWrapper,
    ReactNodeViewRenderer,
    useEditor,
    type NodeViewProps,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
    Bold,
    Eraser,
    Grid3X3,
    Image as ImageIcon,
    Italic,
    Link as LinkIcon,
    List,
    ListOrdered,
    Omega,
    Sigma,
    Strikethrough,
    Subscript as SubIcon,
    Superscript as SuperIcon,
    Table as TableIcon,
    Underline as UnderlineIcon,
    X,
} from "lucide-react";

const SYMBOL_CATEGORIES = [
    {
        name: "Math",
        symbols: [
            "±", "÷", "×", "√", "≠", "≈", "≤", "≥", "≡", "∞", "π", "°", "‰",
            "¾", "½", "¼", "∑", "∏", "∫", "∂", "∇", "∆", "µ", "Ω", "⊕", "⊗",
            "∅", "∈", "∉", "λ", "θ", "σ", "φ", "ψ", "ω",
        ],
    },
    {
        name: "Arrows",
        symbols: ["←", "↑", "→", "↓", "↔", "↕", "⇒", "⇔"],
    },
    {
        name: "General",
        symbols: [
            "©", "®", "™", "§", "¶", "†", "‡", "•", "…", "′", "″", "‣",
            "α", "β", "γ", "δ", "ε", "ζ", "η", "θ", "ι", "κ", "λ", "μ",
            "ν", "ξ", "ο", "π", "ρ", "σ", "τ", "υ", "φ", "χ", "ψ", "ω",
            "Α", "Β", "Γ", "Δ", "Ε", "Ζ", "Η", "Θ", "Ι", "Κ", "Λ", "Μ",
            "Ν", "Ξ", "Ο", "Π", "Ρ", "Σ", "Τ", "Υ", "Φ", "Χ", "Ψ", "Ω",
        ],
    },
    {
        name: "Currency",
        symbols: ["$", "€", "£", "¥", "₦", "¢", "¤", "ƒ"],
    },
];

const QUICK_SYMBOLS = ["±", "≠", "≤", "≥", "≈", "×", "÷", "∞", "π", "α", "β", "θ", "λ", "∆", "→"];

const EQUATION_TEMPLATES = [
    { label: "Fraction", latex: "\\frac{num}{den}", icon: "a/b" },
    { label: "Fraction (Full Power)", latex: "\\frac{a^{n}}{b^{m}}", icon: "aⁿ/bⁿ" },
    { label: "Fraction (Num Power)", latex: "\\frac{a^{n}}{b}", icon: "aⁿ/b" },
    { label: "Fraction (Den Power)", latex: "\\frac{a}{b^{n}}", icon: "a/bⁿ" },
    { label: "Square Root", latex: "\\sqrt{x}", icon: "√x" },
    { label: "N-th Root", latex: "\\sqrt[n]{x}", icon: "ⁿ√x" },
    { label: "Power", latex: "^{y}", icon: "xⁿ" },
    { label: "Subscript", latex: "_{y}", icon: "xₙ" },
    { label: "Brackets", latex: "\\left( x \\right)", icon: "(x)" },
    { label: "Integral", latex: "\\int_{a}^{b}", icon: "∫" },
    { label: "Summation", latex: "\\sum_{i=1}^{n}", icon: "∑" },
    { label: "Product", latex: "\\prod_{i=1}^{n}", icon: "∏" },
    { label: "Matrix (2x2)", latex: "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}", icon: "[2x2]" },
    { label: "Matrix (3x3)", latex: "\\begin{pmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{pmatrix}", icon: "[3x3]" },
    { label: "Vector (Row)", latex: "\\begin{pmatrix} a & b & c \\end{pmatrix}", icon: "[1x3]" },
    { label: "Vector (Col)", latex: "\\begin{pmatrix} a \\\\ b \\\\ c \\end{pmatrix}", icon: "[3x1]" },
    { label: "Square Matrix", latex: "\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}", icon: "[[M]]" },
    { label: "Log", latex: "\\log_{b} x", icon: "log" },
    { label: "Trig", latex: "\\sin\\theta", icon: "sin" },
    { label: "Vector", latex: "\\vec{v}", icon: "→v" },
    { label: "Overline", latex: "\\overline{x}", icon: "x̅" },
];

function FormulaChipView({ node }: NodeViewProps) {
    const latex = String(node.attrs?.value || "");
    const html = latex
        ? katex.renderToString(latex, { throwOnError: false, displayMode: false })
        : "";
    return (
        <NodeViewWrapper
            as="span"
            className="ql-formula inline-block px-1.5 py-0.5 mx-0.5 rounded bg-indigo-50/80 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800 align-middle"
            data-value={latex}
        >
            <span dangerouslySetInnerHTML={{ __html: html || latex }} />
        </NodeViewWrapper>
    );
}

/**
 * Emits `<span class="ql-formula" data-value="...">` matching Web Quill & UniPort RichContent.
 */
const FormulaNode = Node.create({
    name: "formula",
    group: "inline",
    inline: true,
    atom: true,

    addAttributes() {
        return {
            value: {
                default: "",
                parseHTML: (el) => el.getAttribute("data-value") || "",
                renderHTML: (attrs) => ({
                    "data-value": attrs.value,
                    class: "ql-formula",
                }),
            },
        };
    },

    parseHTML() {
        return [{ tag: "span.ql-formula" }];
    },

    renderHTML({ HTMLAttributes }) {
        return ["span", mergeAttributes(HTMLAttributes), ""];
    },

    addNodeView() {
        return ReactNodeViewRenderer(FormulaChipView);
    },
});

const EDITOR_CSS_ID = "uniport-question-rich-editor-css";
const EDITOR_CSS = `
.uniport-qre .ProseMirror {
    outline: none;
    line-height: 1.55;
    overflow-wrap: anywhere;
}
.uniport-qre .ProseMirror p { margin: 0 0 0.35em; }
.uniport-qre .ProseMirror p:last-child { margin-bottom: 0; }
.uniport-qre .ProseMirror p.is-editor-empty:first-child::before {
    color: #94a3b8;
    content: attr(data-placeholder);
    float: left;
    pointer-events: none;
    height: 0;
}
.uniport-qre .ProseMirror ul { list-style: disc; padding-left: 1.35em; }
.uniport-qre .ProseMirror ol { list-style: decimal; padding-left: 1.35em; }
.uniport-qre .ProseMirror table { width: 100%; border-collapse: collapse; margin: 8px 0; }
.uniport-qre .ProseMirror td, .uniport-qre .ProseMirror th {
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    min-width: 24px;
    vertical-align: top;
}
.uniport-qre .ProseMirror img { max-width: 100%; height: auto; border-radius: 6px; margin: 4px 0; }
.uniport-qre .ProseMirror a { color: #2563eb; text-decoration: underline; }
`;

interface QuestionRichEditorProps {
    value: string;
    onChange: (html: string) => void;
    placeholder?: string;
    compact?: boolean;
    onErrorToast?: (msg: string) => void;
    onUploadImage?: (file: File) => Promise<string | null>;
}

export function QuestionRichEditor({
    value,
    onChange,
    placeholder = "Type question or answer content...",
    compact = false,
    onErrorToast,
    onUploadImage,
}: QuestionRichEditorProps) {
    const [symbolOpen, setSymbolOpen] = useState(false);
    const [equationOpen, setEquationOpen] = useState(false);
    const [tableOpen, setTableOpen] = useState(false);
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState("");
    const [equationLatex, setEquationLatex] = useState("");
    const [hoveredCells, setHoveredCells] = useState({ r: 0, c: 0 });

    useEffect(() => {
        if (typeof document !== "undefined" && !document.getElementById(EDITOR_CSS_ID)) {
            const style = document.createElement("style");
            style.id = EDITOR_CSS_ID;
            style.textContent = EDITOR_CSS;
            document.head.appendChild(style);
        }
    }, []);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({}),
            Underline,
            Subscript,
            Superscript,
            Link.configure({ openOnClick: false, HTMLAttributes: { rel: "noopener noreferrer" } }),
            Image.configure({ allowBase64: true }),
            Placeholder.configure({ placeholder }),
            Table.configure({ resizable: false }),
            TableRow,
            TableHeader,
            TableCell,
            FormulaNode,
        ],
        content: value || "",
        onUpdate: ({ editor: ed }) => {
            onChange(ed.getHTML());
        },
    });

    useEffect(() => {
        if (!editor) return;
        const incoming = value || "";
        if (editor.getHTML() !== incoming && !editor.isFocused) {
            editor.commands.setContent(incoming);
        }
    }, [editor, value]);

    const handlePickImage = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/png,image/jpeg,image/jpg,image/webp";
        input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) return;
            if (file.size > 10 * 1024 * 1024) {
                onErrorToast?.("Image too large. Maximum size is 10MB.");
                return;
            }
            if (onUploadImage) {
                try {
                    const uploadedUrl = await onUploadImage(file);
                    if (uploadedUrl && editor) {
                        editor.chain().focus().setImage({ src: uploadedUrl }).run();
                        return;
                    }
                } catch {
                    // Fallback cleanly below if offline
                }
            }
            if (file.size > 2 * 1024 * 1024) {
                onErrorToast?.("Offline diagram embeds must be under 2MB. Connect online for automatic compression.");
                return;
            }
            const reader = new FileReader();
            reader.onload = (ev) => {
                const base64 = ev.target?.result;
                if (typeof base64 === "string" && editor) {
                    editor.chain().focus().setImage({ src: base64 }).run();
                }
            };
            reader.readAsDataURL(file);
        };
        input.click();
    };

    const insertSymbol = (sym: string) => {
        if (!editor) return;
        editor.chain().focus().insertContent(sym).run();
        setSymbolOpen(false);
    };

    const insertEquation = () => {
        const trimmed = equationLatex.trim();
        if (!editor || !trimmed) return;
        editor
            .chain()
            .focus()
            .insertContent({ type: "formula", attrs: { value: trimmed } })
            .run();
        setEquationLatex("");
        setEquationOpen(false);
    };

    const insertTable = (rows: number, cols: number) => {
        if (!editor) return;
        editor.chain().focus().insertTable({ rows, cols, withHeaderRow: false }).run();
        setTableOpen(false);
    };

    const applyLink = () => {
        if (!editor) return;
        const trimmed = linkUrl.trim();
        if (!trimmed) {
            editor.chain().focus().unsetLink().run();
        } else {
            editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
        }
        setLinkUrl("");
        setLinkOpen(false);
    };

    const ToolBtn = ({
        active = false,
        title,
        onClick,
        children,
    }: {
        active?: boolean;
        title: string;
        onClick: () => void;
        children: ReactNode;
    }) => (
        <button
            type="button"
            title={title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
            className={`h-7 w-7 rounded-md flex items-center justify-center transition ${
                active
                    ? "bg-primary text-white shadow-xs"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            }`}
        >
            {children}
        </button>
    );

    const renderedPreviewHtml = equationLatex.trim()
        ? katex.renderToString(equationLatex, { throwOnError: false, displayMode: true })
        : "";

    return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden text-xs">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900">
                <ToolBtn
                    title="Bold"
                    active={editor?.isActive("bold")}
                    onClick={() => editor?.chain().focus().toggleBold().run()}
                >
                    <Bold className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn
                    title="Italic"
                    active={editor?.isActive("italic")}
                    onClick={() => editor?.chain().focus().toggleItalic().run()}
                >
                    <Italic className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn
                    title="Underline"
                    active={editor?.isActive("underline")}
                    onClick={() => editor?.chain().focus().toggleUnderline().run()}
                >
                    <UnderlineIcon className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn
                    title="Strikethrough"
                    active={editor?.isActive("strike")}
                    onClick={() => editor?.chain().focus().toggleStrike().run()}
                >
                    <Strikethrough className="w-3.5 h-3.5" />
                </ToolBtn>

                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />

                <ToolBtn
                    title="Subscript"
                    active={editor?.isActive("subscript")}
                    onClick={() => editor?.chain().focus().toggleSubscript().run()}
                >
                    <SubIcon className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn
                    title="Superscript"
                    active={editor?.isActive("superscript")}
                    onClick={() => editor?.chain().focus().toggleSuperscript().run()}
                >
                    <SuperIcon className="w-3.5 h-3.5" />
                </ToolBtn>

                {!compact && (
                    <>
                        <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />
                        <ToolBtn
                            title="Numbered List"
                            active={editor?.isActive("orderedList")}
                            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                        >
                            <ListOrdered className="w-3.5 h-3.5" />
                        </ToolBtn>
                        <ToolBtn
                            title="Bullet List"
                            active={editor?.isActive("bulletList")}
                            onClick={() => editor?.chain().focus().toggleBulletList().run()}
                        >
                            <List className="w-3.5 h-3.5" />
                        </ToolBtn>
                    </>
                )}

                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />

                <ToolBtn
                    title="Insert Link"
                    active={editor?.isActive("link")}
                    onClick={() => {
                        const existing = editor?.getAttributes("link")?.href || "";
                        setLinkUrl(existing);
                        setLinkOpen(true);
                    }}
                >
                    <LinkIcon className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn title="Insert Image (Max 2MB)" onClick={handlePickImage}>
                    <ImageIcon className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn
                    title="Insert Table"
                    onClick={() => {
                        setHoveredCells({ r: 0, c: 0 });
                        setTableOpen(true);
                    }}
                >
                    <TableIcon className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn
                    title="Equation Workspace (LaTeX / KaTeX)"
                    onClick={() => {
                        setEquationLatex("");
                        setEquationOpen(true);
                    }}
                >
                    <Sigma className="w-3.5 h-3.5 text-primary" />
                </ToolBtn>
                <ToolBtn title="Insert Special Symbol" onClick={() => setSymbolOpen(true)}>
                    <Omega className="w-3.5 h-3.5" />
                </ToolBtn>
                <ToolBtn
                    title="Clear Formatting"
                    onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
                >
                    <Eraser className="w-3.5 h-3.5" />
                </ToolBtn>
            </div>

            {/* Editor Surface */}
            <div
                className={`uniport-qre px-3 py-2 text-slate-900 dark:text-slate-100 ${
                    compact ? "min-h-[58px]" : "min-h-[115px]"
                }`}
            >
                <EditorContent editor={editor} />
            </div>

            {/* Link Modal */}
            {linkOpen && (
                <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 space-y-3 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h4 className="font-black text-slate-900 dark:text-slate-100">Insert Link</h4>
                            <button type="button" onClick={() => setLinkOpen(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <input
                            type="url"
                            value={linkUrl}
                            onChange={(e) => setLinkUrl(e.target.value)}
                            placeholder="https://example.com"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    editor?.chain().focus().unsetLink().run();
                                    setLinkOpen(false);
                                }}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Remove Link
                            </button>
                            <button
                                type="button"
                                onClick={applyLink}
                                className="px-3.5 py-1.5 rounded-lg bg-primary text-white font-bold"
                            >
                                Apply
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Table Grid Picker Modal */}
            {tableOpen && (
                <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-xs w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 space-y-3 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h4 className="font-black text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                                <Grid3X3 className="w-4 h-4 text-primary" />
                                {hoveredCells.r > 0
                                    ? `${hoveredCells.r} × ${hoveredCells.c} Table`
                                    : "Insert Table"}
                            </h4>
                            <button type="button" onClick={() => setTableOpen(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div
                            className="grid grid-cols-10 gap-0.5 p-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg mx-auto w-fit cursor-pointer"
                            onMouseLeave={() => setHoveredCells({ r: 0, c: 0 })}
                        >
                            {Array.from({ length: 10 }).map((_, r) =>
                                Array.from({ length: 10 }).map((__, c) => {
                                    const row = r + 1;
                                    const col = c + 1;
                                    const active = row <= hoveredCells.r && col <= hoveredCells.c;
                                    return (
                                        <div
                                            key={`${r}-${c}`}
                                            onMouseEnter={() => setHoveredCells({ r: row, c: col })}
                                            onClick={() => insertTable(row, col)}
                                            className={`w-5 h-5 border transition ${
                                                active
                                                    ? "bg-primary/25 border-primary"
                                                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                                            }`}
                                        />
                                    );
                                })
                            )}
                        </div>
                        <p className="text-[11px] text-center text-slate-400">
                            Hover to select grid size, click to insert.
                        </p>
                    </div>
                </div>
            )}

            {/* Special Symbols Modal */}
            {symbolOpen && (
                <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 space-y-3 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                Insert Symbol
                            </h4>
                            <button type="button" onClick={() => setSymbolOpen(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="max-h-72 overflow-y-auto space-y-4 pr-1">
                            {SYMBOL_CATEGORIES.map((cat) => (
                                <div key={cat.name} className="space-y-1.5">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                                        {cat.name}
                                    </p>
                                    <div className="grid grid-cols-8 gap-1">
                                        {cat.symbols.map((sym) => (
                                            <button
                                                key={`${cat.name}-${sym}`}
                                                type="button"
                                                onClick={() => insertSymbol(sym)}
                                                className="h-9 rounded-lg text-base font-semibold text-slate-700 dark:text-slate-200 hover:bg-primary/10 hover:text-primary border border-transparent hover:border-primary/20 transition"
                                            >
                                                {sym}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Equation Workspace Modal */}
            {equationOpen && (
                <div className="fixed inset-0 z-[70] bg-slate-950/65 flex items-center justify-center p-4">
                    <div className="max-w-2xl w-full max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl">
                        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                    Equation Workspace (KaTeX)
                                </h4>
                                <p className="text-[11px] text-slate-500">
                                    Combine formula structures and Greek/math symbols with live preview.
                                </p>
                            </div>
                            <button type="button" onClick={() => setEquationOpen(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4 flex-1">
                            <div className="space-y-1.5">
                                <span className="text-[10px] font-black uppercase text-slate-400">
                                    Quick Symbols
                                </span>
                                <div className="flex flex-wrap gap-1 p-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                    {QUICK_SYMBOLS.map((sym) => (
                                        <button
                                            key={sym}
                                            type="button"
                                            onClick={() => setEquationLatex((p) => p + sym)}
                                            className="h-8 w-8 rounded-lg font-bold text-base hover:bg-white dark:hover:bg-slate-800 hover:text-primary transition"
                                        >
                                            {sym}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-[10px] font-black uppercase text-slate-400">
                                    Formula Structures
                                </span>
                                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                                    {EQUATION_TEMPLATES.map((tpl) => (
                                        <button
                                            key={tpl.label}
                                            type="button"
                                            title={tpl.label}
                                            onClick={() => setEquationLatex((p) => p + tpl.latex)}
                                            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-primary hover:text-primary font-black text-[11px] transition"
                                        >
                                            {tpl.icon}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-[10px] font-black uppercase text-slate-400">
                                    LaTeX Expression
                                </span>
                                <textarea
                                    rows={3}
                                    value={equationLatex}
                                    onChange={(e) => setEquationLatex(e.target.value)}
                                    placeholder="e.g. \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}"
                                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-[10px] font-black uppercase text-slate-400">
                                    Live Preview
                                </span>
                                <div className="min-h-[82px] p-4 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 flex items-center justify-center overflow-x-auto text-base text-slate-900 dark:text-slate-100">
                                    {renderedPreviewHtml ? (
                                        <div dangerouslySetInnerHTML={{ __html: renderedPreviewHtml }} />
                                    ) : (
                                        <span className="text-slate-400 italic text-xs">
                                            Your equation renders here as you type...
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-950">
                            <button
                                type="button"
                                onClick={() => setEquationOpen(false)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={!equationLatex.trim()}
                                onClick={insertEquation}
                                className="px-4 py-2 rounded-xl bg-primary text-white font-bold disabled:opacity-50"
                            >
                                Insert Equation
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

