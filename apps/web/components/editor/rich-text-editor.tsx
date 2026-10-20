import dynamic from "next/dynamic";
import React, { useMemo, useState, useRef, useEffect } from "react";
import "react-quill-new/dist/quill.snow.css";
import "katex/dist/katex.min.css";
import katex from "katex";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { 
    Sigma, 
    Bold, 
    Italic, 
    Underline, 
    Strikethrough, 
    Link as LinkIcon, 
    Image as ImageIcon, 
    List, 
    ListOrdered, 
    Type, 
    Eraser,
    Omega,
    Superscript as SuperIcon,
    Subscript as SubIcon,
    ArrowDownAZ,
    Table as TableIcon,
    Grid3X3
} from "lucide-react";
import { toast } from "sonner";

// @ts-ignore
if (typeof window !== "undefined") {
    // @ts-ignore
    window.katex = katex;
}

const ReactQuill = dynamic(
    async () => {
        const { default: RQ } = await import("react-quill-new");
        return ({ forwardedRef, ...props }: any) => <RQ ref={forwardedRef} {...props} />;
    },
    { ssr: false }
) as any;

const SYMBOL_CATEGORIES = [
    {
        name: "Math",
        symbols: ["±", "÷", "×", "√", "≠", "≈", "≤", "≥", "≡", "∞", "π", "°", "‰", "¾", "½", "¼", "∑", "∏", "∫", "∂", "∇", "∆", "√", "µ", "Ω", "⊕", "⊗", "∅", "∈", "∉", "λ", "θ", "σ", "φ", "ψ", "ω"]
    },
    {
        name: "Arrows",
        symbols: ["←", "↑", "→", "↓", "↔", "↕", "⇒", "⇔"]
    },
    {
        name: "General",
        symbols: ["©", "®", "™", "§", "¶", "†", "‡", "•", "…", "′", "″", "‣", "§", "¶", "§", "α", "β", "γ", "δ", "ε", "ζ", "η", "θ", "ι", "κ", "λ", "μ", "ν", "ξ", "ο", "π", "ρ", "σ", "τ", "υ", "φ", "χ", "ψ", "ω", "Α", "Β", "Γ", "Δ", "Ε", "Ζ", "Η", "Θ", "Ι", "Κ", "Λ", "Μ", "Ν", "Ξ", "Ο", "Π", "Ρ", "Σ", "Τ", "Υ", "Φ", "Χ", "Ψ", "Ω"]
    },
    {
        name: "Currency",
        symbols: ["$", "€", "£", "¥", "₦", "¢", "¤", "ƒ"]
    }
];

const RichTooltip = ({ 
    children, 
    title, 
    description 
}: { 
    children: React.ReactNode; 
    title: string; 
    description: string;
}) => {
    const [isVisible, setIsVisible] = useState(false);

    return (
        <div 
            className="relative flex items-center justify-center"
            onMouseEnter={() => setIsVisible(true)}
            onMouseLeave={() => setIsVisible(false)}
        >
            {children}
            {isVisible && (
                <div className="absolute top-full mt-3 left-1/2 -translate-x-1/2 z-[110] w-40 p-3 bg-white border border-slate-200 shadow-2xl rounded-xl animate-in fade-in zoom-in duration-150 pointer-events-none">
                    <p className="text-[10px] font-black text-slate-900 border-b border-slate-50 pb-1 mb-1 whitespace-nowrap overflow-hidden text-ellipsis">{title}</p>
                    <p className="text-[9px] font-medium text-slate-500 leading-relaxed">{description}</p>
                    {/* Small Arrow */}
                    <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-white border-t border-l border-slate-200 rotate-45" />
                </div>
            )}
        </div>
    );
};

export function RichTextEditor({ 
    value, 
    onChange, 
    placeholder 
}: { 
    value: string; 
    onChange: (val: string) => void; 
    placeholder?: string;
}) {
    const quillRef = useRef<any>(null);
    const [isSymbolModalOpen, setIsSymbolModalOpen] = useState(false);
    const [isEquationModalOpen, setIsEquationModalOpen] = useState(false);
    const [isTableModalOpen, setIsTableModalOpen] = useState(false);
    const [hoveredCells, setHoveredCells] = useState({ r: 0, c: 0 });
    const [equationLatex, setEquationLatex] = useState("");
    const previewRef = useRef<HTMLDivElement>(null);
    
    // Generate a unique ID for this toolbar instance to avoid collisions in bulk edit
    const toolbarId = useMemo(() => `toolbar-${Math.random().toString(36).substr(2, 9)}`, []);

    const handleImageUpload = () => {
        const input = document.createElement('input');
        input.setAttribute('type', 'file');
        input.setAttribute('accept', 'image/png, image/jpeg, image/jpg, image/webp');
        input.click();

        input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) return;

            // 2MB Limit Check
            if (file.size > 2 * 1024 * 1024) {
                toast.error("Image too large. Maximum size is 2MB.");
                return;
            }

            // Type Check (extra safety)
            const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
            if (!allowedTypes.includes(file.type)) {
                toast.error("Invalid file type. Please use PNG, JPG, or WEBP.");
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = e.target?.result as string;
                const quill = quillRef.current?.getEditor();
                if (quill) {
                    const range = quill.getSelection(true);
                    quill.insertEmbed(range.index, 'image', base64);
                    quill.setSelection(range.index + 1);
                }
            };
            reader.readAsDataURL(file);
        };
    };

    const modules = useMemo(() => ({
        formula: true,
        toolbar: {
            container: `#${toolbarId}`,
            handlers: {
                symbol: function() {
                    setIsSymbolModalOpen(true);
                },
                formula: function() {
                    setEquationLatex("");
                    setIsEquationModalOpen(true);
                },
                table: function() {
                    setIsTableModalOpen(true);
                },
                image: handleImageUpload
            }
        },
        table: true
    }), [toolbarId]);

    useEffect(() => {
        // Since we are using a custom toolbar with ql- classes, 
        // Quill automatically binds the handlers. We don't need the previous tooltip logic.
    }, []);

    const insertSymbol = (char: string) => {
        const quill = quillRef.current?.getEditor();
        if (quill) {
            const range = quill.getSelection(true);
            quill.insertText(range.index, char);
            quill.setSelection(range.index + 1);
            setIsSymbolModalOpen(false);
        }
    };

    const insertEquation = () => {
        const quill = quillRef.current?.getEditor();
        if (quill && equationLatex.trim()) {
            const range = quill.getSelection(true);
            quill.insertEmbed(range.index, 'formula', equationLatex.trim());
            quill.setSelection(range.index + 1);
            setIsEquationModalOpen(false);
        }
    };

    const insertTable = (rows: number, cols: number) => {
        const quill = quillRef.current?.getEditor();
        if (quill) {
            const range = quill.getSelection(true);
            // Professional content-adaptive table style
            let tableHtml = '<table style="width: 100%; table-layout: auto; border-collapse: collapse; border: 2px solid #cbd5e1; margin: 16px 0; font-size: 13px;"><tbody>';
            for (let r = 0; r < rows; r++) {
                tableHtml += '<tr>';
                for (let c = 0; c < cols; c++) {
                    tableHtml += '<td style="border: 1px solid #cbd5e1; padding: 10px; vertical-align: top; min-width: 20px;">&nbsp;</td>';
                }
                tableHtml += '</tr>';
            }
            tableHtml += '</tbody></table><p><br></p>';
            quill.clipboard.dangerouslyPasteHTML(range.index, tableHtml);
            setIsTableModalOpen(false);
        }
    };

    const appendToLatex = (snippet: string) => {
        setEquationLatex(prev => prev + snippet);
    };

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

    const QUICK_SYMBOLS = ["±", "≠", "≤", "≥", "≈", "×", "÷", "∞", "π", "α", "β", "θ", "λ", "∆", "→"];

    const applyFormat = (format: string, formatValue?: any) => {
        const quill = quillRef.current?.getEditor ? quillRef.current.getEditor() : quillRef.current;
        if (!quill) return;

        quill.focus();
        const range = quill.getSelection(true);
        if (!range) return;

        if (format === "clean") {
            quill.removeFormat(range.index, range.length, "user");
            return;
        }

        if (format === "link") {
            const currentFormats = quill.getFormat(range);
            if (currentFormats.link) {
                quill.format("link", false, "user");
            } else {
                const url = window.prompt("Enter web link URL (https://...):");
                if (url && url.trim()) {
                    quill.format("link", url.trim(), "user");
                }
            }
            return;
        }

        const currentFormats = quill.getFormat(range);
        if (formatValue !== undefined) {
            // e.g. script: "sub" or "super", list: "ordered" or "bullet"
            if (currentFormats[format] === formatValue) {
                quill.format(format, false, "user");
            } else {
                quill.format(format, formatValue, "user");
            }
        } else {
            // Boolean formats e.g. bold, italic, underline, strike
            const isActive = !!currentFormats[format];
            quill.format(format, !isActive, "user");
        }
    };

    const ToolbarButton = ({ 
        ql, 
        value, 
        icon, 
        title, 
        description,
        onClick
    }: { 
        ql?: string; 
        value?: string; 
        icon: React.ReactNode; 
        title: string; 
        description: string;
        onClick?: () => void;
    }) => {
        const handleClick = (e: React.MouseEvent) => {
            e.preventDefault();
            if (onClick) {
                onClick();
            } else if (ql) {
                applyFormat(ql, value);
            }
        };

        return (
            <RichTooltip title={title} description={description}>
                <button 
                    type="button" 
                    onMouseDown={(e) => {
                        // Prevent focus loss so selected text remains active
                        e.preventDefault();
                    }}
                    onClick={handleClick}
                    className={cn(
                        ql ? `ql-${ql}` : "",
                        "h-9 w-9 flex items-center justify-center rounded-lg hover:bg-slate-200/70 text-slate-900 transition-all pointer-events-auto active:scale-95"
                    )}
                    value={value}
                >
                    {React.isValidElement(icon) 
                        ? React.cloneElement(icon as React.ReactElement<any>, { 
                            strokeWidth: 2.5, 
                            className: cn((icon as any).props.className, "w-4 h-4 pointer-events-none") 
                          }) 
                        : icon}
                </button>
            </RichTooltip>
        );
    };

    const Separator = () => <div className="w-px h-5 bg-slate-200 mx-1.5" />;

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col font-sans relative overflow-visible">
            {/* Custom Toolbar - Centered with Padding to protect Tooltips */}
            <div 
                id={toolbarId} 
                className="flex flex-wrap items-center justify-center gap-1 p-2 px-12 border-b border-slate-100 bg-slate-50/50 rounded-t-xl"
            >
                <div className="flex items-center gap-1">
                    <ToolbarButton ql="bold" icon={<Bold />} title="Bold (Ctrl+B)" description="Makes your text bold." />
                    <ToolbarButton ql="italic" icon={<Italic />} title="Italic (Ctrl+I)" description="Italicizes the selected text." />
                    <ToolbarButton ql="underline" icon={<Underline />} title="Underline (Ctrl+U)" description="Underlines the selected text." />
                    <ToolbarButton ql="strike" icon={<Strikethrough />} title="Strikethrough" description="Draws a line through the text." />
                </div>

                <Separator />

                <div className="flex items-center gap-1">
                    <ToolbarButton ql="script" value="sub" icon={<SubIcon />} title="Subscript" description="Small letter below the line." />
                    <ToolbarButton ql="script" value="super" icon={<SuperIcon />} title="Superscript" description="Small letter above the line." />
                </div>

                <Separator />

                <div className="flex items-center gap-1">
                    <ToolbarButton ql="list" value="ordered" icon={<ListOrdered />} title="Numbered List" description="Creates a numbered list." />
                    <ToolbarButton ql="list" value="bullet" icon={<List />} title="Bullet List" description="Creates a bulleted list." />
                </div>

                <Separator />

                <div className="flex items-center gap-1">
                    <ToolbarButton ql="link" icon={<LinkIcon />} title="Insert Link (Ctrl+K)" description="Add a hyperlink." />
                    <ToolbarButton icon={<ImageIcon />} title="Insert Image" description="Add an image (Max 2MB: PNG, JPG, WEBP)." onClick={handleImageUpload} />
                    <ToolbarButton icon={<TableIcon />} title="Insert Table" description="Microsoft Word-style table grid picker." onClick={() => setIsTableModalOpen(true)} />
                    <ToolbarButton icon={<Sigma />} title="Equation Editor" description="Full workspace for math formulas." onClick={() => { setEquationLatex(""); setIsEquationModalOpen(true); }} />
                    <ToolbarButton icon={<Omega />} title="Special Symbols" description="Insert Greek letters or math signs." onClick={() => setIsSymbolModalOpen(true)} />
                </div>

                <Separator />

                <ToolbarButton ql="clean" icon={<Eraser />} title="Clear Formatting" description="Remove all styling from selection." />
            </div>

            <div className="flex-1 min-h-[100px] rounded-b-xl overflow-hidden relative">
                <style jsx global>{`
                    .ql-editor strong, .ql-editor b {
                        font-weight: 700 !important;
                    }
                    .ql-editor em, .ql-editor i {
                        font-style: italic !important;
                    }
                    .ql-editor u {
                        text-decoration: underline !important;
                    }
                    .ql-editor s, .ql-editor strike {
                        text-decoration: line-through !important;
                    }
                    .ql-editor sub {
                        vertical-align: sub !important;
                        font-size: 0.75em !important;
                    }
                    .ql-editor sup {
                        vertical-align: super !important;
                        font-size: 0.75em !important;
                    }
                    .ql-editor ol {
                        list-style-type: decimal !important;
                        padding-left: 1.5rem !important;
                        margin: 0.5rem 0 !important;
                    }
                    .ql-editor ol li {
                        list-style-type: decimal !important;
                    }
                    .ql-editor ul {
                        list-style-type: disc !important;
                        padding-left: 1.5rem !important;
                        margin: 0.5rem 0 !important;
                    }
                    .ql-editor ul li {
                        list-style-type: disc !important;
                    }
                `}</style>
                <ReactQuill 
                    forwardedRef={quillRef}
                    theme="snow" 
                    value={value || ""} 
                    onChange={onChange} 
                    modules={modules} 
                    placeholder={placeholder} 
                    className="[&_.ql-toolbar]:hidden [&_.ql-container]:border-none [&_.ql-editor]:text-[13px] [&_.ql-editor]:min-h-[100px]"
                />
            </div>

            {/* Table Picker Modal */}
            <Dialog open={isTableModalOpen} onOpenChange={setIsTableModalOpen}>
                <DialogContent className="sm:max-w-[340px]">
                    <DialogHeader>
                        <DialogTitle className="text-sm font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                            <Grid3X3 className="h-4 w-4 text-primary" />
                            {hoveredCells.r > 0 ? `${hoveredCells.r} * ${hoveredCells.c} Table` : "Insert Table"}
                        </DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col items-center gap-4 py-4">
                        <div 
                            className="grid grid-cols-10 gap-0.5 p-1 bg-slate-50 border border-slate-200 rounded-lg shadow-inner cursor-pointer"
                            onMouseLeave={() => setHoveredCells({ r: 0, c: 0 })}
                        >
                            {Array.from({ length: 10 }).map((_, r) => (
                                Array.from({ length: 10 }).map((_, c) => {
                                    const row = r + 1;
                                    const col = c + 1;
                                    const isHighlighted = row <= hoveredCells.r && col <= hoveredCells.c;
                                    return (
                                        <div
                                            key={`${r}-${c}`}
                                            onMouseEnter={() => setHoveredCells({ r: row, c: col })}
                                            onClick={() => insertTable(row, col)}
                                            className={cn(
                                                "w-6 h-6 border transition-all",
                                                isHighlighted 
                                                    ? "bg-primary/20 border-primary shadow-sm" 
                                                    : "bg-white border-slate-200"
                                            )}
                                        />
                                    );
                                })
                            ))}
                        </div>
                        <p className="text-[10px] font-bold text-slate-400 italic">Drag over the grid to select dimensions</p>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Symbol Modal */}
            <Dialog open={isSymbolModalOpen} onOpenChange={setIsSymbolModalOpen}>
                <DialogContent className="sm:max-w-[450px]">
                    <DialogHeader>
                        <DialogTitle className="text-sm font-black uppercase tracking-widest text-slate-500">Insert Symbol</DialogTitle>
                    </DialogHeader>
                    <div className="max-h-[300px] overflow-y-auto space-y-6 pt-4 pr-1 scrollbar-thin">
                        {SYMBOL_CATEGORIES.map(cat => (
                            <div key={cat.name} className="space-y-2">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 py-1 px-2 rounded-md">{cat.name}</p>
                                <div className="grid grid-cols-8 gap-1">
                                    {cat.symbols.map(sym => (
                                        <button
                                            key={sym}
                                            onClick={() => insertSymbol(sym)}
                                            className="h-10 w-10 flex items-center justify-center text-lg font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-lg transition-all active:scale-95 border border-transparent hover:border-slate-200"
                                        >
                                            {sym}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Equation Editor Modal */}
            <Dialog open={isEquationModalOpen} onOpenChange={setIsEquationModalOpen}>
                <DialogContent className="sm:max-w-[800px] w-[95vw] h-[90vh] flex flex-col p-0 overflow-hidden">
                    <DialogHeader className="p-6 border-b border-slate-100 shrink-0 bg-white z-10">
                        <DialogTitle className="text-sm font-black uppercase tracking-widest text-slate-500">Equation Workspace</DialogTitle>
                    </DialogHeader>
                    
                    <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-thin bg-slate-50/30">
                        {/* Quick Symbols */}
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                Quick Symbols
                                <div className="h-px flex-1 bg-slate-100" />
                            </Label>
                            <div className="flex flex-wrap gap-1 p-3 bg-white rounded-2xl border border-slate-100 shadow-sm">
                                {QUICK_SYMBOLS.map(sym => (
                                    <button
                                        key={sym}
                                        onClick={() => appendToLatex(sym)}
                                        className="h-10 w-10 flex items-center justify-center text-lg font-bold text-slate-600 hover:bg-slate-50 hover:text-primary hover:shadow-inner rounded-xl transition-all active:scale-90"
                                    >
                                        {sym}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Templates Grid */}
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                Formula Structures
                                <div className="h-px flex-1 bg-slate-100" />
                            </Label>
                            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-3">
                                {EQUATION_TEMPLATES.map(tmp => (
                                    <button
                                        key={tmp.label}
                                        onClick={() => appendToLatex(tmp.latex)}
                                        className="h-12 border border-slate-100 bg-white rounded-xl flex items-center justify-center text-[11px] font-black text-slate-400 shadow-sm hover:border-primary/20 hover:text-primary hover:bg-primary/5 transition-all active:scale-95 group"
                                        title={tmp.label}
                                    >
                                        <span className="group-hover:scale-110 transition-transform">{tmp.icon}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Latex Editor */}
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                LaTeX Expression
                                <div className="h-px flex-1 bg-slate-100" />
                            </Label>
                            <textarea
                                value={equationLatex}
                                onChange={(e) => setEquationLatex(e.target.value)}
                                className="w-full h-32 p-4 bg-white border border-slate-200 rounded-2xl font-mono text-sm focus:ring-4 focus:ring-primary/10 focus:border-primary/30 outline-none transition-all shadow-inner"
                                placeholder="Edit your equation code here..."
                            />
                        </div>

                        {/* Live Preview */}
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                High-Fidelity Preview
                                <div className="h-px flex-1 bg-slate-100" />
                            </Label>
                            <div className="w-full min-h-[100px] p-6 bg-white border-2 border-dashed border-slate-200 rounded-3xl flex items-center justify-center overflow-x-auto shadow-sm">
                                {equationLatex.trim() ? (
                                    <div className="scale-125" dangerouslySetInnerHTML={{ __html: katex.renderToString(equationLatex, { throwOnError: false, displayMode: true }) }} />
                                ) : (
                                    <span className="text-xs text-slate-300 italic font-medium">Your equation will render here instantly...</span>
                                )}
                            </div>
                        </div>
                    </div>

                    <DialogFooter className="p-6 bg-white border-t border-slate-100 shrink-0 shadow-2xl">
                        <Button variant="ghost" onClick={() => setIsEquationModalOpen(false)} className="font-bold uppercase tracking-widest text-[11px] px-6">Cancel</Button>
                        <Button onClick={insertEquation} className="bg-slate-900 hover:bg-primary text-white rounded-xl h-12 px-10 font-black uppercase tracking-widest text-[11px] shadow-lg shadow-slate-200 transition-all active:scale-[0.98]">
                            Insert to Document
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Custom toolbar icon fix - Quill needs the icon to be injected if it's a custom handler */}
            <style jsx global>{`
                .ql-symbol::before {
                    content: "Ω" !important;
                    font-weight: 900 !important;
                    font-size: 14px !important;
                }
            `}</style>
        </div>
    );
}
