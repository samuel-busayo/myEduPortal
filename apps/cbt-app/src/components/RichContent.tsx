/**
 * RichContent (CBT App)
 * ----------------------
 * Renders Quill-produced HTML with proper KaTeX formula rendering.
 * Formulas are stored as: <span class="ql-formula" data-value="LaTeX...">
 */

import { useEffect, useRef } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

interface RichContentProps {
  html: string;
  className?: string;
}

export function RichContent({ html, className }: RichContentProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Find all unrendered ql-formula spans and render them with KaTeX
    const formulas = el.querySelectorAll<HTMLElement>(
      "span.ql-formula[data-value]:not(.katex-rendered)"
    );
    formulas.forEach((span) => {
      const latex = span.getAttribute("data-value") || "";
      if (!latex) return;
      try {
        span.innerHTML = katex.renderToString(latex, {
          throwOnError: false,
          displayMode: false,
        });
        span.classList.add("katex-rendered");
      } catch {
        // Fall back silently — raw LaTeX is still readable
      }
    });
  }, [html]);

  return (
    <div
      ref={containerRef}
      className={[
        // Text wrapping & layout safety
        "break-words whitespace-normal max-w-full overflow-hidden",
        "[&_*]:break-words [&_p]:break-words [&_p]:leading-relaxed",
        "[&_pre]:whitespace-pre-wrap [&_pre]:break-words",
        // Table rendering
        "[&_table]:w-full [&_table]:border-collapse [&_table]:my-2 [&_table]:table-auto",
        "[&_td]:border [&_td]:border-slate-300 [&_td]:p-2 [&_td]:align-top [&_td]:break-words",
        "[&_th]:border [&_th]:border-slate-300 [&_th]:p-2 [&_th]:bg-slate-100 [&_th]:font-bold [&_th]:break-words",
        // Images
        "[&_img]:max-w-full [&_img]:h-auto [&_img]:rounded",
        // Lists
        "[&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
        // Inline resets
        "[&_p]:m-0 [&_strong]:font-bold [&_em]:italic",
        className ?? "",
      ]
        .join(" ")
        .trim()}
      style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
