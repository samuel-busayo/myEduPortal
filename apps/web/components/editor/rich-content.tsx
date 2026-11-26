"use client";

/**
 * RichContent
 * -----------
 * Renders HTML produced by the RichTextEditor (Quill) and correctly
 * renders KaTeX formulas stored as <span class="ql-formula" data-value="...">
 * and properly styles Quill tables.
 *
 * Usage (drop-in replacement for dangerouslySetInnerHTML):
 *   <RichContent html={question.body} className="text-xl text-slate-800" />
 */

import { useEffect, useRef } from "react";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils";

interface RichContentProps {
  html: string;
  className?: string;
}

export function RichContent({ html, className }: RichContentProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const formulas = el.querySelectorAll<HTMLElement>("span.ql-formula[data-value]");
    if (formulas.length === 0) return;

    let cancelled = false;
    import("katex").then(({ default: katex }) => {
      if (cancelled) return;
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
          // Leave raw LaTeX if rendering fails
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [html]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "ql-editor-display break-words [overflow-wrap:anywhere] max-w-full",
        "[&_p]:break-words [&_p]:[overflow-wrap:anywhere] [&_pre]:whitespace-pre-wrap [&_pre]:break-words [&_span]:break-words",
        // Table styles: Quill tables don't carry styles when rendered outside Quill
        "[&_table]:w-full [&_table]:border-collapse [&_table]:my-3",
        "[&_td]:border [&_td]:border-slate-300 [&_td]:p-2 [&_td]:align-top [&_td]:break-words",
        "[&_th]:border [&_th]:border-slate-300 [&_th]:p-2 [&_th]:bg-slate-50 [&_th]:font-bold [&_th]:break-words",
        "[&_img]:max-w-full [&_img]:h-auto [&_img]:rounded",
        "[&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
        "[&_p]:m-0 [&_strong]:font-bold [&_em]:italic",
        "[&_.katex]:text-[1em]",
        className
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
